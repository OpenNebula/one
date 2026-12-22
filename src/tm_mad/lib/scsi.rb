#!/usr/bin/env ruby

# -------------------------------------------------------------------------- #
# Copyright 2019-2026, OpenNebula Systems S.L.                               #
#                                                                            #
# Licensed under the OpenNebula Software License                             #
# (the "License"); you may not use this file except in compliance with       #
# the License. You may obtain a copy of the License as part of the software  #
# distribution.                                                              #
#                                                                            #
# See https://github.com/OpenNebula/one/blob/master/LICENSE.onsla            #
# (or copy bundled with OpenNebula in /usr/share/doc/one/).                  #
#                                                                            #
# Unless agreed to in writing, software distributed under the License is     #
# distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY   #
# KIND, either express or implied. See the License for the specific language #
# governing permissions and  limitations under the License.                  #
# -------------------------------------------------------------------------- #

# Utilities Functions module
#
# This module provides helper methods for working with SAN resources which
# are not directly related to a specific SAN object.
module UtilitiesFunctions

    def with_retry(exception_class = StandardError, retries: 5, delay: 2)
        attempts = 0
        begin
            yield
        rescue exception_class => e
            attempts += 1

            raise e if attempts > retries

            sleep delay
            retry
        end
    end

    def parse_size(size_str)
        m = size_str.to_s.match(/\A([\d.]+)\s*([KMGTP])?B?\z/i)
        raise ArgumentError, "Invalid size format: #{size_str}" unless m

        number = m[1].to_f
        unit   = m[2] && m[2].upcase
        mult   = case unit
                 when 'K' then 1024
                 when 'M' then 1024**2
                 when 'G' then 1024**3
                 when 'T' then 1024**4
                 when 'P' then 1024**5
                 else 1
                 end
        (number * mult).to_i
    end

end

# Utilities class
class Utilities

    include UtilitiesFunctions

end

