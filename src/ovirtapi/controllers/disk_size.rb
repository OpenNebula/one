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
require 'open3'
require 'shellwords'

require_relative 'storage_controller'
require_relative 'helper_functions'

# DiskSize reads the sizes of VM disks on the VM's host, as the guest sees them.
#
# OpenNebula keeps disk sizes in MiB, but the device behind a disk can be larger: block devices
# are rounded up to the allocation granularity of their storage (LVM extents, DRBD metadata).
# Guests use that space (cloud-init growpart) and backup tools reject data beyond the disk size
# they were told, so disks report the size of their device.
class DiskSize

    # VM states with the disks on a host: ACTIVE, SUSPENDED, POWEROFF
    HOST_STATES = [3, 5, 8]

    # Seconds a probe of a VM is reused while its host and disks don't change
    TTL = 600
    FAILED_TTL = 60

    TIMEOUT = 10

    @cache = {}
    @mutex = Mutex.new

    # Returns the size in bytes of a disk of a VM, nil if it can't be read: the VM isn't on a
    # host, the disk has no file or device there (network disks), or the host doesn't answer.
    def self.bytes(client, vm_hash, disk_id)
        vm = vm_hash['VM']
        return unless HOST_STATES.include?(vm['STATE'].to_i)

        history = vm.dig('HISTORY_RECORDS', 'HISTORY')
        history = history.last if history.is_a?(Array)
        host = history&.dig('HOSTNAME').to_s
        dir = system_dir(client, history&.dig('DS_ID'), vm['ID'])
        return if host.empty? || dir.nil?

        disks = vm.dig('TEMPLATE', 'DISK')
        disks = [disks] if disks.is_a?(Hash)
        disks = Array(disks).map do |disk|
            [disk['DISK_ID'].to_i, disk['SIZE'].to_i, disk['DRIVER'] || disk['FORMAT']]
        end
        return if disks.empty?

        key = [host, dir, disks]
        sizes = cached(vm['ID'].to_i, key) || store(vm['ID'].to_i, key, probe(host, dir, disks))
        sizes[disk_id.to_i]
    end

    # The VM's directory on its host, <BASE_PATH of the system datastore>/<VM ID>
    def self.system_dir(client, ds_id, vm_id)
        return if ds_id.nil?

        ds = StorageController.get_one_datastores(client, ds_id.to_i)
        base_path = ds && Helper.resource_hash(client, ds).dig('DATASTORE', 'BASE_PATH')
        return if base_path.to_s.empty?

        File.join(base_path, vm_id.to_s)
    end

    # Reads the virtual size of the disks of a VM in one SSH call, the size of the device for
    # raw disks on block devices. Returns a hash of disk ID => bytes, empty on failure.
    def self.probe(host, dir, disks)
        script = disks.map do |id, _, format|
            args = ['qemu-img', 'info', '-U', '--output=json']
            args.push('-f', format) if ['raw', 'qcow2'].include?(format)
            args << File.join(dir, "disk.#{id}")
            "printf '%s ' #{id}; #{Shellwords.join(args)} 2>/dev/null | tr -d '\\n'; echo"
        end.join('; ')

        out, err, status = Open3.capture3('timeout', TIMEOUT.to_s, 'ssh', '-o', 'BatchMode=yes',
                                          '-o', "ConnectTimeout=#{TIMEOUT}", host, script)
        unless status.success?
            LOGGER.warn("Unable to read the disk sizes in #{dir} on #{host}: #{err.strip}")
            return {}
        end

        out.each_line.with_object({}) do |line, sizes|
            id, info = line.split(' ', 2)
            next if info.to_s.strip.empty?

            size = JSON.parse(info)['virtual-size'].to_i
            sizes[id.to_i] = size if size.positive?
        rescue JSON::ParserError
            LOGGER.warn("Unable to parse the size of disk #{id} in #{dir} on #{host}")
        end
    end

    def self.cached(vm_id, key)
        @mutex.synchronize do
            entry = @cache[vm_id]
            entry[:sizes] if entry && entry[:key] == key && entry[:expires] > now
        end
    end

    def self.store(vm_id, key, sizes)
        ttl = sizes.empty? ? FAILED_TTL : TTL
        @mutex.synchronize do
            time = now
            @cache.delete_if {|_, entry| entry[:expires] <= time }
            @cache[vm_id] = { :key => key, :sizes => sizes, :expires => time + ttl }
        end
        sizes
    end

    def self.now
        Process.clock_gettime(Process::CLOCK_MONOTONIC)
    end

    private_class_method :system_dir, :probe, :cached, :store, :now

end
