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
require 'opennebula'
require 'logger'
require 'fileutils'
require 'securerandom'
require 'tempfile'

require_relative 'vm_controller'
require_relative 'disk_controller'
require_relative 'storage_controller'
require_relative 'helper_functions'

IMAGE_STATES = {
    0  => { :name => 'INIT', :short => 'init' },
  1  => { :name => 'READY', :short => 'rdy' },
  2  => { :name => 'USED', :short => 'used' },
  3  => { :name => 'DISABLED', :short => 'disa' },
  4  => { :name => 'LOCKED', :short => 'lock' },
  5  => { :name => 'ERROR', :short => 'err' },
  6  => { :name => 'CLONE', :short => 'clon' },
  7  => { :name => 'DELETE', :short => 'dele' },
  8  => { :name => 'USED_PERS', :short => 'used' },
  9  => { :name => 'LOCKED_USED', :short => 'lock' },
  10 => { :name => 'LOCKED_USED_PERS', :short => 'lock' }
}

# BackupController is responsible for managing backups in OpenNebula.
class BackupController

    BACKUP_LOCK_COUNT = 64

    def self.is_backup_finalized?(client, vm_id, backup_id, increment_source)
        uuid = find_uuid_by_details(client, vm_id, backup_id, increment_source)
        return false if uuid.nil?

        mapping_path = get_mapping_file_path(client)
        return false unless mapping_path && File.exist?(mapping_path)

        mapping = read_backup_mapping(mapping_path)
        finalized = mapping.dig(uuid, 'finalized') || false
        LOGGER.info("Finalize check: vm_id=#{vm_id} backup_id=#{backup_id} " \
            "increment_source=#{increment_source} uuid=#{uuid} finalized=#{finalized}")
        finalized
    end

    # Veeam backup datastore will be the one containing the attribute VEEAM_DS=YES
    def self.find_backup_ds(client)
        if defined?(VEEAM_DATASTORE) && VEEAM_DATASTORE
            return VEEAM_DATASTORE.to_i
        end

        ds_pool = OpenNebula::DatastorePool.new(client)
        rc = ds_pool.info_all

        if OpenNebula.is_error?(rc)
            LOGGER.error "Error: #{rc.message}"
            return '401_error' # Returning as string to avoid issues if ds ID is really 401
        end
        # puts ds_pool.to_xml
        ds_hash = ds_pool.to_hash
        ds_list = ds_hash['DATASTORE_POOL']['DATASTORE']

        ds_list.each do |ds|
            if ds.dig('TEMPLATE', 'VEEAM_DS') == 'YES'
                return ds['ID'].to_i
            end
        end
        LOGGER.error 'No datastore with attribute VEEAM_DS=YES found.'
        return
    end

    def self.get_datastore_base_path(client, ds_id)
        datastore = OpenNebula::Datastore.new_with_id(ds_id, client)
        rc = datastore.info(true)
        if OpenNebula.is_error?(rc)
            LOGGER.error "Error fetching datastore info: #{rc.message}"
            return '/var/lib/one/datastores'
        end

        ds_hash = datastore.to_hash['DATASTORE']
        ds_hash['BASE_PATH'] || '/var/lib/one/datastores'
    end

    # Helper method to get the path to the Veeam mapping file
    def self.get_mapping_file_path(client, ds_id = find_backup_ds(client))
        return if ds_id.nil? || ds_id == '401_error'

        base_path = get_datastore_base_path(client, ds_id)
        FileUtils.mkdir_p(base_path) unless Dir.exist?(base_path)

        "#{base_path}/veeam_mapping.json"
    end

    # Lock a separate file so opening the JSON for writing cannot truncate it
    # before the lock is acquired. Keep this lock file in place between calls.
    def self.with_mapping_lock(mapping_path, mode = File::LOCK_EX)
        File.open("#{mapping_path}.lock", File::RDWR | File::CREAT, 0o644) do |lock|
            lock.flock(mode)
            yield
        ensure
            lock.flock(File::LOCK_UN)
        end
    end

    def self.read_backup_mapping(mapping_path)
        with_mapping_lock(mapping_path, File::LOCK_SH) do
            File.exist?(mapping_path) ? JSON.parse(File.read(mapping_path)) : {}
        end
    end

    # Serialize lifecycle operations for the same VM across API workers. Use
    # a bounded set of locks separate from the lock protecting the JSON file.
    def self.with_backup_lock(mapping_path, vm_id, &block)
        lock_index = vm_id.to_i % BACKUP_LOCK_COUNT
        with_mapping_lock("#{mapping_path}.vm-#{lock_index}", &block)
    end

    # Keep the previous mapping readable if writing the replacement fails.
    def self.write_backup_mapping(mapping_path, mapping)
        mode = File.exist?(mapping_path) ? File.stat(mapping_path).mode : (0o666 & ~File.umask)
        Tempfile.create('veeam-mapping', File.dirname(mapping_path)) do |file|
            file.write(JSON.pretty_generate(mapping))
            file.flush
            file.chmod(mode & 0o777)
            File.rename(file.path, mapping_path)
        end
    end

    def self.finalized_backup?(entry)
        entry['finalized'].to_s.downcase == 'true'
    end

    def self.provisional_backup?(entry)
        !finalized_backup?(entry) && entry['backup_id'].to_s.empty? &&
            entry['increment_src'].to_s.empty?
    end

    def self.record_pending_backup(mapping_path, vm_id, checkpoint, new_backup:)
        uuid = SecureRandom.uuid

        with_mapping_lock(mapping_path) do
            mapping = File.exist?(mapping_path) ? JSON.parse(File.read(mapping_path)) : {}
            if new_backup
                mapping.delete_if do |old_uuid, entry|
                    next false unless entry['vm_id'].to_s == vm_id.to_s &&
                                      provisional_backup?(entry)

                    LOGGER.info "Removing stale backup mapping #{old_uuid} for VM #{vm_id}"
                    true
                end
            end

            mapping[uuid] = {
                'vm_id' => vm_id,
                'backup_id' => '',
                'increment_src' => '',
                'finalized' => false,
                'invalid' => false,
                'checkpoint' => checkpoint
            }
            write_backup_mapping(mapping_path, mapping)
        end
        uuid
    end

    def self.with_vm_backup(client, vm_id, uuid)
        mapping_path = get_mapping_file_path(client)
        raise Helper::LookupError.new(404, 'Backup mapping not found') unless mapping_path

        with_backup_lock(mapping_path, vm_id) do
            vm = VmController.get_one_vms(client, :vm_id => vm_id)
            entry = read_backup_mapping(mapping_path)[uuid]
            unless entry && entry['vm_id'].to_s == vm_id.to_s
                raise Helper::LookupError.new(404, 'Backup not found')
            end

            if provisional_backup?(entry) && !entry['failed'] &&
               pending_backup_phase(vm, entry) == 'failed'
                entry = mark_pending_backup_failed(mapping_path, uuid)
            end

            yield vm, entry, mapping_path
        end
    end

    def self.mark_pending_backup_failed(mapping_path, uuid)
        with_mapping_lock(mapping_path) do
            mapping = JSON.parse(File.read(mapping_path))
            entry = mapping.fetch(uuid)
            if provisional_backup?(entry)
                entry['failed'] = true
                entry['invalid'] = true
                write_backup_mapping(mapping_path, mapping)
                LOGGER.info "Marked backup mapping #{uuid} failed for VM #{entry['vm_id']}"
            end
            entry
        end
    end

    def self.backup_state(state_number)
        # OpenNebula ImageState enum:
        # 0: INIT, 1: READY, 2: USED, 3: DISABLED, 4: LOCKED, 5: ERROR,
        # 6: CLONE, 7: DELETE, 8: USED_PERS, 9: LOCKED_USED, 10: LOCKED_USED_PERS
        # RHV backup phases: failed, finalizing, initializing, ready, starting, succeeded
        phase = case state_number
                when 0
                    'starting'
                when 1
                    'ready'
                when 2, 6, 8
                    'unknown'
                when 3, 5, 7
                    'failed'
                when 4, 9, 10
                    'finalizing'
                else
                    'unknown'
                end
        LOGGER.info("backup_state: state_number=#{state_number} phase=#{phase}")
        phase
    end

    def self.get_backup(client, backup_id)
        # Sometimes only the image id is provided
        if backup_id.include?('-')
            begin
                decoded = decrypt_backup_uuid(client, backup_id)
                backup_id = decoded[:id]
            rescue StandardError => e
                LOGGER.error "Invalid backup UUID: #{e.message}"
                return 404
            end
        end

        backup_image = OpenNebula::Image.new(OpenNebula::Image.build_xml(backup_id), client)
        rc = backup_image.info
        if OpenNebula.is_error?(rc)
            LOGGER.error "Error: #{rc.message}"
            return 401 # Most common cause
        end
        return backup_image
    end

    # An interactive backup stays in BACKUP/BACKUP_POWEROFF until finalized.
    # Returning to a normal VM state before finalize means the operation ended
    # unsuccessfully, even if OneBEX still has stale export status.
    def self.pending_backup_phase(vm, entry, status_response = nil)
        if entry
            return vm.status == 'back' ? 'finalizing' : 'succeeded' if finalized_backup?(entry)
            return 'failed' if entry['failed']
            return 'failed' if ['runn', 'poff'].include?(vm.status)
        end

        return 'ready' if status_response && status_response['STATUS'].to_s == 'executing'

        'starting'
    end

    def self.update_backup_mapping(client, uuid, backup_id, increment_src, checkpoint = '0')
        mapping_path = get_mapping_file_path(client)
        return if mapping_path.nil?

        with_mapping_lock(mapping_path) do
            return unless File.exist?(mapping_path)

            mapping = JSON.parse(File.read(mapping_path))
            if mapping[uuid]
                entry = mapping[uuid]
                incoming_identity = !backup_id.to_s.empty? || !increment_src.to_s.empty?
                existing_identity = !entry['backup_id'].to_s.empty? ||
                                    !entry['increment_src'].to_s.empty?

                if incoming_identity && existing_identity &&
                   (entry['backup_id'].to_s != backup_id.to_s ||
                    entry['increment_src'].to_s != increment_src.to_s)
                    LOGGER.warn "Refusing to remap backup UUID #{uuid} from " \
                        "backup_id=#{entry['backup_id']} increment_src=#{entry['increment_src']} " \
                        "to backup_id=#{backup_id} increment_src=#{increment_src}"
                    return false
                end

                if incoming_identity
                    entry['backup_id'] = backup_id
                    entry['increment_src'] = increment_src
                end

                mapping[uuid]['finalized'] ||= false
                current_checkpoint = mapping[uuid]['checkpoint'].to_s

                if current_checkpoint.empty? || current_checkpoint == '0'
                    mapping[uuid]['checkpoint'] = checkpoint
                end
                write_backup_mapping(mapping_path, mapping)
            end
        end
        LOGGER.info("Updated backup mapping: uuid=#{uuid} " \
            "backup_id=#{backup_id} increment_src=#{increment_src}")
    end

    def self.find_uuid_by_details(client, vm_id, backup_id, increment_src)
        mapping_path = get_mapping_file_path(client)
        return unless mapping_path && File.exist?(mapping_path)

        mapping = read_backup_mapping(mapping_path)
        # First try exact match
        mapping.each do |uuid, details|
            if details['vm_id'] == vm_id &&
                details['backup_id'] == backup_id &&
                details['increment_src'] == increment_src
                return uuid
            end
        end
        nil
    end

    def self.decrypt_backup_uuid(client, uuid)
        mapping_path = get_mapping_file_path(client)
        if mapping_path.nil? || !File.exist?(mapping_path)
            raise 'Mapping file not found'
        end

        mapping = read_backup_mapping(mapping_path)
        entry = mapping[uuid]
        if entry.nil?
            raise 'UUID not found in mapping'
        end

        LOGGER.info("Decrypted backup UUID #{uuid}: vm_id=#{entry['vm_id']} " \
            "backup_id=#{entry['backup_id']} increment_src=#{entry['increment_src']} " \
            "checkpoint=#{entry['checkpoint']}")
        { :id => entry['backup_id'], :increment => entry['increment_src'],
:vm_id => entry['vm_id'], :checkpoint => entry['checkpoint'] }
    end

    def self.onebackup_to_ovirtbackup(client, onebackup, increment, full_backup_id = nil)
        # Update backup info
        rc = onebackup.info
        if OpenNebula.is_error?(rc)
            LOGGER.error "Error: #{rc.message}"
            return 401, 'Unauthenticated'
        end

        if onebackup.nil?
            LOGGER.error('Unable to retrieve backup.')
            return 404, 'VM not found'
        end

        # Convert to hash
        backup_hash = onebackup.to_hash['IMAGE']
        vm_id = backup_hash['VMS']['ID'].to_i

        increments = backup_hash.dig('BACKUP_INCREMENTS', 'INCREMENT')
        increments = [increments] if increments.is_a?(Hash)
        increment_hash = get_increment_by_source(increment, increments)

        source_for_uuid = if increment_hash && increment_hash['SOURCE']
                              increment_hash['SOURCE']
                          elsif backup_hash['SOURCE']
                              backup_hash['SOURCE']
                          elsif increment
                              increment.to_s
                          else
                              '0'
                          end

        # Build full deterministic UUID that will be returned to Veeam
        full_backup_id ||= find_uuid_by_details(client, vm_id, backup_hash['ID'],
                                                source_for_uuid)
        LOGGER.info("Full backup ID: #{full_backup_id}")
        # Normalize source by removing leading zeros for attribute key
        normalized_source = source_for_uuid.to_s.sub(/^0+/, '')
        normalized_source = '0' if normalized_source.empty?
        normalized_source.upcase
        finalized = is_backup_finalized?(client, vm_id, backup_hash['ID'], source_for_uuid)
        phase = finalized ? 'succeeded' : backup_state(backup_hash['STATE'].to_i)

        # If phase is unknown, retry until it resolves or reaches the retry limit.
        if phase == 'unknown'
            retries = 0
            while retries < BACKUP_PHASE_MAX_RETRIES && phase == 'unknown'
                sleep 5
                refreshed = get_backup(client, backup_hash['ID'].to_s) rescue nil
                break if refreshed.nil? || refreshed == 401 || refreshed == 404

                # Update working hash and re-evaluate finalized/state
                backup_hash = refreshed.to_hash['IMAGE']
                finalized = is_backup_finalized?(client, vm_id, backup_hash['ID'], source_for_uuid)
                phase = finalized ? 'succeeded' : backup_state(backup_hash['STATE'].to_i)
                retries += 1
            end
            LOGGER.info("Backup phase resolved after #{retries} retries: #{phase}")
        else
            LOGGER.info("Backup phase: #{phase}")
        end

        backup_data = {
            :creation_date => backup_hash['REGTIME'],
          :modification_date => backup_hash['REGTIME'],
          :phase => phase,
          :to_checkpoint_id => full_backup_id.to_s,
          :snapshot => {
              :id => '7c6fc411-a58b-4892-bcb1-dfdf8db257fb'
          },
          :vm => {
              :href => "/ovirt-engine/api/vms/#{Helper.int_to_uuid(backup_hash['VMS']['ID'].to_i)}",
              :id => Helper.int_to_uuid(backup_hash['VMS']['ID'].to_i).to_s
          },
          :actions => {
              :link => [
                  {
                      :href => '/ovirt-engine/api/vms/' \
                        "#{Helper.int_to_uuid(backup_hash['VMS']['ID'].to_i)}" \
                        "/backups/#{full_backup_id}/finalize",
                      :rel => 'finalize'
                  }
              ]
          },
          :description => backup_hash['TEMPLATE']['VEEAM_DESCRIPTION'].to_s,
          :link => [
              {
                  :href => '/ovirt-engine/api/vms/' \
                    "#{Helper.int_to_uuid(backup_hash['VMS']['ID'].to_i)}" \
                    "/backups/#{full_backup_id}/disks",
                  :rel => 'disks'
              }
          ],
          :href => "/ovirt-engine/api/vms/#{Helper.int_to_uuid(backup_hash['VMS']['ID'].to_i)}" \
            "/backups/#{full_backup_id}",
          :id => full_backup_id.to_s
        }

        if increment_hash && increment_hash['PARENT_ID'] && increment_hash['PARENT_ID'] != '-1'
            LOGGER.info("Backup is incremental, parent ID: #{increment_hash['PARENT_ID']}")
            parent_increment = get_increment_by_id(increment_hash['PARENT_ID'], increments)
            if parent_increment && parent_increment['SOURCE']
                backup_data[:from_checkpoint_id] =
                    find_uuid_by_details(client, vm_id, backup_hash['ID'],
                                         parent_increment['SOURCE'])
            else
                LOGGER.warn 'Parent increment metadata not found for' \
                    " #{increment_hash['PARENT_ID']}, skipping from_checkpoint_id"
            end
        end

        return backup_data.to_json
    end

    def self.onebackup_to_ovirtbackup_pending(_client, vm_id, full_backup_id, increment_source,
                                              veeam_description = '')
        require 'time'

        creation_date = Time.now.to_i

        vm_uuid = Helper.int_to_uuid(vm_id)

        backup_data = {
            :creation_date => creation_date,
            :modification_date => creation_date,
            :phase => 'starting',
            :to_checkpoint_id => full_backup_id.to_s,
            :snapshot => {
                :id => '7c6fc411-a58b-4892-bcb1-dfdf8db257fb'
            },
            :vm => {
                :href => "/ovirt-engine/api/vms/#{vm_uuid}",
                :id => vm_uuid.to_s
            },
            :actions => {
                :link => [
                    {
                        :href => "/ovirt-engine/api/vms/#{vm_uuid}/backups" \
                            "/#{full_backup_id}/finalize",
                        :rel => 'finalize'
                    }
                ]
            },
            :description => veeam_description,
            :link => [
                {
                    :href => "/ovirt-engine/api/vms/#{vm_uuid}/backups/#{full_backup_id}/disks",
                    :rel => 'disks'
                }
            ],
            :href => "/ovirt-engine/api/vms/#{vm_uuid}/backups/#{full_backup_id}",
            :id => full_backup_id.to_s
        }

        if increment_source != '0'
            backup_data[:from_checkpoint_id] = increment_source
        end

        return backup_data.to_json
    end

    # Convert a full OpenNebula backup image into one or more oVirt-style
    # backup entries. Some backups contain multiple increments; this helper
    # returns an array of parsed JSON objects suitable for inclusion in the
    # API response.
    def self.backup_image_to_ovirt_backups(client, onebackup)
        return [] if onebackup.nil?

        full_backup_hash = onebackup.to_hash

        increments = full_backup_hash.dig('IMAGE', 'BACKUP_INCREMENTS', 'INCREMENT')
        increments = [increments] if increments.is_a?(Hash)

        sources = if increments && !increments.empty?
                      increments.sort_by {|increment| increment['ID'].to_i }
                                .map {|increment| increment['SOURCE'] }
                  else
                      [full_backup_hash.dig('IMAGE', 'SOURCE')]
                  end

        results = []
        sources.compact.each do |source|
            parsed = BackupController.onebackup_to_ovirtbackup(client, onebackup, source)
            begin
                results << JSON.parse(parsed)
            rescue StandardError
                # If parsing fails (e.g., error tuple returned), skip.
            end
        end

        results
    end

    # High-level helper to return oVirt-style backups for a VM.
    # Returns [status_code, json_string]
    def self.get_ovirt_backups_for_vm(client, vm_id, include_invalid = false)
        vm = VmController.get_one_vms(client, :vm_id => vm_id)

        vm_hash = vm.to_hash

        unless vm_hash['VM'] && vm_hash['VM']['BACKUPS'] &&
                vm_hash['VM']['BACKUPS']['BACKUP_IDS'] &&
                vm_hash['VM']['BACKUPS']['BACKUP_IDS']['ID']
            # No backups metadata present
            return 200, { :backup => [] }.to_json
        end

        backup_ids = vm_hash['VM']['BACKUPS']['BACKUP_IDS']['ID']

        backup_list = if backup_ids.is_a?(String)
                          [backup_ids]
                      else
                          backup_ids
                      end

        ovirt_backups = []
        backup_list.each do |backup|
            full_backup = get_backup(client, backup)
            next if full_backup.nil? || full_backup == 401 || full_backup == 404

            entries = backup_image_to_ovirt_backups(client, full_backup)
            ovirt_backups.concat(entries) if entries.is_a?(Array)
        end

        unless include_invalid
            invalid_checkpoints = invalid_checkpoint_ids(client, vm_id)
            ovirt_backups.reject! do |backup|
                checkpoint_id = backup['to_checkpoint_id'] || backup['id']
                invalid = invalid_checkpoints.include?(checkpoint_id.to_s)
                if invalid
                    LOGGER.info "Omitting invalid checkpoint #{checkpoint_id} from backup list"
                end
                invalid
            end
        end

        return 200, { :backup => ovirt_backups }.to_json
    end

    def self.increment_available?(client, vm, selected_disk_ids = nil)
        # Check if the VM has any RAW disks that are NOT in a ceph or lvm_thin
        # environment. If a raw disk lives on LVM_THIN or CEPH (RBD), or its
        # driver supports interactive RAW backups in TM_MAD_CONF, incremental
        # backups are available.
        vm_hash = vm.to_hash
        disks = vm_hash['VM']['TEMPLATE']['DISK']
        return true if disks.nil?

        if disks.is_a?(Hash)
            disks = [disks]
        end
        unless selected_disk_ids.nil?
            disks = disks.select {|disk| selected_disk_ids.include?(disk['DISK_ID'].to_i) }
        end

        tm_confs = nil
        disks.each do |disk|
            # LVM_THIN_ENABLE attribute must be included in oned.conf as INHERIT_DATASTORE_ATTR
            is_lvmthin = Helper.lvm_thin_enabled?(disk['TM_MAD'], disk['LVM_THIN_ENABLE'])
            is_ceph    = disk['TYPE'] == 'RBD'
            is_netapp = disk['TM_MAD'] == 'netapp'

            # If the disk is RAW and not on lvm_thin nor ceph/netapp, incremental backups
            # are NOT available, unless its driver supports interactive and incremental
            # RAW backups.
            next unless disk['FORMAT'] == 'raw' && !is_lvmthin && !is_ceph && !is_netapp

            tm_confs ||= interactive_tm_confs(client)
            next if raw_increment_driver?(disk['TM_MAD'], tm_confs)

            LOGGER.info "VM #{vm.id} has RAW disk(s), incremental backup not available."
            return false
        end

        LOGGER.info "VM #{vm.id} has no RAW disks or RAW disks are on" \
            ' LVM_THIN/CEPH/NETAPP, incremental backup available.'
        return true
    end

    # Seconds the TM_MAD_CONF attributes read from oned are reused, disks are
    # listed with every VM request
    TM_CONFS_TTL = 60

    # Interactive backup support of the TM drivers from their TM_MAD_CONF
    # (INTERACTIVE_BACKUP, INTERACTIVE_BACKUP_FORMATS) by driver name. Drivers
    # without INTERACTIVE_BACKUP are left out.
    def self.interactive_tm_confs(client)
        if @tm_confs && Time.now - @tm_confs_time < TM_CONFS_TTL
            return @tm_confs
        end

        one_client = client.is_a?(Helper::Inventory) ? client.client : client
        config = OpenNebula::System.new(one_client).get_configuration

        if OpenNebula.is_error?(config)
            LOGGER.warn "Unable to read TM_MAD_CONF from oned: #{config.message}"
            return {}
        end

        confs = {}
        config.each('TM_MAD_CONF') do |conf|
            interactive = conf['INTERACTIVE_BACKUP'].to_s.strip
            next if interactive.empty?

            formats = conf['INTERACTIVE_BACKUP_FORMATS'].to_s.split(',')
            formats = formats.map {|format| format.strip.downcase }.reject(&:empty?)

            confs[conf['NAME'].to_s.downcase] = {
                :interactive => interactive.casecmp('YES').zero?,
                :formats     => formats
            }
        end

        @tm_confs_time = Time.now
        @tm_confs = confs
    end

    # Whether the driver of a RAW disk supports its interactive backup, as oned
    # checks it, nil if the TM_MAD_CONF of the driver has no INTERACTIVE_BACKUP
    def self.interactive_raw?(disk, tm_confs)
        conf = tm_confs[disk['TM_MAD'].to_s.downcase]
        return if conf.nil?

        conf[:interactive] && (conf[:formats].empty? || conf[:formats].include?('raw'))
    end

    # Drivers whose RAW disks only get full backups: the file based ones
    # (VirtualMachineDisks::backup_increment in oned) and LVM, whose OneBEX
    # exporter needs thin volumes for incremental backups. LVM thin disks are
    # checked separately.
    RAW_FULL_BACKUP_TMS = ['fs_lvm', 'fs_lvm_ssh', 'local', 'lvm', 'qcow2', 'shared', 'ssh']

    # Whether RAW disks of the driver support interactive and incremental
    # backups, according to its TM_MAD_CONF and as oned checks them
    def self.raw_increment_driver?(tm_mad, tm_confs)
        return false if RAW_FULL_BACKUP_TMS.include?(tm_mad.to_s.downcase)

        interactive_raw?({ 'TM_MAD' => tm_mad }, tm_confs) == true
    end

    # Whether RAW disks of the driver are presented like LVM thin disks:
    # incremental backups are available
    def self.raw_backup_driver?(client, tm_mad)
        raw_increment_driver?(tm_mad, interactive_tm_confs(client))
    end

    def self.raw_disk_backup_fault(client, vm, selected_disk_ids = nil)
        disks = vm.to_hash.dig('VM', 'TEMPLATE', 'DISK')
        disks = [disks] if disks.is_a?(Hash)
        return if disks.nil?

        unless selected_disk_ids.nil?
            disks = disks.select {|disk| selected_disk_ids.include?(disk['DISK_ID'].to_i) }
        end

        tm_confs = nil
        raw_disk = disks.find do |disk|
            next false unless disk['FORMAT'].to_s.casecmp('raw').zero?

            tm_confs ||= interactive_tm_confs(client)
            supported = interactive_raw?(disk, tm_confs)
            next !supported unless supported.nil?

            tm_mad = disk['TM_MAD'].to_s.upcase
            !['LVM', 'FS_LVM', 'FS_LVM_SSH', 'CEPH'].include?(tm_mad)
        end
        return if raw_disk.nil?

        name = raw_disk['IMAGE'].to_s.strip
        name = raw_disk['DISK_ID'].to_s if name.empty?
        Helper.fault_response("Backup of RAW disk #{name} is not supported")
    end

    def self.resolve_backup_disk_ids(vm, requested_disks)
        disk_entries = requested_disks.is_a?(Hash) ? requested_disks['disk'] : requested_disks
        disk_entries = [disk_entries] if disk_entries.is_a?(Hash)

        unless disk_entries.is_a?(Array) && !disk_entries.empty?
            fault = Helper.fault_response('Backup disks must contain at least one disk.')
            return nil, fault.to_json
        end

        requested_uuids = disk_entries.map do |disk|
            uuid = disk.is_a?(Hash) ? disk['id'] : nil
            DiskController.decrypt_disk_uuid(uuid)
            uuid
        end

        vm_hash = vm.to_hash
        vm_disks = vm_hash.dig('VM', 'TEMPLATE', 'DISK')
        vm_disks = [vm_disks] if vm_disks.is_a?(Hash)
        backup_volatiles = vm_hash.dig('VM', 'BACKUPS', 'BACKUP_CONFIG', 'BACKUP_VOLATILE')
        available_disks = (vm_disks || []).each_with_object({}) do |disk, result|
            disk_id = disk['DISK_ID'].to_i
            uuid = if disk['PERSISTENT'] == 'YES'
                       DiskController.generate_disk_uuid(0, 0, disk['IMAGE_ID'].to_i)
                   elsif disk.key?('IMAGE_ID')
                       DiskController.generate_disk_uuid(1, vm.id, disk_id)
                   elsif backup_volatiles == 'YES'
                       DiskController.generate_disk_uuid(2, vm.id, disk_id)
                   end
            result[uuid] = disk_id unless uuid.nil?
        end

        selected_disk_ids = requested_uuids.map do |uuid|
            unless available_disks.key?(uuid)
                detail = "Invalid backup disk #{uuid.inspect} for VM #{vm.id}."
                return nil, Helper.fault_response(detail).to_json
            end

            available_disks[uuid]
        end

        [selected_disk_ids.uniq, nil]
    end

    def self.perform_backup(client, vm_id, checkpoint_id, veeam_description = '',
                            requested_disks = nil)
        unless veeam_description.is_a?(String) && !veeam_description.strip.empty?
            return 400, Helper.fault_response('A JSON backup description is required.').to_json
        end

        begin
            metadata = JSON.parse(veeam_description)
        rescue JSON::ParserError
            return 400, Helper.fault_response('Invalid JSON backup description.').to_json
        end

        unless metadata.is_a?(Hash)
            return 400, Helper.fault_response('Backup description must contain' \
                ' a JSON object.').to_json
        end

        LOGGER.info "Starting backup operation for VM #{vm_id}, checkpoint_id:" \
            " #{checkpoint_id}, description present: #{!veeam_description.empty?}"
        # Retrieve the VM object
        vm = VmController.get_one_vms(client, :vm_id => vm_id)

        selected_disk_ids = nil
        unless requested_disks.nil?
            selected_disk_ids, disk_error = resolve_backup_disk_ids(vm, requested_disks)
            return 400, disk_error unless disk_error.nil?
        end

        if (fault = raw_disk_backup_fault(client, vm, selected_disk_ids))
            LOGGER.error "Backup rejected for VM #{vm_id}: #{fault[:fault][:detail]}"
            return 409, fault.to_json
        end

        is_incremental = !checkpoint_id.nil?

        if is_incremental
            # Keep invalid entries internally so validation uses OpenNebula's
            # real chain head rather than the last checkpoint visible to Veeam.
            rc, body = get_ovirt_backups_for_vm(client, vm_id, true)
            if rc != 200
                LOGGER.error "Error retrieving backups for VM #{vm_id}."
                return 500, Helper.fault_response("Error retrieving backups for VM #{vm_id}.")
            end

            parsed = JSON.parse(body) rescue { 'backup' => [] }
            backups = parsed['backup'] || []
            checkpoint_ids = backups.each_with_object([]) do |backup, ids|
                next unless backup.is_a?(Hash)

                checkpoint = backup['to_checkpoint_id'] || backup['id']
                ids << checkpoint.to_s unless checkpoint.nil?
            end
            latest_checkpoint = checkpoint_ids.last || Helper.int_to_uuid(0)
            invalid_checkpoint = checkpoint_invalid?(client, vm_id, checkpoint_id)
            checkpoint_available = checkpoint_id.to_s == Helper.int_to_uuid(0) ||
                                   checkpoint_ids.include?(checkpoint_id.to_s)

            if invalid_checkpoint || !checkpoint_available ||
               checkpoint_id.to_s != latest_checkpoint
                LOGGER.warn "Requested checkpoint #{checkpoint_id} is invalid for VM #{vm_id}. " \
                    "Latest checkpoint: #{latest_checkpoint}."
                fault = {
                    :fault => {
                        :reason => 'Operation Failed',
                      :detail => '[Cannot start backup. The specified checkpoint' \
                        " '#{checkpoint_id}' does not exist.]"
                    }
                }
                return 409, fault.to_json
            end
        end

        increment_available = increment_available?(client, vm, selected_disk_ids)
        LOGGER.info "Incremental backup available for VM #{vm_id}:" \
            " #{increment_available}, is_incremental: #{is_incremental}"

        if !increment_available && is_incremental
            LOGGER.error "Incremental backup not available for VM #{vm_id}. VM has RAW disks."
            fault = {
                :fault => {
                    :reason => 'Operation Failed',
                    :detail => 'Incremental backup requested but not available. ' \
                        'This VM has RAW disks that do not support incremental backups.'
                }
            }
            return 409, fault.to_json
        end

        # Handle backup mode
        if vm.has_elements?('/VM/BACKUPS/BACKUP_CONFIG')
            backup_volatiles = vm['/VM/BACKUPS/BACKUP_CONFIG/BACKUP_VOLATILE'].to_s
        end
        LOGGER.info 'Requested backup for VM ' + vm_id.to_s
        LOGGER.info "Modifying VM #{vm_id} backup configuration..."

        disk_selection = ", DISK_IDS=\"#{selected_disk_ids&.join(',')}\""
        if increment_available
            if backup_volatiles == 'YES'
                rc = vm.updateconf('BACKUP_CONFIG = ["MODE"="INCREMENT", "KEEP_LAST"="0",' \
                    ' "INTERACTIVE"="YES", "BACKUP_VOLATILE"="YES",' \
                    " \"FS_FREEZE\"=\"#{BACKUP_FREEZE}\"#{disk_selection}]", true)
            else
                rc = vm.updateconf('BACKUP_CONFIG = ["MODE"="INCREMENT", "KEEP_LAST"="0",' \
                    ' "INTERACTIVE"="YES",' \
                    " \"FS_FREEZE\"=\"#{BACKUP_FREEZE}\"#{disk_selection}]", true)
            end
        else
            if backup_volatiles == 'YES'
                rc = vm.updateconf('BACKUP_CONFIG = ["BACKUP_VOLATILE"="YES",' \
                    ' "INTERACTIVE"="YES",' \
                    " \"FS_FREEZE\"=\"#{BACKUP_FREEZE}\"#{disk_selection}]", true)
            else
                rc = vm.updateconf('BACKUP_CONFIG = ["INTERACTIVE"="YES",' \
                    " \"FS_FREEZE\"=\"#{BACKUP_FREEZE}\"#{disk_selection}]", true)
            end
        end

        if OpenNebula.is_error?(rc)
            LOGGER.error "Failed to set BACKUP_CONFIG for VM #{vm_id}: #{rc.message}"
            return 409, Helper.fault_response(rc.message).to_json
        end

        ds_id = find_backup_ds(client)
        if ds_id == '401_error'
            LOGGER.error "Authentication error when finding backup datastore for VM #{vm_id}"
            return 401, 'Unauthenticated'
        elsif ds_id.nil?
            error_message = 'Veeam backup datastore not found. ' \
                            'Please, make sure a Backup datastore is present ' \
                            'with the attribute VEEAM_DS=YES.'
            LOGGER.error error_message
            return 404, error_message
        end
        LOGGER.info "Found Veeam backup datastore: #{ds_id} for VM #{vm_id}"

        increment_source = is_incremental ? checkpoint_id : '0'
        mapping_path = get_mapping_file_path(client, ds_id)
        full_backup_id = with_backup_lock(mapping_path, vm_id) do
            vm = VmController.get_one_vms(client, :vm_id => vm_id)
            new_backup = vm.status != 'back'
            if new_backup
                LOGGER.info "Initiating backup for VM #{vm_id} with " \
                    "datastore #{ds_id}, reset=#{!is_incremental}"
                rc = vm.backup(ds_id, !is_incremental)
                if OpenNebula.is_error?(rc)
                    LOGGER.error "Failed to initiate backup for VM #{vm_id}: #{rc.message}"
                    return 400, "Failed to initiate backup: #{rc.message}"
                end
                LOGGER.info "Backup initiated successfully for VM #{vm_id}"
            else
                LOGGER.info "VM #{vm_id} already in backup state."
            end

            uuid = record_pending_backup(
                mapping_path, vm_id, increment_source, :new_backup => new_backup
            )
            save_last_backup_description(vm, veeam_description, uuid)
            uuid
        end

        LOGGER.info "Backup operation initiated successfully for VM #{vm_id}," \
            ' returning pending backup data'
        return 201, onebackup_to_ovirtbackup_pending(client, vm_id, full_backup_id,
                                                     increment_source, veeam_description)
    end

    def self.mark_checkpoint_invalid(client, vm_id, checkpoint_id)
        mapping_path = get_mapping_file_path(client)
        if mapping_path.nil? || !File.exist?(mapping_path)
            return 404, Helper.fault_response('Backup mapping not found.').to_json
        end

        marked = with_mapping_lock(mapping_path) do
            next false unless File.exist?(mapping_path)

            mapping = JSON.parse(File.read(mapping_path))
            entry = mapping[checkpoint_id]
            next false unless entry && entry['vm_id'].to_i == vm_id.to_i

            entry['invalid'] = true
            write_backup_mapping(mapping_path, mapping)
            LOGGER.info "Marked checkpoint #{checkpoint_id} invalid for VM #{vm_id}: " \
                "backup_id=#{entry['backup_id']} increment_src=#{entry['increment_src']}"
            true
        end

        return 200, { :status => 'completed' }.to_json if marked

        LOGGER.warn "Checkpoint #{checkpoint_id} was not found for VM #{vm_id}"
        return 404, Helper.fault_response('Checkpoint not found.').to_json
    end

    def self.invalid_checkpoint_ids(client, vm_id)
        mapping_path = get_mapping_file_path(client)
        return [] unless mapping_path && File.exist?(mapping_path)

        mapping = read_backup_mapping(mapping_path)
        mapping.each_with_object([]) do |(checkpoint_id, entry), invalid_ids|
            invalid = entry['invalid'] == true || entry['invalid'].to_s.downcase == 'true'
            invalid_ids << checkpoint_id if invalid && entry['vm_id'].to_i == vm_id.to_i
        end
    end

    def self.checkpoint_invalid?(client, vm_id, checkpoint_id)
        invalid_checkpoint_ids(client, vm_id).include?(checkpoint_id.to_s)
    end

    def self.save_last_backup_description(vm, veeam_description, backup_identifier)
        parsed_veeam_description = JSON.parse(veeam_description)
        date = Time.now.strftime('%Y-%m-%d %H:%M:%S')
        backup_description = "Last Backup Date: #{date}; Last Backup ID: #{backup_identifier};" \
            " Job: #{parsed_veeam_description['job_uuid']};" \
            " Session ID: #{parsed_veeam_description['session_id']}"
        rc = vm.update("VEEAM_BACKUP_JOB=\"#{backup_description}\"", true)
        return unless OpenNebula.is_error?(rc)

        LOGGER.error("Error saving Veeam Description into VM #{vm.id}: #{rc.message}")
        return
    end

    def self.get_veeam_description(vm)
        vm.info

        vm_hash = vm.to_hash
        vm_hash.dig('VM', 'USER_TEMPLATE', 'VEEAM_BACKUP_JOB').to_s
    rescue StandardError => e
        LOGGER.warn "Could not get Veeam description for VM #{vm.id}: #{e.message}"
        ''
    end

    def self.get_increment_by_id(increment_id, increments)
        increments.each do |increment|
            if increment['ID']==increment_id
                return increment
            end
        end
        return
    end

    def self.get_increment_by_parent_id(parent_id, increments)
        increments.each do |increment|
            if increment['PARENT_ID']==parent_id
                return increment
            end
        end
        return
    end

    def self.get_increment_by_source(source, increments)
        return if increments.nil?

        # First try exact match
        increments.each do |increment|
            return increment if increment['SOURCE'] == source
        end

        # Try normalized match: strip leading zeros from both sides and compare
        normalized_source = source.to_s.sub(/^0+/, '')
        normalized_source = '0' if normalized_source == ''

        increments.each do |increment|
            inc_src = increment['SOURCE'].to_s
            inc_norm = inc_src.sub(/^0+/, '')
            inc_norm = '0' if inc_norm == ''

            return increment if inc_src == normalized_source || inc_norm == normalized_source
        end

        nil
    end

    def self.get_ovirt_checkpoints(client, vm_id)
        # Delegate retrieval of backups to the high-level helper which returns
        # a JSON body with a :backup array. This centralizes backup parsing.
        rc, body = get_ovirt_backups_for_vm(client, vm_id)
        return rc, body if rc != 200

        parsed = JSON.parse(body) rescue { 'backup' => [] }
        backups = parsed['backup'] || []

        # Prepare base zero checkpoint
        checkpoints = []
        checkpoints << {
            :creation_date => Time.now.to_i,
            :state => 'created',
            :vm => {
                :href => "/ovirt-engine/api/vms/#{Helper.int_to_uuid(vm_id)}",
                :id => Helper.int_to_uuid(vm_id).to_s
            },
            :description => '{"type":"veeam","job_uuid":"XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX"' \
                ',"session_id":"XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX"}',
            :href => "/ovirt-engine/api/vms/#{Helper.int_to_uuid(vm_id)}/checkpoints/" \
                "#{Helper.int_to_uuid(0)}",
            :id => Helper.int_to_uuid(0)
        }

        backups.each do |b|
            # b is expected to be a Hash (parsed from onebackup_to_ovirtbackup)
            next unless b.is_a?(Hash)

            # Determine checkpoint id: prefer to_checkpoint_id, fallback to id
            checkpoint_id = b['to_checkpoint_id'] || b['id']
            next if checkpoint_id.nil?

            # creation_date may be seconds or milliseconds; normalize to ms
            ts = (b['creation_date'] || b['creationDate'] || 0).to_i
            creation_ms = ts > 1_000_000_000_000 ? ts : ts * 1000

            checkpoints << {
                :creation_date => creation_ms,
                :parent_id => b['from_checkpoint_id'] || Helper.int_to_uuid(0),
                :state => 'created',
                :vm => {
                    :href => "/ovirt-engine/api/vms/#{Helper.int_to_uuid(vm_id)}",
                    :id => Helper.int_to_uuid(vm_id).to_s
                },
                :description => '{"type":"veeam","job_uuid"' \
                    ':"XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX"' \
                    ',"session_id":"XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX"}',
                :href => "/ovirt-engine/api/vms/#{Helper.int_to_uuid(vm_id)}/" \
                    "checkpoints/#{checkpoint_id}",
                :id => checkpoint_id
            }
        end

        return 200, { :checkpoint => checkpoints }.to_json
    end

    def self.mark_backup_finalized(mapping_path, uuid)
        with_mapping_lock(mapping_path) do
            return false unless File.exist?(mapping_path)

            mapping = JSON.parse(File.read(mapping_path))
            entry = mapping[uuid]
            return false unless entry && !entry['failed']

            entry['finalized'] = true
            write_backup_mapping(mapping_path, mapping)
            LOGGER.info("Backup #{uuid} marked as finalized in mapping")
            true
        end
    end

    # Compute disk UUIDs for a VM (used to annotate backups with disk list)
    def self.compute_disk_uuids_for_vm(client, vm_id)
        begin
            vm = VmController.get_one_vms(client, :vm_id => vm_id)

            vm_hash = vm.to_hash
            disks = vm_hash.dig('VM', 'TEMPLATE', 'DISK')
            backup_volatiles = vm_hash.dig('VM', 'BACKUPS', 'BACKUP_CONFIG', 'BACKUP_VOLATILE')

            return [] if disks.nil?

            disks = [disks] if disks.is_a?(Hash)

            uuids = []
            disks.each do |disk|
                if disk['PERSISTENT'] == 'YES'
                    uuid = DiskController.generate_disk_uuid(0, 0, disk['IMAGE_ID'].to_i)
                    uuids << uuid
                elsif disk.key?('IMAGE_ID') && disk['PERSISTENT'] != 'YES'
                    uuid = DiskController.generate_disk_uuid(1, vm_id, disk['DISK_ID'].to_i)
                    uuids << uuid
                elsif backup_volatiles && backup_volatiles == 'YES' && !disk.key?('IMAGE_ID')
                    uuid = DiskController.generate_disk_uuid(2, vm_id, disk['DISK_ID'].to_i)
                    uuids << uuid
                end
            end

            uuids
        rescue DiskController::DiskUUIDEncodingError
            raise
        rescue StandardError => e
            LOGGER.error("Error computing disk UUIDs for VM #{vm_id}: #{e.message}")
            return []
        end
    end

    # Retrieve the latest backup ID from VM metadata with retries
    # Returns the latest backup ID string or nil if not found within timeout
    def self.get_latest_backup_id_from_vm(vm, max_retries = BACKUP_ID_MAX_RETRIES)
        meta_retries = 0
        loop do
            vm.info
            vm_hash = vm.to_hash

            # Safe navigation to check if ID exists
            if vm_hash['VM']['BACKUPS'] &&
            vm_hash['VM']['BACKUPS']['BACKUP_IDS'] &&
            vm_hash['VM']['BACKUPS']['BACKUP_IDS']['ID']

                backup_ids = vm_hash['VM']['BACKUPS']['BACKUP_IDS']['ID']
                latest_id = backup_ids.is_a?(Array) ? backup_ids.last : backup_ids
                return latest_id
            end

            if meta_retries >= max_retries
                LOGGER.error 'Timeout: Backup ID not found in metadata.'
                return
            end

            LOGGER.info 'Waiting for backup ID update...'
            sleep 2
            meta_retries += 1
        end
    end

    # Extract the increment source from a backup image
    # Returns the increment source string
    def self.extract_increment_source(backup)
        backup_hash = backup.to_hash
        inc = backup_hash.dig('IMAGE', 'BACKUP_INCREMENTS', 'INCREMENT')

        if inc.nil?
            backup_hash['IMAGE']['SOURCE']
        else
            inc = [inc] if inc.is_a?(Hash)
            last_inc = inc.is_a?(Array) ? inc.last : inc
            last_inc.is_a?(Hash) ? last_inc['SOURCE'] : last_inc.to_s
        end
    end

    def self.update_vm_backup(client, vm, encrypted_backup_id, vm_uuid_id)
        LOGGER.info("Checking for backup ID update for VM #{vm_uuid_id}")

        rc = vm.info
        if OpenNebula.is_error?(rc)
            LOGGER.error "Error refreshing VM #{vm_uuid_id}: #{rc.message}"
            return
        end

        latest_id = get_latest_backup_id_from_vm(vm)
        if latest_id.nil?
            LOGGER.error 'Failed to retrieve backup ID from VM metadata'
            return
        end

        backup = get_backup(client, latest_id.to_s)
        if backup.nil? || backup == 401
            LOGGER.error "Failed to retrieve backup #{latest_id}"
            return
        end

        increment_src = extract_increment_source(backup)

        # Update the mapping with the actual backup_id and increment_src
        update_backup_mapping(client, encrypted_backup_id, latest_id, increment_src)
    end

    def self.onebex_backup_to_ovirtbackup(vm_id, backup_id,
                                          checkpoint = '0',
                                          veeam_description = '',
                                          phase = 'starting')
        creation_date = Time.now.to_i
        vm_uuid = Helper.int_to_uuid(vm_id)

        backup_data = {
            :creation_date => creation_date,
            :modification_date => creation_date,
            :phase => phase,
            :to_checkpoint_id => backup_id.to_s,
            :snapshot => {
                :id => '7c6fc411-a58b-4892-bcb1-dfdf8db257fb'
            },
            :vm => {
                :href => "/ovirt-engine/api/vms/#{vm_uuid}",
                :id => vm_uuid.to_s
            },
            :actions => {
                :link => [
                    {
                        :href => "/ovirt-engine/api/vms/#{vm_uuid}/backups" \
                            "/#{backup_id}/finalize",
                        :rel => 'finalize'
                    }
                ]
            },
            :description => veeam_description.to_s,
            :link => [
                {
                    :href => "/ovirt-engine/api/vms/#{vm_uuid}/backups" \
                        "/#{backup_id}/disks",
                    :rel => 'disks'
                }
            ],
            :href => "/ovirt-engine/api/vms/#{vm_uuid}/backups/#{backup_id}",
            :id => backup_id.to_s
        }

        if checkpoint != '0' && checkpoint != backup_id.to_s
            backup_data[:from_checkpoint_id] = checkpoint
        end

        backup_data.to_json
    end

end