# SCSI Functions Module
#
# This module provides the methods to scan specific LUNs over any SCSI
# transport and build the multipath device so it can be attached to a VM or
# accessed for taking backups or other actions. It is not used on its own: a
# transport module (Iscsi, FibreChannel) includes it and finds the paths to the
# LUN, everything from there on is the same for all of them.
#
# The transport module must define scsi_paths(host), returning one hash per
# path to the array:
#
#   :host    - SCSI host number of the initiator port
#   :channel - SCSI channel, '-' when not known yet
#   :target  - SCSI target id, '-' when not known yet
#   :sysfs   - sysfs directory the SCSI target of the path is created under
#   :label   - names the path in log messages
#
# The class including the transport module must define id (the LUN id of the
# mapping) and set @provider to an object that responds to action. It may also
# define describe (names the mapping in errors) and expected_wwn (lets
# setup_disk reject a stale device left behind by a previous LUN), and with it
# stale_lun_released?(wwid) (lets setup_disk remove such a device when the
# array confirms its LUN is gone or mapped nowhere).
module Scsi

    include UtilitiesFunctions

    # A NetApp-style WWN ends with the LUN serial number in hex, which is how a
    # discovered device can be tied back to the LUN that should be behind it.
    def self.serial_to_wwn_tail(serial)
        serial.to_s.each_byte.map {|b| format('%02x', b) }.join
    end

    WWN_TYPES = { 't10.' => '1', 'eui.' => '2', 'naa.' => '3' }

    SCSI_SCAN_COMMAND = "echo '%s %s %s' | sudo tee " \
                        '/sys/class/scsi_host/host%s/scan >/dev/null'
    SCSI_WWN_COMMAND  = '/lib/udev/scsi_id --page 0x83 --whitelisted \'%s\''
    SYNC_COMMAND      = <<~BASH
        CMD=$(command -v blockdev 2>/dev/null || echo /usr/sbin/blockdev)
        sudo $CMD --flushbufs %s
    BASH

    # The paths to the array are there but none of them has a device for the
    # LUN, so there is nothing on the host to remove
    class NoDevicesError < RuntimeError; end

    # SSH itself failed (exit code 255), so nothing is known about the devices
    # on the host. Never read as "no device there".
    class HostUnreachableError < RuntimeError; end

    # A device could not be tied to the expected LUN: its WWID or the LUN's
    # expected WWN could not be read. Such a device is never formatted,
    # resized or removed.
    class UnverifiedDeviceError < RuntimeError; end

    # The array side of a resize succeeded but the host does not see the new
    # size. Callers report it without rolling the array back.
    class HostRefreshError < RuntimeError; end

    SSH_FAILED = 255

    def scsi_paths(_host)
        raise NotImplementedError, "#{self.class} does not define scsi_paths"
    end

    def describe_mapping
        respond_to?(:describe) ? describe : "LUN #{id}"
    end

    # One device per path to the LUN, the paths multipath builds its map from.
    # Not cached: the same mapping is used on more than one host (migrations)
    # and its devices change as it is set up and removed.
    def by_path_devices(host)
        lun_id  = id
        devices = []

        scsi_paths(host).each do |path|
            # A path with no device for this LUN is legitimate (selective LUN
            # map, a down/half-open session). Skip it instead of handing a
            # missing device downstream.
            begin
                dev = path_device(host, path, lun_id, :retries => 0)
            rescue HostUnreachableError
                # Skipping would report the LUN as gone from the host, and a
                # forced teardown would then unmap it with its devices in place
                raise
            rescue StandardError => e
                OpenNebula::DriverLogger.log_warning \
                    "No device for LUN #{lun_id} on #{path[:label]}, " \
                    "skipping path: #{e.message}"
                next
            end

            # A device another LUN left at this id is not ours: resizing or
            # removing it would act on that LUN, or on the map holding it
            next if foreign_device?(host, dev)

            devices << dev
        end

        raise NoDevicesError, "Could not find devices for #{describe_mapping}" if devices.empty?

        devices
    end

    # The device for a LUN sits under the SCSI target of its path in sysfs, so
    # it is found there rather than through the udev by-path links: this works
    # before the target id of the path is known, and does not depend on how
    # udev spells the LUN id (it switches to hex from LUN 256 on).
    def path_device(host, path, lun_id, retries: 60)
        glob = "#{path[:sysfs]}/target*/*:*:*:#{lun_id}/block/*"
        dev  = nil

        with_retry(:retries => retries, :delay => 0.5) do
            rc = @provider.action.ssh(
                :cmds => "ls -d #{glob}",
                :host => host,
                :nostdout => false,
                :silent => true
            )
            if rc.code == SSH_FAILED
                raise HostUnreachableError,
                      "Could not reach #{host || 'the frontend'} to look for LUN " \
                      "#{lun_id} under #{path[:sysfs]}: #{rc.stderr.to_s.strip}"
            end

            block = rc.stdout.to_s.split("\n").first.to_s.strip
            raise "No device for LUN #{lun_id} under #{path[:sysfs]}" \
                if rc.code != 0 || block.empty?

            dev = "/dev/#{File.basename(block)}"
        end

        dev
    end

    def check_valid_device(host, path)
        rc = @provider.action.ssh(
            :cmds => "dd if=#{path} of=/dev/null count=1 bs=512",
            :host => host
        )
        return true if rc.code == 0

        raise "Failed to access the device #{path} on host #{host}"
    end

    def sd_from_path(host, path, retries: 60)
        @__sd_cache ||= {}
        key = [host, path].join('|')
        return @__sd_cache[key] if @__sd_cache.key?(key)

        dev = nil
        with_retry(:retries => retries, :delay => 0.50) do
            # -e (not -f) so a path whose target does not exist fails here
            # instead of echoing the path back as if it were a device
            rc = @provider.action.ssh(
                :cmds => "readlink -e #{path}",
                :host => host,
                :nostdout => false,
                :silent => true
            )
            out = rc.stdout.to_s.strip
            raise "Device path not present yet: #{path}" if rc.code != 0 || out.empty?
            raise "Unexpected target for #{path}: #{out}" unless out.start_with?('/dev/')

            dev = out
        end

        @__sd_cache[key] = dev
        dev
    end

    def remove_scsi_device(host, device, flush: true)
        device = sd_from_path(host, device) unless device.start_with?('/dev/sd')
        return unless device.start_with?('/dev/sd')

        name = device.delete_prefix('/dev/')
        path = "/sys/block/#{name}/device/delete"

        begin
            flush_device_io(host, device) if flush
        rescue StandardError => e
            raise "Could not flush device #{device}: #{e}"
        end

        with_retry do
            break unless scsi_device_present?(host, name)

            rc = @provider.action.ssh(
                :cmds => "echo 1 | sudo tee #{path} >/dev/null",
                :host => host,
                :nostderr => false,
                :silent => true
            )

            break if rc.code == 0 && !scsi_device_present?(host, name)

            raise "Could not remove SCSI device #{device} " \
                  "(rc=#{rc.code}): #{rc.stderr.strip}"
        end
    end

    # Only test's own answers (0 present, 1 absent) count: anything else, SSH
    # failing (255) included, says nothing about the device
    def scsi_device_present?(host, name)
        rc = @provider.action.ssh(
            :cmds => "test -e /sys/block/#{name}",
            :host => host,
            :nostderr => false,
            :silent => true
        )
        return true if rc.code == 0
        return false if rc.code == 1

        error = rc.code == SSH_FAILED ? HostUnreachableError : RuntimeError
        raise error, "Could not check whether /dev/#{name} is still present on " \
                     "#{host || 'the frontend'} (exit code #{rc.code}): " \
                     "#{rc.stderr.to_s.strip}"
    end

    def wait_for_device_removal(host, devices)
        list = devices.map {|d| "/dev/#{File.basename(d)}" }.join(' ')
        script = <<~BASH
            set -e
            deadline=$((SECONDS+30))
            while :; do
                all_gone=1
                for p in "$@"; do
                    if [ -e "$p" ]; then all_gone=0; break; fi
                done
                [ $all_gone -eq 1 ] && exit 0
                [ $SECONDS -ge $deadline ] && exit 1
                sleep 0.5
            done
        BASH
        rc = @provider.action.ssh(
            :cmds => "bash -s -- #{list} <<'EOS'\n#{script}\nEOS\n",
            :host => host,
            :nostdout => false,
            :silent => true
        )
        return true if rc.code == 0

        if rc.code == SSH_FAILED
            raise HostUnreachableError,
                  "Could not reach #{host || 'the frontend'} to check that " \
                  "#{list} were removed"
        end

        raise "SCSI devices #{list} not removed after 30 seconds"
    end

    def device_info(host, device)
        rc = @provider.action.ssh(
            :cmds => "dev=$(readlink -f #{device}); bn=$(basename \"$dev\"); " \
                     'link=$(readlink -f /sys/block/$bn); echo "$link"',
            :host => host,
            :nostdout => false
        )
        raise "Failed to resolve #{device}" if rc.code != 0

        link = rc.stdout.strip
        # Typical: .../hostH/targetH:C:T/H:C:T:L/block/sdX
        # Extract H:C:T:L using some regex
        hctl_info_command = "p='#{link}'; " \
                            'case "$p" in ' \
                            '*/host*/*/target*/*:*:*:*/block/*) echo "$p" | ' \
                            "awk -F'/' '{print $(NF-2)}' ;; " \
                            '*) echo "" ;; esac'

        rc = @provider.action.ssh(
            :cmds => hctl_info_command,
            :host => host,
            :nostdout => false
        )
        raise "Failed to get hctl info for #{device}" if rc.code != 0

        hctl = rc.stdout.strip
        scsi_host, channel, idv, lun = (hctl.split(':') + [nil, nil, nil, nil])[0, 4]

        { :device => device, :host => scsi_host, :channel => channel, :id => idv, :lun => lun }
    end

    def device_size_b(host, device_path)
        script = <<~BASH
            CMD=$(command -v blockdev 2>/dev/null || echo /usr/sbin/blockdev)
            $CMD --getsize64 #{device_path}
        BASH

        rc = @provider.action.ssh(
            :cmds => script,
            :host => host,
            :nostdout => false
        )
        raise "Failed to get size for #{device_path}" if rc.code != 0

        rc.stdout.strip.to_i
    end

    def device_size_mb(host, device_path)
        device_size_b(host, device_path) / 1024 / 1024
    end

    def device_size(host, device_path)
        device_size_mb(host, device_path)
    end

    def sysfs_wwn(host, devices, mpath = nil)
        if mpath
            begin
                dm = sd_from_path(host, mpath[:device])
                rc = @provider.action.ssh(
                    :cmds => "cat /sys/block/#{File.basename(dm)}/dm/uuid",
                    :host => host,
                    :nostdout => false,
                    :silent => true
                )
                wwid = rc.stdout.strip[6..-1]
                return wwid if wwid && !wwid.empty?
            rescue StandardError => e
                raise "Could not get WWN for multipath device #{mpath}: #{e}"
            end
        end

        # Normalize once for correct comparisons later
        dev_basenames = Array(devices).map {|d| File.basename(d.to_s) }

        wwid = sysfs_wwid(host, devices)
        glob_pattern = '/dev/disk/by-id/scsi-'
        rc = @provider.action.ssh(
            :cmds => "ls #{glob_pattern}*",
            :host => host,
            :nostdout => false
        )
        raise 'Could not list SCSI devices' if rc.code != 0

        wwn_paths = rc.stdout.strip.split("\n")

        if wwid && wwn_paths.include?("#{glob_pattern}#{wwid}")
            return wwid
        end

        wwn_paths.each do |wwn_path|
            begin
                rc = @provider.action.ssh(
                    :cmds => "test -L '#{wwn_path}'",
                    :host => host,
                    :nostdout => false,
                    :silent => true
                )
                next if rc.code != 0

                # wwn_path = @provider.action.ssh(
                resolved = @provider.action.ssh(
                    :cmds => "readlink -f '#{wwn_path}'",
                    :host => host,
                    :nostdout => false,
                    :silent => true
                ).stdout.to_s.strip

                if resolved.start_with?('/dev/')
                    name = resolved[5..-1] # "dm-7" or "sdd"

                    if name.start_with?('dm-')
                        slaves_path = "/sys/block/#{name}/slaves"
                        rc = @provider.action.ssh(
                            :cmds => "ls #{slaves_path}",
                            :host => host,
                            :nostdout => false,
                            :silent => true
                        )
                        slaves = rc.stdout.to_s.strip.split("\n").reject \
                            {|s| ['.', '..'].include?(s) }

                        # if devices.any? {|d| slaves.include?(d) }
                        if dev_basenames.any? {|d| slaves.include?(d) }
                            # return wwn_path[glob_pattern.length..-1]
                            return File.basename(wwn_path).sub(/^scsi-/, '')
                        end
                    # elsif devices.include?(name)
                    #     return wwn_path[glob_pattern.length..-1]
                    elsif dev_basenames.include?(name)
                        return File.basename(wwn_path).sub(/^scsi-/, '')
                    end
                end
            rescue StandardError => e
                raise "Could not get WWN for device #{wwn_path}: #{e}"
            end
        end

        ''
    end

    # The WWID of the first device that reports one, in the form udev names
    # the device by (/dev/disk/by-id/scsi-<WWID>): the sysfs designator type
    # prefix (naa., eui., t10.) replaced by its udev type digit.
    def sysfs_wwid(host, devices)
        devices.each do |device|
            rc = @provider.action.ssh(
                :cmds => "cat /sys/block/#{File.basename(device)}/device/wwid",
                :host => host,
                :nostdout => false,
                :silent => true
            )
            next if rc.code != 0

            wwid = rc.stdout.to_s.strip
            next if wwid.empty?

            # + rather than << so the WWN_TYPES strings are left untouched
            return (WWN_TYPES[wwid[0..3]] || '8') + wwid[4..-1]
        end

        ''
    end

    def scsi_wwn(host, path)
        rc = @provider.action.ssh(
            :cmds => format(SCSI_WWN_COMMAND, path),
            :host => host,
            :nostdout => false,
            :silent => true
        )
        return if rc.code != 0

        rc.stdout.strip
    end

    # multipathd exits non-zero when it cannot reach the daemon, older
    # versions exit 0 and print the error instead
    def multipath_running?(host)
        rc = @provider.action.ssh(
            :cmds => 'sudo multipathd show status',
            :host => host,
            :nostdout => false,
            :silent => true
        )

        rc.code == 0 && !rc.stdout.strip.start_with?('error receiving packet')
    end

    def dm_name(host, dm)
        rc = @provider.action.ssh(
            :cmds => "cat /sys/block/#{dm}/dm/name",
            :host => host,
            :nostdout => false,
            :silent => true
        )
        return '' if rc.code != 0

        rc.stdout.strip
    end

    def find_sysfs_multipath_dm(host, devices)
        real_devices = devices.map {|d| sd_from_path(host, d) }.compact
        return if real_devices.empty?

        cmd = real_devices.map do |d|
            "bn=$(basename #{d}); ls -1 /sys/block/$bn/holders 2>/dev/null || true"
        end.join(' ; ')

        rc = @provider.action.ssh(:cmds => cmd, :host => host, :nostdout => false)
        dm = rc.stdout.to_s.split("\n").find {|l| l.start_with?('dm-') }
        dm ? dm.strip : nil
    end

    def needs_flush?(host, path, path_used, was_multipath)
        return false if was_multipath
        return false unless path_used

        path = @provider.action.ssh(
            :cmds => "readlink -f #{path}",
            :host => host,
            :nostdout => false,
            :silent => true
        ).stdout.strip

        path_used = @provider.action.ssh(
            :cmds => "readlink -f #{path_used}",
            :host => host,
            :nostdout => false,
            :silent => true
        ).stdout.strip

        return true if path == path_used

        return !was_multipath && path.split(path_used)[0] != '/dev/'
    end

    def running_long?(time)
        (Time.now - time) > 5
    end

    def remove_connection(
        host = false,
        force: false,
        path_used: nil,
        was_multipath: false
    )
        start_time = Time.now
        begin
            devices_names = by_path_devices(host)
        rescue NoDevicesError => e
            raise e unless force

            # Already removed (or never set up): with force the caller goes on
            # to unmap the LUN, which must not be blocked by an empty host
            OpenNebula::DriverLogger.log_warning "Nothing to remove: #{e.message}"
            return
        end
        if running_long?(start_time)
            OpenNebula::DriverLogger.log_info \
                "Removing connection took #{Time.now - start_time} seconds"
        end
        start_time = Time.now

        multipath_dm = find_sysfs_multipath_dm(host, devices_names)
        if running_long?(start_time)
            OpenNebula::DriverLogger.log_info \
                "Finding multipath device took #{Time.now - start_time} seconds"
        end
        start_time = Time.now
        multipath_name = multipath_dm ? dm_name(host, multipath_dm) : nil
        if running_long?(start_time)
            OpenNebula::DriverLogger.log_info \
                "Finding multipath name took #{Time.now - start_time} seconds"
        end
        start_time = Time.now

        # Handle Multipath
        if multipath_name
            begin
                flush_multipath_device(host, multipath_name)
                multipath_name = nil # Mark as flushed
            rescue StandardError => e
                raise e unless force

                multipath_name = nil # indicates it's missing
            end
        end
        if running_long?(start_time)
            OpenNebula::DriverLogger.log_info \
                "Flushing multipath device took #{Time.now - start_time} seconds"
        end
        start_time = Time.now

        # Check if multipathd is running
        multipath_running = multipath_running?(host)

        # Remove each device
        threads = devices_names.compact.map do |device_name|
            Thread.new do
                max_attempts = 10
                attempts     = 0

                # Tell multipathd to remove the path (if running)
                begin
                    # Each thread times its own steps, start_time is shared
                    step_start = Time.now
                    multipath_del_path(host, device_name) if multipath_running
                    if running_long?(step_start)
                        OpenNebula::DriverLogger.log_info \
                            "Removing path from multipathd took #{Time.now - step_start} seconds"
                    end

                    # Determine if flush is needed

                    flush = needs_flush?(host, device_name, path_used, was_multipath)

                    # Remove the SCSI device
                    step_start = Time.now
                    remove_scsi_device(host, device_name, :flush => flush)
                    if running_long?(step_start)
                        OpenNebula::DriverLogger.log_info \
                            "Removing SCSI device took #{Time.now - step_start} seconds"
                    end
                rescue StandardError => e
                    # remove_scsi_device already retried the host briefly
                    raise e if !force || e.is_a?(HostUnreachableError)

                    attempts += 1
                    if attempts < max_attempts
                        sleep 1
                        retry
                    end

                    raise e
                end
            end
        end

        threads.each(&:join)

        if running_long?(start_time)
            OpenNebula::DriverLogger.log_info \
                "Removing devices took #{Time.now - start_time} seconds"
        end
        start_time = Time.now

        # Wait for device removal. Not rescued: a device still on the host
        # must stop the caller from unmapping its LUN
        begin
            wait_for_device_removal(host, devices_names)
            if running_long?(start_time)
                OpenNebula::DriverLogger.log_info \
                    "Waiting for device removal took #{Time.now - start_time} seconds"
            end
        rescue StandardError
            # Still clean the links, without hiding why the removal failed
            begin
                remove_scsi_symlinks(host, devices_names)
            rescue StandardError => e
                OpenNebula::DriverLogger.log_warning e.message
            end
            raise
        end

        remove_scsi_symlinks(host, devices_names)

        multipath_name
    end

    # Removes the by-id links (udev writes them relative, ../../sdX) that still
    # point at the removed devices or their partitions. Only dangling links
    # are touched: a removed device's name can already belong to a new one.
    def remove_scsi_symlinks(host, devices)
        names = devices.map {|d| File.basename(d) }
        return if names.empty?

        find_command  = 'sudo find /dev/disk/by-id -xtype l \('
        find_command << names.map {|n| " -lname '*/#{n}' -o -lname '*/#{n}[0-9]*'" }.join(' -o ')
        find_command << ' \) -exec unlink {} \;'

        rc = @provider.action.ssh(
            :cmds => find_command,
            :host => host,
            :nostderr => false,
            :silent => true
        )
        return if rc.code != 0 && rc.stderr.include?('No such file or directory')

        raise "Could not remove SCSI symlinks: #{rc.stderr}" if rc.code != 0
    end

    def flush_device_io(host, device)
        rc = @provider.action.ssh(
            :cmds => "test -e #{device}",
            :host => host,
            :nostdout => false,
            :silent => true
        )
        raise "Device #{device} not found" if rc.code != 0

        with_retry do
            Timeout.timeout(30) do
                rc = @provider.action.ssh(
                    :cmds     => format(SYNC_COMMAND, device),
                    :host     => host,
                    :nostderr => false,
                    :silent   => true
                )
                raise "Could not flush device #{device}: #{rc.stderr}" if rc.code != 0
            end
        end
    end

    def flush_multipath_device(host, device)
        with_retry do
            Timeout.timeout(30) do
                rc = @provider.action.ssh(
                    :cmds     => "sudo multipath -f #{device}",
                    :host     => host,
                    :nostderr => false,
                    :silent   => true
                )
                next if rc.stderr.include?('is not a valid argumen')
                raise "Could not flush multipath device #{device}: #{rc.stderr}" \
                    if rc.code != 0
            end
        end
    end

    def wait_for_path(host, path)
        with_retry(:retries => 60, :delay => 0.5) do
            rc = @provider.action.ssh(
                :cmds => "udevadm settle --timeout=6; test -e #{path}",
                :host => host,
                :silent => true
            )
            raise "Path #{path} not found" if rc.code != 0
        end
        true
    end

    # map_name: the map's name when it is not its WWID (user_friendly_names)
    def wait_for_rw(host, wwn, device_path, map_name = nil)
        with_retry(:retries => 10, :delay => 0.5) do
            Timeout.timeout(30) do
                # -l lists every device at the top level, without it the map
                # only shows up nested under each of its paths
                rc = @provider.action.ssh(
                    :cmds     => 'lsblk -J -l -o NAME,RO',
                    :host     => host,
                    :nostdout => false,
                    :silent   => true
                )
                raise "Could not get lsblk data: #{rc.stderr}" if rc.code != 0

                data = JSON.parse(rc.stdout)
                data['blockdevices'].each do |device|
                    name = device['name'].to_s
                    # util-linux < 2.33 writes "0"/"1" rather than booleans
                    ro   = [true, 1, '1'].include?(device['ro'])

                    next if !ro || !(name.include?(wwn) || name == map_name)

                    @provider.action.ssh(
                        :cmds => 'sudo multipath -r',
                        :host => host
                    )
                    raise "Multipath device #{device_path} is still read-only"
                end
            end
            true
        end
    end

    def scan_scsi(host, scsi_host, channel = '-', target = '-')
        # SCSI_SCAN_COMMAND = "echo '%s %s %s' > /sys/class/scsi_host/host%s/scan"
        scan_command = format(SCSI_SCAN_COMMAND, channel, target, id, scsi_host)
        with_retry(:retries => 3, :delay => 1) do
            rc = @provider.action.ssh(
                :cmds => scan_command,
                :host => host,
                :nostderr => false,
                :silent => true
            )
            raise "Scsi scan failed: #{scan_command}: #{rc.stderr}" if rc.code != 0
        end
    end

    # The first of the paths the map is known by to show up, false if none
    # does. Both are polled together: waiting on each in turn would spend the
    # whole timeout on the first before ever looking at the second.
    def find_multipath_device_path(host, wwn)
        paths  = ["/dev/disk/by-id/dm-uuid-mpath-#{wwn}", "/dev/mapper/#{wwn}"]
        script = <<~BASH
            udevadm settle --timeout=6
            for p in #{paths.join(' ')}; do
                [ -e "$p" ] && { echo "$p"; exit 0; }
            done
            exit 1
        BASH

        found = nil
        with_retry(:retries => 60, :delay => 0.5) do
            rc = @provider.action.ssh(
                :cmds => script,
                :host => host,
                :nostdout => false,
                :silent => true
            )
            raise "No multipath device for #{wwn}" if rc.code != 0

            found = rc.stdout.strip
        end

        found
    rescue StandardError
        false
    end

    def find_multipath_device(host, device)
        rc = @provider.action.ssh(
            :cmds => "sudo multipath -l #{device}",
            :host => host,
            :nostdout => false,
            :nostderr => false,
            :silent => true
        )
        raise "Could not find multipath device #{device}: #{rc.stderr}" if rc.code != 0

        lines = rc.stdout.split("\n").map(&:strip).reject(&:empty?)
        return if lines.empty?

        mdev_name = lines[0].split.first
        mdev_path = "/dev/mapper/#{mdev_name}"

        mdev_exists = wait_for_path(host, mdev_path)

        return unless mdev_exists

        devices = Array(lines[3..-1]).each_with_object([]) do |line, arr|
            next if line.include?('policy')

            # Path lines come after the tree characters ("| |- ", "`- ", ...)
            parts = line.sub(/\A[\s|`+-]+/, '').split(/\s+/)
            next unless parts.size >= 3

            # Extract SCSI address (e.g., "4:0:0:50" from "4:0:0:50 sdd 8:48")
            address = parts[0].split(':')
            next unless address.size == 4 && address.all? {|a| a.match?(/\A\d+\z/) }

            arr << {
                :device => "/dev/#{parts[1]}", # Actual device name (sdd)
                :host => address[0],
                :channel => address[1],
                :id => address[2],
                :lun => address[3]
            }
        end

        {
            :device => mdev_path,
            :name => mdev_name,
            :devices => devices
        }
    end

    def multipath_reconfigure(host)
        @provider.action.ssh(
            :cmds => 'sudo multipathd reconfigure',
            :host => host,
            :nostdout => false
        ).stdout
    end

    def multipath_resize_map(host, dm_path)
        # multipathd takes a map by name or by kernel name (dm-N), not by a
        # /dev path
        if dm_path.start_with?('/dev/disk/by-')
            dm_path = File.basename(sd_from_path(host, dm_path))
        end

        command = "sudo multipathd resize map #{dm_path}"
        rc = @provider.action.ssh(
            :cmds => command,
            :host => host,
            :nostdout => false,
            :nostderr => false,
            :silent => true
        )

        # Older multipathd exit 0 and only print fail/timeout
        if rc.code != 0 || rc.stdout.include?('fail') || rc.stdout.include?('timeout')
            output = (rc.stdout.to_s + rc.stderr.to_s).strip
            raise "Could not resize map #{dm_path} (exit code #{rc.code}): #{output}"
        end

        rc.stdout
    end

    def refresh_size(host, device_path)
        by_path_devices(host).each do |sd_path|
            device    = device_info(host, sd_path)
            device_id = "#{device[:host]}:#{device[:channel]}:#{device[:id]}:#{id}"

            rc = @provider.action.ssh(
                :cmds     => "echo '1' | sudo tee " \
                             "/sys/bus/scsi/drivers/sd/#{device_id}/rescan >/dev/null",
                :host     => host,
                :nostderr => false,
                :silent   => true
            )
            next if rc.code == 0

            OpenNebula::DriverLogger.log_warning \
                "Rescan of #{sd_path} failed with exit code #{rc.code}: " \
                "#{rc.stderr.to_s.strip}"
        end

        if multipath_running?(host)
            map = device_path
            map = File.basename(map) if map.start_with?('/dev/mapper/')

            begin
                multipath_resize_map(host, map)
            rescue StandardError => e
                OpenNebula::DriverLogger.log_warning \
                    "Could not resize multipath map #{map}: #{e.message}"
            end
        end

        device_size_b(host, device_path)
    end

    # Brings the host's view of a LUN the array has grown up to expected_size
    # (MB, the size the array now reports): rescans the paths and resizes the
    # multipath map, skipping what already shows that size, so a retry of a
    # resize the host missed only redoes what is left. The resize only counts
    # when the map (what the VM uses) reaches expected_size; anything short of
    # that, or any error on the way, raises HostRefreshError. The array has
    # already grown by then, so callers report it without rolling it back.
    def update_size(host, expected_size, multipath: true)
        device_paths = by_path_devices(host)

        device_paths.each do |device_path|
            unless check_valid_device(host, device_path)
                raise "Path status is down for #{device_path}, cannot update size"
            end
        end

        path_sizes = device_paths.map do |device_path|
            rescan_path_size(host, device_path, expected_size)
        end

        resize_error = nil

        if multipath
            wwn = scsi_wwn(host, device_paths.first)
            mpath_device = wwn && !wwn.empty? && find_multipath_device_path(host, wwn)

            unless mpath_device
                raise HostRefreshError,
                      "No multipath map found for #{device_paths.first} (WWN " \
                      "#{wwn.inspect}) on #{host}: its paths were rescanned but " \
                      'the map the VM uses could not be resized'
            end

            target   = "Multipath map #{mpath_device}"
            new_size = device_size(host, mpath_device)

            if new_size < expected_size
                multipath_reconfigure(host)
                begin
                    multipath_resize_map(host, mpath_device)
                rescue StandardError => e
                    resize_error = e.message
                end

                new_size = device_size(host, mpath_device)
            end
        else
            target   = "Paths #{device_paths.join(', ')}"
            new_size = path_sizes.min
        end

        if new_size < expected_size
            reason = resize_error ? ": #{resize_error}" : ''
            raise HostRefreshError,
                  "#{target} on #{host} reports #{new_size}MB, expected " \
                  "#{expected_size}MB#{reason}"
        end

        if resize_error
            OpenNebula::DriverLogger.log_warning \
                "multipathd reported an error, but #{target} grew: #{resize_error}"
        end

        OpenNebula::DriverLogger.log_info "#{target} reports #{new_size}MB"

        new_size
    rescue HostRefreshError
        raise
    rescue StandardError => e
        raise HostRefreshError,
              "Could not refresh the size of #{describe_mapping} on #{host}: #{e.message}"
    end

    # Rescans one path until it reports expected_size (MB), the array can take
    # a moment to expose the new size. A path already there is not rescanned.
    # Returns the size it ends up with; one that never gets there is left for
    # update_size to report.
    def rescan_path_size(host, device_path, expected_size)
        size = device_size(host, device_path)
        return size if size >= expected_size

        device    = device_info(host, device_path)
        device_id = "#{device[:host]}:#{device[:channel]}:#{device[:id]}:#{id}"
        scsi_path = "/sys/bus/scsi/drivers/sd/#{device_id}"
        rescans   = 0

        loop do
            rc = @provider.action.ssh(
                :cmds => "echo '1' | sudo tee #{scsi_path}/rescan >/dev/null",
                :host => host,
                :nostdout => false,
                :nostderr => false,
                :silent => true
            )
            rescans += 1
            failed = rc.code == 0 ? nil : "exit code #{rc.code}: #{rc.stderr.to_s.strip}"
            sleep 0.05

            new_size = device_size(host, device_path)
            if new_size >= expected_size
                OpenNebula::DriverLogger.log_info \
                    "#{device_path} reports #{new_size}MB (was #{size}MB) " \
                    "after #{rescans} rescans"
                return new_size
            end

            if rescans > 10
                reason = failed ? ", last rescan failed with #{failed}" : ''
                OpenNebula::DriverLogger.log_warning \
                    "#{device_path} reports #{new_size}MB, expected " \
                    "#{expected_size}MB, after #{rescans} rescans#{reason}"
                return new_size
            end

            sleep 1
        end
    end

    # Removes devices that sit at this LUN id on the paths to the array but
    # report another LUN, left behind when that LUN was unmapped or deleted
    # without the host being cleaned up. The kernel does not re-probe an id
    # that still has a device, so until it is gone the LUN just mapped never
    # shows up there.
    #
    # Only devices that are provably dead are removed: not held by any
    # device-mapper map, and the provider confirms (stale_lun_released?) that
    # the LUN they report is gone from the array or mapped nowhere. Anything
    # else is left in place for foreign_device? to report. Runs before the
    # scan, so the scan probes the id afresh.
    def clear_stale_devices(host, paths, lun_id)
        return unless respond_to?(:expected_wwn) && respond_to?(:stale_lun_released?)

        expected = expected_wwn
        return if expected.nil? || expected.empty?

        globs = paths.map {|path| "#{path[:sysfs]}/target*/*:*:*:#{lun_id}/block/*" }

        script = <<~BASH
            for b in #{globs.join(' ')}; do
                [ -e "$b" ] || continue
                n=$(basename "$b")
                h=$(ls "/sys/block/$n/holders" 2>/dev/null | wc -l)
                w=$(cat "/sys/block/$n/device/wwid" 2>/dev/null)
                echo "$n $h $w"
            done
        BASH

        rc = @provider.action.ssh(
            :cmds => script,
            :host => host,
            :nostdout => false,
            :silent => true
        )
        return if rc.code != 0

        released = Hash.new {|h, wwid| h[wwid] = stale_lun_released?(wwid) }
        stale    = []

        rc.stdout.to_s.split("\n").each do |line|
            name, holders, wwid = line.split(' ', 3)
            next if wwid.nil? || wwid.empty?
            next if wwid.downcase.end_with?(expected.downcase)

            if holders.to_i > 0
                OpenNebula::DriverLogger.log_warning \
                    "Stale device /dev/#{name} at LUN #{lun_id} reports #{wwid} but is " \
                    'held by a device-mapper map; leaving it in place'
                next
            end

            stale << name if released[wwid]
        end

        return if stale.empty?

        cmd = stale.map do |name|
            "echo 1 | sudo tee /sys/block/#{name}/device/delete >/dev/null"
        end.join(' ; ')

        @provider.action.ssh(
            :cmds => cmd,
            :host => host,
            :err_msg => "Could not remove stale devices #{stale.join(', ')}"
        )
        wait_for_device_removal(host, stale)

        @__sd_cache&.delete_if {|_, dev| stale.include?(File.basename(dev.to_s)) }

        OpenNebula::DriverLogger.log_warning \
            "Removed stale devices #{stale.join(', ')} at LUN #{lun_id}: the LUN " \
            'they reported is no longer mapped on the array'
    rescue StandardError => e
        OpenNebula::DriverLogger.log_warning \
            "Could not clear stale devices at LUN #{lun_id}: #{e.message}"
    end

    # True when the device at our LUN id is not the LUN we mapped, because a
    # LUN that held this id earlier was unmapped without the host being cleaned
    # up. Reports and skips the path. Devices that are provably dead have
    # already been removed by clear_stale_devices; one that is still here could
    # not be shown dead (it is held by a map, or its LUN still has a mapping,
    # possibly through an id that is not ours), so it is left alone.
    #
    # Fails closed: a device that cannot be checked (its WWID or the expected
    # one cannot be read) raises UnverifiedDeviceError instead of being taken
    # as ours. setup_disk skips such a path; teardown and resize stop.
    def foreign_device?(host, dev)
        return false unless respond_to?(:expected_wwn)

        expected = required_expected_wwn

        actual = sysfs_wwid(host, [dev]).to_s
        if actual.empty?
            raise UnverifiedDeviceError,
                  "Could not read the WWID of #{dev} at LUN #{id}, so it " \
                  "cannot be verified as #{describe_mapping}"
        end

        return false if actual.downcase.end_with?(expected.downcase)

        OpenNebula::DriverLogger.log_warning \
            "Device #{dev} at LUN #{id} reports #{actual}, which is not " \
            "#{describe_mapping}. Skipping it as stale; the host needs a SCSI " \
            'rescan to clear it.'

        true
    end

    # The WWN the device behind this mapping must end with. Raises when the
    # provider cannot tell it, so no device is ever used unverified.
    def required_expected_wwn
        expected = expected_wwn
        return expected unless expected.nil? || expected.empty?

        raise UnverifiedDeviceError,
              "Could not get the expected WWN of #{describe_mapping}, so its " \
              'devices cannot be verified'
    end

    def verify_wwn(wwn, devices)
        return unless respond_to?(:expected_wwn)

        expected = required_expected_wwn
        return if wwn.to_s.downcase.end_with?(expected.downcase)

        raise "Device #{devices} for LUN #{id} reports WWN #{wwn}, which does " \
              "not match the expected serial (#{expected}). Likely " \
              'a stale device from a LUN that previously held this id.'
    end

    def multipath_add_wwid(host, wwid)
        rc = @provider.action.ssh(
            :cmds => "sudo multipath -a #{wwid}",
            :host => host,
            :nostderr => false,
            :silent => true
        )
        unless rc.code == 0
            OpenNebula::DriverLogger.log_error \
                "Could not add WWID #{wwid} on host #{host}: #{rc.stderr}"
        end
        rc.code == 0
    end

    def multipath_add_path(host, path)
        rc = @provider.action.ssh(
            :cmds => "sudo multipathd add path #{path}",
            :host => host,
            :nostderr => false,
            :silent => true
        )
        return if rc.code == 0

        mpath_check = @provider.action.ssh(
            :cmds => "sudo multipathd show path #{path}",
            :host => host,
            :nostdout => false,
            :silent => true
        )
        if mpath_check.code == 0 && mpath_check.stdout.include?('running')
            OpenNebula::DriverLogger.log_info "Path #{path} already exists on host #{host}"
            return
        end
        OpenNebula::DriverLogger.log_error \
            "Could not add path #{path} on host #{host}: #{rc.stderr}"
    end

    # Not checked: a forced teardown repeats it after the path is gone, and
    # the device removal that follows is what has to succeed
    def multipath_del_path(host, path)
        rc = @provider.action.ssh(
            :cmds => "sudo multipathd del path #{path}",
            :host => host,
            :nostdout => false,
            :nostderr => false,
            :silent => true
        )
        return rc if rc.code == 0

        OpenNebula::DriverLogger.log_info \
            "multipathd did not delete path #{path} (exit code #{rc.code}): " \
            "#{(rc.stderr.to_s + rc.stdout.to_s).strip}"
        rc
    end

    # dm is the kernel name of the map's device (dm-N)
    def multipath_del_map(host, dm)
        map_name = dm_name(host, dm)
        return if map_name.empty?

        rc = @provider.action.ssh(
            :cmds => "sudo multipathd del map #{map_name}",
            :host => host,
            :nostderr => false,
            :silent => true
        )
        if rc.code != 0
            OpenNebula::DriverLogger.log_error \
                "Could not delete map #{map_name} on host #{host}: #{rc.stderr}"
            return
        end

        return if dm_name(host, dm).empty?

        raise "Map #{map_name} is still present on host #{host} after deleting it"
    end

    def wait_for_mpath_device(host, mpath)
        return if mpath.nil?

        with_retry(:retries => 30, :delay => 0.5) do
            Timeout.timeout(30) do
                rc = @provider.action.ssh(
                    :cmds => "sudo multipath -C #{sd_from_path(host, mpath[:device])}",
                    :host => host,
                    :nostdout => false,
                    :silent => true
                )
                raise "Could not find multipath device #{mpath}" if rc.code != 0

                return true
            end
        end
    end

    def setup_disk(host: false)
        warned = {}

        with_retry(RuntimeError, :retries => 3, :delay => 1) do
            paths   = scsi_paths(host)
            devices = []
            errors  = []
            mutex   = Mutex.new
            lun_id  = id

            clear_stale_devices(host, paths, lun_id)

            threads = paths.map do |path|
                Thread.new do
                    begin
                        scan_scsi(host, path[:host], path[:channel], path[:target])

                        dev = path_device(host, path, lun_id)
                        wait_for_path(host, dev)

                        if foreign_device?(host, dev)
                            raise "#{dev} holds a stale device for another LUN"
                        end

                        mutex.synchronize { devices << dev }
                    rescue StandardError => e
                        mutex.synchronize do
                            errors << "#{path[:label]}: #{e.message}"
                        end
                    end
                end
            end

            threads.each(&:join)

            # Surface paths that never showed up even when others did: the
            # copy will succeed on the remaining paths and the failure would
            # otherwise only appear at teardown.
            errors.each do |error|
                next if warned[error]

                warned[error] = true
                OpenNebula::DriverLogger.log_warning \
                    "No path to LUN #{lun_id} via #{error}"
            end

            if devices.empty?
                labels = paths.map {|p| p[:label] }.join(', ')
                reason = errors.empty? ? '' : ": #{errors.last}"

                raise "No device for #{describe_mapping} on any path (#{labels})#{reason}"
            end

            devices.each {|dev| multipath_add_path(host, dev) }

            mpath = find_multipath_device(host, devices.first)

            if mpath.nil?
                # multipathd does not build a map for a WWID it does not know
                # yet when find_multipaths is "strict", nor for a single path
                # when it is "on"/"yes" - and a LUN that only some of the paths
                # report legitimately has one path. Register it rather than
                # failing the deployment over a working, if degraded, device.
                wwid = scsi_wwn(host, devices.first)

                if wwid && !wwid.empty?
                    OpenNebula::DriverLogger.log_warning \
                        "multipathd built no map for LUN #{lun_id} on " \
                        "#{devices.join(', ')}: registering WWID #{wwid} so " \
                        'multipath can map it'

                    multipath_add_wwid(host, wwid)
                    multipath_reconfigure(host)
                    devices.each {|dev| multipath_add_path(host, dev) }

                    mpath = find_multipath_device(host, devices.first)
                end
            end

            raise "Could not find multipath device for #{devices}" if mpath.nil?

            wait_for_mpath_device(host, mpath)
            wwn = sysfs_wwn(host, devices, mpath)
            raise "Could not get WWN for multipath device #{mpath}" if wwn.nil? || wwn.empty?

            verify_wwn(wwn, devices)

            # The map is only named after the WWID when user_friendly_names is
            # off; with it on it is mpathN. The by-id link carries the WWID
            # whatever the map is named, the map's own path is the fallback.
            wwn_path = find_multipath_device_path(host, wwn) || mpath[:device]
            wait_for_rw(host, wwn, wwn_path, mpath[:name])
            return wwn_path
        end
    end

end
