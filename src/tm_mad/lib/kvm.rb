#!/usr/bin/env ruby

# -------------------------------------------------------------------------- #
# Copyright 2002-2026, OpenNebula Project, OpenNebula Systems                #
#                                                                            #
# Licensed under the Apache License, Version 2.0 (the "License"); you may    #
# not use this file except in compliance with the License. You may obtain    #
# a copy of the License at                                                   #
#                                                                            #
# http://www.apache.org/licenses/LICENSE-2.0                                 #
#                                                                            #
# Unless required by applicable law or agreed to in writing, software        #
# distributed under the License is distributed on an "AS IS" BASIS,          #
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.   #
# See the License for the specific language governing permissions and        #
# limitations under the License.                                             #
#--------------------------------------------------------------------------- #

require 'json'
require 'shellwords'

# rubocop:disable-next Style/ClassVars
module TransferManager

    # KVM VM MAD module
    module KVM

        KVMRC = '/var/lib/one/remotes/etc/vmm/kvm/kvmrc'

        @@env_loaded = false

        # Load the KVMRC environment
        def self.included(_module)
            load_env(KVMRC) unless @@env_loaded
            @@env_loaded = true
        end

        # Loads a bash formatted file to the current environment
        # Syntax:
        #   - Lines starting with # are ignored
        #   - VARIABLE=VALUE
        #   - export VARIABLE=VALUE
        #
        # @param [String] path to load environment from
        def self.load_env(path)
            File.readlines(path).each do |l|
                next if l.empty? || l[0] == '#'

                m = l.match(/(export)?[[:blank:]]*([^=]+)=['"]?([^'"]+)['"]?$/)

                next unless m

                ENV[m[2]] = m[3].delete("\n") if m[2] && m[3]
            end
        rescue StandardError
        end

        # Genetate virsh command. Reads LIBVIRT_URI from the environment
        # TMAction.load_env should be use before calling this method
        #
        # @return [String] command e.g. 'virsh --connect qemu://system'
        def virsh
            uri = ENV['LIBVIRT_URI']
            uri ||= 'qemu:///system'

            "virsh --connect #{uri}"
        end

        def blockcopy(deploy_id, disk_target, dest)
            <<~SCRIPT.chomp
                #{virsh} blockcopy "#{deploy_id}" "#{disk_target}" "#{dest}" --wait --finish
            SCRIPT
        end

        # Check agent before requesting guest filesystem freezing.
        def agent_freeze_available?(deploy_id)
            domain = Shellwords.escape(deploy_id)
            timeout = ENV.fetch('VIRSH_TIMEOUT', '60')
            output = yield "timeout #{timeout} #{virsh} qemu-agent-command #{domain} " \
                           "'{\"execute\":\"guest-info\"}'"

            commands = JSON.parse(output)['return']['supported_commands']
            freeze_available = false
            thaw_available = false

            commands.each do |command|
                next unless command['enabled'] == true

                case command['name']
                when 'guest-fsfreeze-freeze'
                    freeze_available = true
                when 'guest-fsfreeze-thaw'
                    thaw_available = true
                end
            end

            freeze_available && thaw_available
        rescue StandardError
            false
        end

        # Generate virsh commands to "pause" the VM before any FS related
        # operation. The modes are:
        #   - NONE (no operation)
        #   - AGENT (domfsfreeze - domfsthaw)
        #   - SUSPEND (suspend - resume)
        #   - AGENT_TRY (uses SUSPEND if the agent is unavailable)
        #   - TRY (legacy alias for AGENT_TRY)
        #
        # @param [String] deploy_id of the VM
        # @param [String, nil] mode freeze mode
        # @param [Boolean] cleanup register shell cleanup (false for Ruby ensure)
        # @yield execute the guest-agent capability query and return stdout
        #
        # @return [String, String] freeze and thaw commands
        def fsfreeze(deploy_id, mode, cleanup = true, &executor)
            mode = mode&.upcase || 'NONE'

            if executor && ['AGENT', 'AGENT_TRY'].include?(mode)
                if agent_freeze_available?(deploy_id, &executor)
                    mode = 'AGENT'
                elsif mode == 'AGENT_TRY'
                    mode = 'SUSPEND'
                else
                    raise "Guest filesystem freeze/thaw is not available for #{deploy_id}. " \
                          'Check the QEMU Guest Agent.'
                end
            end

            deploy_id = Shellwords.escape(deploy_id)

            case mode
            when 'NONE'
                ['', '']
            when 'AGENT'
                freeze = "#{virsh} domfsfreeze #{deploy_id}"
                thaw = "#{virsh} domfsthaw #{deploy_id}"

                return [freeze, thaw] unless cleanup

                freeze = <<~EOS
                    #{freeze} || exit $?
                    export FROZEN="TRUE"
                    trap '[ -n "${FROZEN}" ] && #{thaw}' EXIT
                EOS

                thaw = <<~EOS
                    #{thaw} || exit $?
                    unset FROZEN
                EOS

                [freeze, thaw]

            when 'SUSPEND'
                freeze = "#{virsh} suspend #{deploy_id}"
                thaw = "#{virsh} resume #{deploy_id}"

                return [freeze, thaw] unless cleanup

                freeze = <<~EOS
                    #{freeze} || exit $?
                    export SUSPENDED="TRUE"
                    trap '[ -n "${SUSPENDED}" ] && #{thaw}' EXIT
                EOS

                thaw = <<~EOS
                    #{thaw} || exit $?
                    unset SUSPENDED
                EOS

                [freeze, thaw]

            when 'AGENT_TRY', 'TRY'

                freeze = <<~EOS
                    if #{virsh} domfsfreeze #{deploy_id}; then
                        export FROZEN="TRUE"
                        trap '[ -n "${FROZEN}" ] && #{virsh} domfsthaw #{deploy_id}' EXIT
                    elif #{virsh} suspend #{deploy_id}; then
                        export SUSPENDED="TRUE"
                        trap '[ -n "${SUSPENDED}" ] && #{virsh} resume #{deploy_id}' EXIT
                    else
                        echo "Could not freeze or suspend domain #{deploy_id}" >&2
                        exit 1
                    fi
                EOS

                thaw = <<~EOS
                    if [ -n "${FROZEN}" ]; then
                        #{virsh} domfsthaw #{deploy_id} || exit $?
                        unset FROZEN
                    elif [ -n "${SUSPENDED}" ]; then
                        #{virsh} resume #{deploy_id} || exit $?
                        unset SUSPENDED
                    fi
                EOS

                [freeze, thaw]

            else
                ['', '']
            end
        end

    end

end
