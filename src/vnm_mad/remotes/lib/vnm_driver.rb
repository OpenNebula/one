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

require 'fileutils'
require 'json'
require 'open3'
require 'resolv'
require 'shellwords'

require_relative 'vf'

################################################################################
# The VNMMAD module provides the basic abstraction to implement custom
# virtual network drivers. The VNMAD module includes:
#   - VNMNetwork with base classes and main functionality to manage Virtual Nets
#   - SGIPTables a module with a SG implementation based in iptables/ipset
################################################################################
# rubocop:disable Naming/VariableNumber
module VNMMAD

    ############################################################################
    # Base driver class to implement a Network driver. It relays on two filter
    # drivers FirewallDriver and SGDriver.
    ############################################################################
    class VNMDriver

        attr_reader :vm

        include VirtualFunction

        # Directory for the bridge claims
        CLAIM_DIR = '/var/lock/one'

        # Longest time in seconds between pre and the attachment of the VM to
        # its bridges. A restore copies the memory of the VM in between.
        CLAIM_TIME = 3600

        # Creates new driver using:
        #   @param vm_tpl [String] XML String from oned
        #   @param xpath_filter [String] to get relevant NICs for the driver
        #   @param deploy_id [String]
        def initialize(vm_tpl, xpath_filter, deploy_id = nil)
            @locking = false

            @vm = VNMNetwork::VM.new(REXML::Document.new(vm_tpl).root,
                                     xpath_filter, deploy_id)
        end

        # Creates a new VNMDriver using:
        #   @param vm_64 [String] Base64 encoded XML String from oned
        #   @param deploy_id [String]
        def self.from_base64(vm_64, xpath_filter = nil, deploy_id = nil)
            vm_xml = Base64.decode64(vm_64)

            new(vm_xml, xpath_filter, deploy_id)
        end

        # Locking function to serialized driver operations if needed. Similar
        # to flock. File is created as /var/lock/one/onevnm-<driver>-lock
        def lock
            return unless @locking

            driver_name = self.class.name.downcase
            @locking_file = File.open(
                "/var/lock/one/onevnm-#{driver_name}-lock", 'w'
            )
            @locking_file.flock(File::LOCK_EX)
        end

        # Unlock driver execution mutex
        def unlock
            @locking_file.close if @locking
        end

        # Executes the given block on each NIC
        def process
            @vm.each_nic do |nic|
                nic_confs(nic)
                yield(nic)
            end
        end

        # Executes the given block on each NIC_ALIAS
        def process_alias
            @vm.each_nic_alias do |nic|
                nic_confs(nic)
                yield(nic)
            end
        end

        # Executes the given block on each NIC
        def process_all
            @vm.each_nic do |nic|
                nic_confs(nic)
                yield(nic)
            end

            @vm.each_nic_alias do |nic|
                nic_confs(nic)
                yield(nic)
            end
        end

        def nic_confs(nic)
            add_nic_conf(nic)
            add_bridge_conf(nic)
            add_ovs_bridge_conf(nic)
            add_ip_link_conf(nic)
        end

        # Parse network configuration and add it to the nic
        def add_nic_conf(nic)
            return if nic[:conf] && nic[:conf].instance_of?(Hash)

            default_conf = CONF || {}
            nic_conf = {}

            if nic[:conf]
                parse_options(nic[:conf]).each do |option, value|
                    case value.downcase
                    when 'true', 'yes'
                        value = true
                    when 'false', 'no'
                        value = false
                    end

                    nic_conf[option.to_sym] = value
                end
            end

            nic[:conf] = default_conf.merge(nic_conf)
        end

        def add_bridge_conf(nic)
            add_command_conf(nic, :bridge_conf)
        end

        def add_ovs_bridge_conf(nic)
            add_command_conf(nic, :ovs_bridge_conf)
        end

        def add_ip_link_conf(nic)
            add_command_conf(nic, :ip_link_conf)
        end

        def add_command_conf(nic, conf_name)
            return if nic[conf_name] && nic[conf_name].instance_of?(Hash)

            default_conf = CONF[conf_name] || {}
            nic_conf = {}

            # sanitize
            default_conf.each do |key, value|
                option = Shellwords.escape(key.to_s.strip.downcase)
                if value.class == String
                    value = Shellwords.escape(value.strip)
                end

                nic_conf[option] = value
            end

            if nic[conf_name]
                parse_options(nic[conf_name]).each do |option, value|
                    if value == '__delete__'
                        nic_conf.delete(option.strip.downcase)
                    else
                        option = Shellwords.escape(option.strip.downcase)
                        if value == ''
                            value = nil
                        else
                            value = Shellwords.escape(value)
                        end

                        nic_conf[option] = value
                    end
                end
            end

            nic[conf_name] = nic_conf
        end

        # Process nics and create bridges
        def create_bridges
            @bridges = list_bridges

            process do |nic|
                create_bridge(nic)
            end
        end

        # Get hypervisor bridges
        #   @return [Hash<String>] with the bridge names
        def list_bridges
            bridges = {}

            ip_show_bridge =
                `#{VNMNetwork::COMMANDS[:ip_unpriv]} link show type bridge`

            ip_show_bridge.split("\n").each do |line|
                next if line !~ /^[0-9]*:/

                br_name = line.split(': ')[1]
                bridges[br_name] = []

                # rubocop:disable Layout/LineLength
                ip_show_master =
                    `#{VNMNetwork::COMMANDS[:ip_unpriv]} link show master #{br_name}`
                # rubocop:enable Layout/LineLength

                ip_show_master.split("\n").each do |l|
                    next if l !~ /^[0-9]*:/

                    bridges[br_name] << l.scan(/^\d+:\s([^:@]+)/)[0][0]
                end
            end

            bridges
        end

        # Creates a bridge if it does not exists, and brings it up.
        # This function IS FINAL, exits if action cannot be completed
        #   @param nic [REXML::Element] @vm nic
        def create_bridge(nic)
            return if @bridges.key?(nic[:bridge])

            LocalCommand.run_sh("#{command(:ip)} link add name " \
                "'#{nic[:bridge]}' type bridge #{list_bridge_options(nic)}", :ok_rcs => 2)

            @bridges[nic[:bridge]] = []

            LocalCommand.run_sh("#{command(:ip)} " \
                                    "link set '#{nic[:bridge]}' up")
        end

        # Claims the bridge for this VM, which is about to start. The driver
        # lock ends with pre, and the bridge looks unused until the hypervisor
        # attaches the VM.
        #   @param bridge [String] name of the bridge
        def claim_bridge(bridge)
            FileUtils.touch("#{claim_prefix(bridge)}#{@vm['ID']}.#{history_seq}")
        rescue SystemCallError => e
            OpenNebula::DriverLogger.log_error("Cannot claim #{bridge}: #{e.message}")
        end

        # Removes the claim of this VM and the expired ones. A newer claim of
        # the same VM stays, its next start can run pre before this clean.
        #   @param bridge [String] name of the bridge
        #   @return [Boolean] true if a VM may be about to use the bridge
        def bridge_claimed?(bridge)
            prefix = claim_prefix(bridge)
            files  = Dir.children(CLAIM_DIR).map {|file| "#{CLAIM_DIR}/#{file}" }

            files.select {|file| file.start_with?(prefix) }.map do |file|
                vm_id, seq = file.delete_prefix(prefix).split('.')

                ended   = vm_id == @vm['ID'] && seq.to_i <= history_seq
                expired = (Time.now - File.mtime(file)).abs > CLAIM_TIME

                FileUtils.rm_f(file) if ended || expired

                !ended && !expired
            rescue Errno::ENOENT
                false
            end.any?
        end

        # Network device names have no colon
        def claim_prefix(bridge)
            "#{CLAIM_DIR}/onevnm-bridge-#{bridge}:"
        end

        def history_seq
            @vm['HISTORY_RECORDS/HISTORY[last()]/SEQ'].to_i
        end

        # Deletes all vlan filters on bridge ports (VLAN range, 12bits 1-4094)
        # VLAN 1 is preserved as it is configured by default.
        def clean_vlan_filters(nic)
            @bridges[nic[:bridge]].each do |dev|
                LocalCommand.run_sh("#{command(:bridge)} vlan del dev #{dev}"\
                            ' vid 2-4094', :ok_rcs => 2)
            end
        end

        def set_vlan_filter(dev, pvid, vlans)
            LocalCommand.run_sh("#{command(:bridge)} vlan add dev #{dev}"\
                " vid #{pvid} pvid untagged", :ok_rcs => 2) if pvid

            vlans.each do |vid|
                LocalCommand.run_sh("#{command(:bridge)} vlan add dev #{dev}"\
                    " vid #{vid}", :ok_rcs => 2)
            end
        end

        # Reads config and return str with switches
        #   @param nic [REXML::Element] @vm nic
        #
        # It reads both
        #   * brctl options from :bridge_conf section
        #   * ip-route2 bridge options from ip_bridge_conf section
        #
        # It tries to translate the options from brctl to ip-route2 format
        # for the backward compatibility
        def list_bridge_options(nic)
            bridge_options = nic[:conf][:bridge_conf] || {}
            ip_bridge_options = {}

            # options transform table from brctl to ip-route2
            brctl_to_ipbridge = {
                :setageing     => :ageing_time,
                :sethello      => :hello_time,
                :setmaxage     => :max_age,
                :stp           => :stp_state,
                :setbridgeprio => :priority,
                :setfd         => :forward_delay
            }

            # translate bridge_options to ip_bridge_options
            bridge_options.each do |brctl_opt, brctl_val|
                next unless brctl_to_ipbridge.include? brctl_opt

                ip_bridge_options[brctl_to_ipbridge[brctl_opt]] = brctl_val
            end

            # merge, conf section `:ip_bridge_conf` has higher priority
            ip_bridge_options.merge!(nic[:conf][:ip_bridge_conf]) \
                if nic[:conf][:ip_bridge_conf]

            bridge_options_str = ''
            ip_bridge_options.each do |option, value|
                case value
                when true
                    value = '1'
                when false
                    value = '0'
                end

                bridge_options_str << "#{option} #{value} "
            end

            bridge_options_str.strip
        end

        # Returns a filter object based on the contents of the template
        #
        # @return SGDriver object
        def self.filter_driver(vm_64, xpath_filter, deploy_id, bridged = true)
            SGDriver.new(vm_64, xpath_filter, deploy_id, bridged)
        end

        # Returns the associated command including sudo and other configuration
        # attributes
        def command(cmd)
            if VNMNetwork::COMMANDS.key?(cmd.to_sym)
                cmd_str = (VNMNetwork::COMMANDS[cmd.to_sym]).to_s
            else
                cmd_str = cmd.to_s
            end

            cmd_str
        end

        def parse_options(string)
            self.class.parse_options(string)
        end

        def self.parse_options(string)
            options = {}
            return options unless string

            string.split(',').each do |op|
                m = op.match(/^\s*(?<option>[^=]+)\s*=\s*(?<value>.*?)\s*$/)

                options[m['option']] = m['value'] if m
            end

            options
        end

        # Runs hooks in action.d directory inside the particular vnm driver
        # Params:
        # +args+::  +array+  Arguments passed to each script
        # +stdin+:: +string+ Variable passed as Standard Input to each script
        def run_hooks(args, stdin)
            dir = "#{$PROGRAM_NAME}.d"

            return 0 unless Dir.exist? dir
            return 0 if Dir["#{dir}/*"].empty?

            programs(dir).each do |file|
                OpenNebula::DriverLogger.log "Running #{file}"

                cmd = "#{file} #{args.join(' ')}"

                o, e, s = Open3.capture3(cmd, :stdin_data => stdin.to_s)

                raise "Error running #{file}\n#{e}" unless s.exitstatus.zero?

                OpenNebula::DriverLogger.log o
            end

            0
        end

        def run_hooks_remote(args, stdin)
            hostname = args[0]

            cmd = "run-parts #{$PROGRAM_NAME}.d".gsub('/var/lib/one/remotes',
                                                      '/var/lib/one-remotes')
            args.each {|arg| cmd << " --arg=\"#{arg}\"" }

            SSHCommand.run(cmd, hostname, nil, stdin, 60)
        end

        def special_hotplug?
            ['NIC_ALIAS', 'PCI'].each do |nic_type|
                return true if @vm["TEMPLATE/#{nic_type}[ATTACH='YES']/NIC_ID"]
            end

            false
        end

        private

        # returns files sorted alphabetically
        # if executable by the user running this method
        def programs(dir)
            files = []

            Dir["#{dir}/*"].each do |file|
                files << file if File.executable?(file)
            end

            files.sort
        end

    end

    # Returns true if the driver is executing action pre
    def self.pre_action?
        File.basename($PROGRAM_NAME) == 'pre'
    end

end
# rubocop:enable Naming/VariableNumber
