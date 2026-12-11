#!/usr/bin/ruby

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

require 'command'
require 'shellwords'
require 'tmpdir'

# LXC Cli Client. Runs LXC commands listed in COMMANDS and returns their
# output in convenient data structures
class LXCClient

    # LXC CLI Commands
    COMMANDS = {
        :attach     => 'lxc-attach',
        :config     => 'lxc-config',
        :console    => 'lxc-console',
        :create     => 'lxc-create',
        :destroy    => 'lxc-destroy',
        :info       => 'lxc-info',
        :device     => 'lxc-device',
        :freeze     => 'lxc-freeze',
        :unfreeze   => 'lxc-unfreeze',
        :ls         => 'lxc-ls',
        :start      => 'lxc-start',
        :stop       => 'lxc-stop'
    }

    COMMANDS.each_value do |value|
        value.prepend 'sudo '
    end

    # Returns LXC version
    def version
        _, rc, = Command.execute_log("#{COMMANDS[:ls]} --version")
        rc
    end

    #-----------------------------------------------------------------------
    # Life Cycle Operations
    #-----------------------------------------------------------------------

    def start(name, options = {})
        cmd = append_options("#{COMMANDS[:start]} -n '#{name}'", options)
        Command.container_cmd(name, cmd)
    end

    def stop(name, options = {})
        cmd = append_options("#{COMMANDS[:stop]} -n '#{name}'", options)
        Command.container_cmd(name, cmd)
    end

    def create(name, options = {})
        options[:template] ||= 'none' # Template is mandatory

        cmd = append_options("#{COMMANDS[:create]} -n '#{name}'", options)
        Command.container_cmd(name, cmd)
    end

    # Ask the installed LXC parser to read the config without starting a container.
    def validate_config(config)
        status, stdout, stderr = parse_config(config)
        return false unless validate_apparmor(config, status, stderr)
        return true if status == 0

        output = stderr.empty? ? stdout : stderr
        STDERR.puts "LXC configuration validation failed: #{output}"
        false
    end

    def destroy(name, options = {})
        cmd = append_options("#{COMMANDS[:destroy]} -n '#{name}'", options)
        Command.container_cmd(name, cmd)
    end

    def freeze(name, options = {})
        cmd = append_options("#{COMMANDS[:freeze]} -n '#{name}'", options)
        Command.container_cmd(name, cmd)
    end

    def unfreeze(name, options = {})
        cmd = append_options("#{COMMANDS[:unfreeze]} -n '#{name}'", options)
        Command.container_cmd(name, cmd)
    end

    #-----------------------------------------------------------------------
    # Monitoring
    #-----------------------------------------------------------------------

    # Creates a hash from lxc-info
    # Example output of the command
    # Name:           one-lxc
    # State:          RUNNING
    # PID:            3706092
    # CPU use:        0.33 seconds
    # BlkIO use:      6.06 MiB
    # Memory use:     10.19 MiB
    # KMem use:       3.13 MiB
    def info(name, options = {})
        cmd = append_options("#{COMMANDS[:info]} -n '#{name}'", options)
        rc, stdout, = Command.execute_log(cmd)

        if rc == false
            return
        end

        hash_out(stdout)
    end

    # Returns a list of container
    def list(options = {})
        cmd = append_options(COMMANDS[:ls], options)
        rc, stdout, = Command.execute_log(cmd)

        if rc == false
            return
        end

        stdout.split
    end

    #-----------------------------------------------------------------------
    # Command Injection
    #-----------------------------------------------------------------------

    def attach(name, cmd, options = {}, detach = false)
        cmd = append_options("#{COMMANDS[:attach]} -n #{name} -- #{cmd}", options)

        if detach
            Command.execute_detach(cmd)
        else
            Command.container_cmd(name, cmd)
        end
    end

    def bash(name, cmd, options = {})
        cmd = "/bin/bash -c \"#{cmd}\""
        cmd = append_options("#{COMMANDS[:attach]} -n #{name} -- #{cmd}", options)
        Command.execute_log(cmd)
    end

    #-----------------------------------------------------------------------
    # Device Management
    #-----------------------------------------------------------------------

    def attach_device(name, device_host, device_guest = nil, options = {})
        devices = '' + device_host
        devices << " #{device_guest}" if device_guest

        cmd = append_options("#{COMMANDS[:device]} -n #{name} add #{devices}", options)
        Command.container_cmd(name, cmd)
    end

    def detach_device(name, device_guest, device_host = nil, options = {})
        devices = ''
        devices << device_guest
        devices << " #{device_host}" if device_host

        cmd = append_options("#{COMMANDS[:device]} -n #{name} del #{devices}", options)
        Command.container_cmd(name, cmd)
    end

    private

    def parse_config(config)
        Dir.mktmpdir('one-lxc-config-') do |path|
            probe = File.join(path, 'probe')
            Dir.mkdir(probe)
            File.write(File.join(probe, 'config'), config)

            cmd = "#{COMMANDS[:info]} -P #{Shellwords.escape(path)} -n probe -sH"
            Command.execute(cmd, false)
        end
    end

    def validate_apparmor(config, status, stderr)
        if status == 0
            # Older LXC builds can accept AppArmor settings without applying them.
            setting = config[/^[ \t]*(lxc\.apparmor\.\w+)[ \t]*=/, 1]
            return true unless setting && File.directory?('/sys/module') &&
                               !File.directory?('/sys/module/apparmor')

            reason = "This host's kernel lacks AppArmor support."
        elsif stderr.include?('Built without AppArmor support')
            setting = stderr[/\b(lxc\.apparmor\.\w+)\s*=/, 1] || 'lxc.apparmor.profile'
            reason = "This host's LXC build lacks AppArmor support."
        else
            return true
        end

        STDERR.puts "#{reason} Remove #{setting} from the VM template RAW section or the " \
                    'included LXC profile, or deploy on a host with AppArmor-enabled LXC.'
        false
    end

    # append options to cmd string
    # options name should match an existing comand option.
    # If the option has no value it should look like {:option => nil}
    def append_options(cmd, options)
        rc = cmd

        options.each do |opt, val|
            if opt.size == 1
                rc << " -#{opt}"
            else
                rc << " --#{opt}"
            end

            rc << " #{val}" if val
        end

        rc
    end

    # lxc-info like out
    def hash_out(output)
        hash = {}

        output.split("\n").each do |element|
            element.strip!
            info = element.split(/:\s+/)

            if hash[info[0]]
                hash[info[0]] = Array(hash[info[0]])
                hash[info[0]] << info[1]
            else
                hash[info[0]] = info[1]
            end
        end

        hash
    end

end
