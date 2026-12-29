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
require 'pathname'
require 'rexml/document'
require 'json'

require_relative 'kvm'
require_relative 'backup_command'
require_relative 'backup_image'
require_relative 'onebex'

# ------------------------------------------------------------------------------
# This class represents a KVM domain, includes information about the associated
# OpenNebula VM
# ------------------------------------------------------------------------------
class KVMDomain

    include TransferManager::KVM
    include Command

    # Seconds for a freeze, for all tries to thaw a guest, and between two tries
    FREEZE_TIME = 60
    THAW_TIME   = 120
    THAW_PAUSE  = 5

    # Errors of a freeze that never began
    NOT_FROZEN = /agent is not (connected|configured)|domain is not running/

    attr_reader :parent_id, :backup_id, :checkpoint, :tmp_dir, :bck_dir,
                :inc_mode, :interactive

    #---------------------------------------------------------------------------
    # @param vm[REXML::Document] OpenNebula XML VM information
    # @param opts[Hash] Vm attributes:
    #   - :vm_dir VM folder (/var/lib/one/datastores/<DS_ID>/<VM_ID>)
    #---------------------------------------------------------------------------
    def initialize(vm_xml, vm_dir, opts = {})
        @vm  = REXML::Document.new(vm_xml).root

        @vid = @vm.elements['ID'].text
        @dom = @vm.elements['DEPLOY_ID'].text

        @ds_id = File.basename(File.dirname(vm_dir))

        @backup_id = 0
        @parent_id = -1

        case @vm.elements['BACKUPS/BACKUP_CONFIG/MODE']&.text
        when 'FULL'
            @backup_id = 0
            @parent_id = -1

            @inc_mode  = :none
        when 'INCREMENT'
            li = @vm.elements['BACKUPS/BACKUP_CONFIG/LAST_INCREMENT_ID'].text.to_i
            im = @vm.elements['BACKUPS/BACKUP_CONFIG/INCREMENT_MODE']

            if im && 'snapshot'.casecmp(im.text) == 0
                @inc_mode = :snapshot
            else
                @inc_mode = :cbt
            end

            @backup_id = li + 1
            @parent_id = li
        end

        interactive = @vm.elements['BACKUPS/BACKUP_CONFIG/INTERACTIVE']
        interactive = interactive.text.casecmp('YES').zero? if interactive

        @interactive = interactive || false

        @vm_dir  = Pathname.new(vm_dir)
        @tmp_dir = @vm_dir.join('tmp')
        @bck_dir = opts[:backup_dir]

        @socket  = @vm_dir.join('backup.socket')

        # State variables for domain operations
        @thaw = nil
    end

    # Resolve the backup policy with the common KVM helper.
    def fsfreeze
        mode = @vm.elements['BACKUPS/BACKUP_CONFIG/FS_FREEZE']&.text
        freeze, @thaw = super(@dom, mode, false) do |command|
            cmd(command, '')
        end

        freeze = "timeout #{FREEZE_TIME} #{freeze}" if agent_thaw?

        cmd(freeze, '') unless freeze.empty?
    rescue StandardError => e
        # The guest can still complete a freeze that failed or timed out
        @thaw = nil if e.message.match?(NOT_FROZEN)
        fsthaw

        raise
    end

    def fsthaw
        return if @thaw.to_s.empty?

        if agent_thaw?
            # A cancelled backup exits, but not before the guest is thawed
            Thread.handle_interrupt(SystemExit => :never) { thaw_agent }
        else
            cmd(@thaw, '')
        end
    ensure
        @thaw = nil
    end

    def agent_thaw?
        @thaw.to_s.start_with?("#{virsh} domfsthaw ")
    end

    # Thaw the guest. Try again for THAW_TIME seconds, a frozen guest hangs
    def thaw_agent
        limit = Process.clock_gettime(Process::CLOCK_MONOTONIC) + THAW_TIME
        consistency_error = nil

        begin
            cmd("timeout 30 #{@thaw}", '')
        rescue StandardError => e
            # Windows wrote again before the snapshot was done
            consistency_error ||= e if e.message.include?('hold writes')

            unless thawed?
                if Process.clock_gettime(Process::CLOCK_MONOTONIC) < limit
                    sleep THAW_PAUSE
                    retry
                end

                raise StandardError, "Guest #{@dom} may still be frozen, thaw it with: " \
                                     "#{@thaw}\n#{e.message}"
            end
        end

        raise consistency_error if consistency_error
    end

    # The thaw can work and still report an error
    def thawed?
        out = cmd("timeout 10 #{virsh} qemu-agent-command #{Shellwords.escape(@dom)}",
                  "'{\"execute\":\"guest-fsfreeze-status\"}' --timeout 5")

        JSON.parse(out)['return'] == 'thawed'
    rescue StandardError
        false
    end

    # Check if the TM driver is in shared storage
    #   @param disk [REXML::Element] of the disk
    #
    #   @return [Boolean] true if local storage is used
    def disk_local?(disk)
        ['SSH', 'LOCAL'].include? disk.elements['TM_MAD'].text.upcase
    end

    # Return command to recover the TPM state from a backup
    #
    # VM is assumed to be powered off, so there's no need to `vtpm_setup recover` yet (will be done
    # by VMM on startup).
    #
    #   @return [String] the shell command
    def restore_tpm_sh(tpm_backup_tar)
        <<~EOS
            rm -rf #{@vm_dir.join('tpm')}
            tar zxvf #{tpm_backup_tar} -C #{@vm_dir}
            rm #{tpm_backup_tar}
        EOS
    end

    # Return command to save TPM state
    #   @return [String] the shell command
    def save_tpm_sh
        return unless @vm.elements['TEMPLATE/TPM/MODEL']

        <<~EOS
            (sudo -l | grep -q vtpm_setup) && sudo /usr/libexec/one/vtpm_setup backup "#{@dom}" "#{@vm_dir}"
            tar zcvf #{@bck_dir}/disk.tpm.0 -C #{@vm_dir} tpm
        EOS
    end

    #---------------------------------------------------------------------------
    # List the checkpoints defined in the domain
    #    @return[Array]  an array of checkpint ids
    #---------------------------------------------------------------------------
    def checkpoints
        out = cmd("#{virsh} checkpoint-list", @dom, :name => '')
        out.strip!

        check_ids = []

        out.each_line do |l|
            m = l.match(/(one-[0-9]+)-([0-9]+)/)
            next unless m

            check_ids << m[2].to_i
        end

        check_ids
    end

    #---------------------------------------------------------------------------
    # Re-define the checkpoints. This method will fail if not present in storage
    #
    #   @param[Array]  Array of checkpoint ids to re-define
    #   @param[String] List of disks to include in the checkpoint
    #---------------------------------------------------------------------------
    def redefine_checkpoints(check_ids, disks_s)
        disks = disks_s.split ':'
        tgts  = []

        return if check_ids.empty? || disks.empty?

        # Create XML definition for the VM disks
        @vm.elements.each 'TEMPLATE/DISK' do |d|
            did = d.elements['DISK_ID'].text

            next unless disks.include? did

            tgts << d.elements['TARGET'].text
        end

        return if tgts.empty?

        disks = '<disks>'
        tgts.each {|tgt| disks << "<disk name='#{tgt}'/>" }
        disks << '</disks>'

        #-----------------------------------------------------------------------
        # Try to re-define checkpoints, will fail if not present in storage.
        # Can be queried using qemu-monitor
        #
        # out  = cmd("#{virsh} qemu-monitor-command", @dom,
        #           :cmd => '{"execute": "query-block","arguments": {}}')
        # outh = JSON.parse(out)
        #
        # outh['return'][0]['inserted']['dirty-bitmaps']
        #   => [{"name"=>"one-0-2", "recording"=>true, "persistent"=>true,
        #        "busy"=>false, "granularity"=>65536, "count"=>327680}]
        #-----------------------------------------------------------------------
        check_ids.each do |cid|
            checkpoint_xml = <<~EOS
                <domaincheckpoint>
                    <name>one-#{@vid}-#{cid}</name>
                    <creationTime>#{Time.now.to_i}</creationTime>
                    #{disks}
                </domaincheckpoint>
            EOS

            cpath = "#{@tmp_dir}/checkpoint.xml"

            File.open(cpath, 'w') {|f| f.write(checkpoint_xml) }

            cmd("#{virsh} checkpoint-create", @dom, :xmlfile => cpath,
                :redefine => '')
        end
    end

    #---------------------------------------------------------------------------
    # Re-define the parent_id checkpoint if not included in the checkpoint-list.
    # If the checkpoint is not present in storage the methods will fail.
    #
    #   @param[String] List of disks to include in the checkpoint
    #   @param[Integer] id of the checkpoint to define
    #---------------------------------------------------------------------------
    def define_parent(disks_s)
        return if @parent_id == -1

        check_ids = checkpoints

        # Remove current checkpoint (e.g. a previous failed backup operation)
        if check_ids.include? @backup_id
            cpname = "one-#{@vid}-#{@backup_id}"

            begin
                cmd("#{virsh} checkpoint-delete", @dom, :checkpointname => cpname)
            rescue StandardError
                cmd("#{virsh} checkpoint-delete", @dom, :checkpointname => cpname,
                    :metadata => '')
            end
        end

        return if check_ids.include? @parent_id

        redefine_checkpoints([@parent_id], disks_s)
    end

    #---------------------------------------------------------------------------
    # Cleans defined checkpoints up to the last two. This way we can retry
    # the backup operation in case it fails
    #---------------------------------------------------------------------------
    def clean_checkpoints(disks_s, all = false)
        return if @inc_mode != :cbt

        # Get a list of dirty checkpoints
        check_ids = checkpoints

        # Use first disk to get a list of defined bitmaps
        to_define = []

        disk_id = disks_s.split(':').first

        idisk = QemuImg.new("#{@vm_dir}/disk.#{disk_id}")

        idisk.bitmaps.each do |b|
            m = b['name'].match(/(one-[0-9]+)-([0-9]+)/)
            next unless m

            cid = m[2].to_i

            next if check_ids.include? cid

            to_define << cid
            check_ids << cid
        end unless idisk.bitmaps.nil?

        # Redefine checkpoints in libvirt and remove
        redefine_checkpoints(to_define, disks_s)

        check_ids.each do |cid|
            next if !all && cid >= @parent_id

            cmd("#{virsh} checkpoint-delete", "#{@dom} one-#{@vid}-#{cid}")
        end
    end

    #---------------------------------------------------------------------------
    #  Make a live backup for the VM.
    #   @param [Array] ID of disks that will take part on the backup
    #   @param [Boolean] if true do not generate checkpoint
    #---------------------------------------------------------------------------
    def backup_nbd_live(disks_s)
        init  = Time.now
        disks = disks_s.split ':'

        fsfreeze

        start_backup(disks, @backup_id, @parent_id, @inc_mode == :cbt)

        fsthaw

        @vm.elements.each 'TEMPLATE/DISK' do |d|
            did = d.elements['DISK_ID'].text
            tgt = d.elements['TARGET'].text

            next unless disks.include? did

            ipath = "#{@bck_dir}/disk.#{did}.#{@backup_id}"
            idisk = QemuImg.new(ipath)

            if @parent_id == -1
                map = ''
            else
                map = "qemu:dirty-bitmap:backup-#{tgt}"
            end

            idisk.pull_changes(mkuri(tgt), map)
        end

        log("[BCK]: Incremental backup done in #{Time.now - init}s")
    ensure
        fsthaw
        stop_backup
    end

    def backup_nbd_live_interactive(disks_s)
        init    = Time.now
        disks   = disks_s.split ':'
        exports = {}

        fsfreeze

        start_backup(disks, @backup_id, @parent_id, @inc_mode == :cbt)

        fsthaw

        @vm.elements.each 'TEMPLATE/DISK' do |d|
            did = d.elements['DISK_ID'].text
            tgt = d.elements['TARGET'].text

            next unless disks.include? did

            if @parent_id == -1
                map = ''
            else
                map = "qemu:dirty-bitmap:backup-#{tgt}"
            end

            exports[did] = {
                :source   => mkuri(tgt),
                :target   => "#{@bck_dir}/disk.#{did}.#{@backup_id}",
                :exporter => 'nbd',
                :format   => 'qcow2',
                :map      => map,
                :size     => d.elements['SIZE'].text.to_i
            }
        end

        log("[BCK]: Incremental backup ready for export in #{Time.now - init}s")

        onebex(exports)

        log("[BCK]: Incremental backup done in #{Time.now - init}s")
    ensure
        fsthaw
        stop_backup
    end

    def backup_snapshot_live(disks_s)
        init   = Time.now
        disks  = disks_s.split ':'
        dspec  = []
        qdisks = []

        @vm.elements.each 'TEMPLATE/DISK' do |d|
            did = d.elements['DISK_ID'].text
            tgt = d.elements['TARGET'].text
            per = d.elements['SAVE'].nil? ? false : d.elements['SAVE'].text.casecmp('YES') == 0
            ssh = disk_local? d

            next unless disks.include? did

            disk = QemuImg.new("#{@vm_dir}/disk.#{did}",
                               :vm_dir     => @vm_dir,
                               :disk_id    => did,
                               :persistent => per,
                               :shared     => !ssh)

            qdisks << { :did => did, :tgt => tgt, :disk => disk }

            next_path = "#{disk.snap}/#{@backup_id.to_i + 1}"
            next_disk = QemuImg.new(next_path)

            next_disk.create(:f => 'qcow2', :o => 'backing_fmt=qcow2',
                             :b => "#{disk.snap}/#{disk.name}")

            dspec << "#{tgt},file=#{next_path}"
        end

        opts = {
            :disk_only      => '',
            :atomic         => '',
            :reuse_external => '',
            :no_metadata    => '',
            :diskspec       => dspec
        }

        fsfreeze

        cmd("#{virsh} snapshot-create-as", @dom, opts)

        fsthaw

        qdisks.each do |qdisk|
            did  = qdisk[:did]
            tgt  = qdisk[:tgt]
            disk = qdisk[:disk]

            back_path = "#{@bck_dir}/disk.#{did}.#{@backup_id}"

            FileUtils.cp(disk.path, back_path)

            back_img = QemuImg.new back_path
            back_img.rebase(:U => '', :u => '', :F => 'qcow2', :q => '', :b => '""')

            cmd("#{virsh} blockcommit", "#{@dom} #{tgt}",
                :wait => '',
                :top  => "#{disk.snap}/#{disk.name}",
                :base => "#{disk.snap}/0")

            FileUtils.rm(disk.path, :force => true)

            symlink("#{disk.slink}/#{@backup_id.to_i + 1}", "#{@vm_dir}/disk.#{did}")
        end

        log("[BCK]: Incremental backup done in #{Time.now - init}s")
    ensure
        fsthaw
    end

    def backup_full_live(disks_s)
        init  = Time.now
        disks = disks_s.split ':'
        dspec = []
        qdisk = {}

        disk_xml = '<disks>'

        @vm.elements.each 'TEMPLATE/DISK' do |d|
            did = d.elements['DISK_ID'].text
            tgt = d.elements['TARGET'].text
            per = d.elements['SAVE'].nil? ? false : d.elements['SAVE'].text.casecmp('YES') == 0
            ssh = disk_local? d

            unless disks.include? did
                dspec << "#{tgt},snapshot=no"
                next
            end

            disk_path = "#{@vm_dir}/disk.#{did}"
            disk_opts = {
                :vm_dir     => @vm_dir,
                :disk_id    => did,
                :persistent => per,
                :shared     => !ssh
            }

            qdisk[did] = QemuImg.new(disk_path, disk_opts)

            if @inc_mode == :snapshot
                base = "#{qdisk[did].snap}/0"

                if snap_folder(did, true)
                    qdisk[did].read_paths(disk_path, disk_opts)
                elsif qdisk[did].name != '0'
                    cmd("#{virsh} blockcommit", "#{@dom} #{tgt}",
                        :active => '',
                        :pivot  => '',
                        :wait   => '',
                        :top  => qdisk[did].path,
                        :base => base)

                    FileUtils.rm(qdisk[did].path, :force => true)

                    symlink(base, "#{@vm_dir}/disk.#{did}")

                    qdisk[did].read_paths(disk_path, disk_opts)
                end

                overlay = "#{qdisk[did].snap}/1"
                odisk   = QemuImg.new(overlay)

                odisk.create(:f => 'qcow2', :o => 'backing_fmt=qcow2', :b => base)
            else
                overlay = "#{@tmp_dir}/overlay_#{did}.qcow2"

                File.open(overlay, 'w') {}
            end

            dspec << "#{tgt},file=#{overlay}"

            disk_xml << "<disk name='#{tgt}'/>"
        end

        disk_xml << '</disks>'

        opts = {
            :name   => "one-#{@vid}-backup",
            :disk_only => '',
            :atomic    => '',
            :diskspec  => dspec
        }

        opts.merge!({ :no_metadata =>'', :reuse_external => '' }) if @inc_mode == :snapshot

        checkpoint_xml = <<~EOS
            <domaincheckpoint>
               <name>one-#{@vid}-0</name>
               #{disk_xml}
             </domaincheckpoint>
        EOS

        cpath = "#{@tmp_dir}/checkpoint.xml"

        File.open(cpath, 'w') {|f| f.write(checkpoint_xml) }

        # Remove conflicting bitmaps
        qdisk.each_value do |disk|
            next unless disk.bitmaps

            disk.bitmaps.each do |b|
                disk.bitmap(b['name'], :remove => '')
            end
        end if @inc_mode == :cbt

        fsfreeze

        cmd("#{virsh} snapshot-create-as", @dom, opts)

        if @inc_mode == :cbt
            cmd("#{virsh} checkpoint-create", @dom, :xmlfile => cpath)
        end

        fsthaw

        qdisk.each do |did, disk|
            disk.convert("#{@bck_dir}/disk.#{did}.0", :m => '4', :O => 'qcow2', :U => '')

            next unless @inc_mode == :snapshot

            symlink("#{disk.slink}/1", "#{@vm_dir}/disk.#{did}")
        end

        log("[BCK]: Full backup done in #{Time.now - init}s")
    ensure
        fsthaw
    end

    def backup_full_live_interactive(disks_s)
        init  = Time.now
        disks = disks_s.split ':'
        dspec = []
        qdisk = {}
        disk_info = {}
        sources = []
        exports = {}

        disk_xml = '<disks>'

        @vm.elements.each 'TEMPLATE/DISK' do |d|
            did = d.elements['DISK_ID'].text
            tgt = d.elements['TARGET'].text
            per = d.elements['SAVE'].nil? ? false : d.elements['SAVE'].text.casecmp('YES') == 0
            ssh = disk_local? d

            unless disks.include? did
                dspec << "#{tgt},snapshot=no"
                next
            end

            disk_path = "#{@vm_dir}/disk.#{did}"
            disk_opts = {
                :vm_dir     => @vm_dir,
                :disk_id    => did,
                :persistent => per,
                :shared     => !ssh
            }

            qdisk[did] = QemuImg.new(disk_path, disk_opts)

            disk_info[did] = {
                :size => d.elements['SIZE'].text.to_i
            }

            overlay = "#{@tmp_dir}/overlay_#{did}.qcow2"

            File.open(overlay, 'w') {}

            dspec << "#{tgt},file=#{overlay}"

            disk_xml << "<disk name='#{tgt}'/>"
        end

        disk_xml << '</disks>'

        opts = {
            :name   => "one-#{@vid}-backup",
            :disk_only => '',
            :atomic    => '',
            :diskspec  => dspec
        }

        checkpoint_xml = <<~EOS
            <domaincheckpoint>
               <name>one-#{@vid}-0</name>
               #{disk_xml}
             </domaincheckpoint>
        EOS

        cpath = "#{@tmp_dir}/checkpoint.xml"

        File.open(cpath, 'w') {|f| f.write(checkpoint_xml) }

        # Remove conflicting bitmaps
        qdisk.each_value do |disk|
            next unless disk.bitmaps

            disk.bitmaps.each do |b|
                disk.bitmap(b['name'], :remove => '')
            end
        end if @inc_mode == :cbt

        fsfreeze

        cmd("#{virsh} snapshot-create-as", @dom, opts)

        if @inc_mode == :cbt
            cmd("#{virsh} checkpoint-create", @dom, :xmlfile => cpath)
        end

        fsthaw

        qdisk.each do |did, disk|
            Nbd.start_nbd(disk.path)
            sources << disk.path

            exports[did] = {
                :source   => Nbd.uri(disk.path),
                :target   => "#{@bck_dir}/disk.#{did}.0",
                :exporter => 'nbd',
                :format   => 'qcow2',
                :size     => disk_info[did][:size]
            }
        end

        log("[BCK]: Full live backup ready for export in #{Time.now - init}s")

        onebex(exports)

        log("[BCK]: Full backup done in #{Time.now - init}s")
    ensure
        fsthaw

        sources.each {|source| Nbd.stop_nbd(source) } if sources
    end

    def stop_backup_full_live(disks_s)
        disks = disks_s.split ':'

        @vm.elements.each 'TEMPLATE/DISK' do |d|
            did = d.elements['DISK_ID'].text
            tgt = d.elements['TARGET'].text

            next unless disks.include? did

            opts = {
                :base   => "#{@vm_dir}/disk.#{did}",
                :active => '',
                :pivot  => '',
                :keep_relative => ''
            }

            cmd("#{virsh} blockcommit", "#{@dom} #{tgt}", opts)
        end

        cmd("#{virsh} snapshot-delete", @dom.to_s,
            :snapshotname => "one-#{@vid}-backup",
            :metadata     => '')
    end

    #---------------------------------------------------------------------------
    #  Make a backup for the VM. (see make_backup_live)
    #
    #  First Backup                            Nth Backup
    #  @parent_id = -1                         @parent_id = n
    #  @backup_id = 0                          @backup_id = n+1
    #  snapshot = 1                            snapshot   = n+2
    #
    #  ├── backup                              ├── backup
    #  │   ├── disk.0.0                        │   ├── disk.0.n+1
    #  │   └── vm.xml                          │   └── vm.xml
    #  ├── disk.0 -> disk.0.snap/1             ├── disk.0 -> disk.0.snap/n+2
    #  └── disk.0.snap                         └── disk.0.snap
    #      ├── 0 (backingfile --> image)           ├── 0 (backingfile --> image)
    #      ├── 1 (backingfile --> 0)               ├── n+1 (commit to 0)
    #      └── disk.0.snap -> .                    ├── n+2 (backingfile --> 0)
    #                                              └── disk.0.snap -> .
    #---------------------------------------------------------------------------
    def backup_snapshot(disks_s)
        init  = Time.now
        disks = disks_s.split ':'

        @vm.elements.each 'TEMPLATE/DISK' do |d|
            did = d.elements['DISK_ID'].text
            per = d.elements['SAVE'].nil? ? false : d.elements['SAVE'].text.casecmp('YES') == 0
            ssh = disk_local? d

            next unless disks.include? did

            disk_path = "#{@vm_dir}/disk.#{did}"
            disk_opts = {
                :vm_dir     => @vm_dir,
                :disk_id    => did,
                :persistent => per,
                :shared     => !ssh
            }

            disk = QemuImg.new(disk_path, disk_opts)

            FileUtils.cp(disk.path, "#{@bck_dir}/disk.#{did}.#{@backup_id}")

            back_disk = QemuImg.new("#{@bck_dir}/disk.#{did}.#{@backup_id}")
            back_disk.rebase(:U => '', :u => '', :F => 'qcow2', :q => '', :b => '""')

            bfile = disk['full-backing-filename']
            disk.commit(:q => '')

            next_disk = QemuImg.new("#{disk.snap}/#{@backup_id.to_i + 1}")
            next_disk.create(:f => 'qcow2', :o => 'backing_fmt=qcow2', :b => bfile)

            FileUtils.rm(disk.path, :force => true)

            symlink("#{disk.slink}/#{@backup_id.to_i + 1}", disk_path)
        end

        log("[BCK]: Snapshot incremental backup done in #{Time.now - init}s")
    end

    def backup_nbd(disks_s)
        init  = Time.now
        disks = disks_s.split ':'

        if @parent_id == -1
            nbd_map = ''
            map     = ''
        else
            nbd_map = "one-#{@vid}-#{@parent_id}"
            map     = "qemu:dirty-bitmap:#{nbd_map}"
        end

        dids = []

        @vm.elements.each 'TEMPLATE/DISK' do |d|
            did = d.elements['DISK_ID'].text

            dids << did if disks.include? did
        end

        dids.each do |d|
            idisk = QemuImg.new("#{@bck_dir}/disk.#{d}.#{@backup_id}")

            Nbd.start_nbd("#{@vm_dir}/disk.#{d}", nbd_map)

            idisk.pull_changes(Nbd.uri, map)
        ensure
            Nbd.stop_nbd
        end

        # rubocop:disable-next Style/CombinableLoops
        dids.each do |d|
            idisk = QemuImg.new("#{@vm_dir}/disk.#{d}")

            idisk.bitmaps.each do |b|
                next if b['name'] == "one-#{@vid}-#{@parent_id}"

                idisk.bitmap(b['name'], :remove => '')
            end

            idisk.bitmap("one-#{@vid}-#{@backup_id}", :add => '')
        end

        log("[BCK]: CBT incremental backup done in #{Time.now - init}s")
    end

    def backup_nbd_interactive(disks_s)
        init    = Time.now
        disks   = disks_s.split ':'
        dids    = []
        sources = []
        disk_info = {}
        exports = {}

        if @parent_id == -1
            nbd_map = ''
            map     = ''
        else
            nbd_map = "one-#{@vid}-#{@parent_id}"
            map     = "qemu:dirty-bitmap:#{nbd_map}"
        end

        @vm.elements.each 'TEMPLATE/DISK' do |d|
            did = d.elements['DISK_ID'].text

            disk_info[did] = {
                :size => d.elements['SIZE'].text.to_i
            }

            dids << did if disks.include? did
        end

        dids.each do |d|
            source = "#{@vm_dir}/disk.#{d}"

            Nbd.start_nbd(source, nbd_map)

            sources << source

            exports[d] = {
                :source   => Nbd.uri(source),
                :target   => "#{@bck_dir}/disk.#{d}.#{@backup_id}",
                :exporter => 'nbd',
                :format   => 'qcow2',
                :map      => map,
                :size     => disk_info[d][:size]
            }
        end

        log("[BCK]: CBT incremental ready for export in #{Time.now - init}s")

        onebex(exports)

        sources.each {|source| Nbd.stop_nbd(source) }
        sources.clear

        # rubocop:disable-next Style/CombinableLoops
        dids.each do |d|
            idisk = QemuImg.new("#{@vm_dir}/disk.#{d}")

            idisk.bitmaps.each do |b|
                next if b['name'] == "one-#{@vid}-#{@parent_id}"

                idisk.bitmap(b['name'], :remove => '')
            end

            idisk.bitmap("one-#{@vid}-#{@backup_id}", :add => '')
        end

        log("[BCK]: CBT incremental backup done in #{Time.now - init}s")
    ensure
        sources.each {|source| Nbd.stop_nbd(source) } if sources
    end

    def backup_full(disks_s)
        init  = Time.now
        disks = disks_s.split ':'

        @vm.elements.each 'TEMPLATE/DISK' do |d|
            did = d.elements['DISK_ID'].text
            per = d.elements['SAVE'].nil? ? false : d.elements['SAVE'].text.casecmp('YES') == 0
            ssh = disk_local? d

            next unless disks.include? did

            disk_path = "#{@vm_dir}/disk.#{did}"
            disk_opts = {
                :vm_dir     => @vm_dir,
                :disk_id    => did,
                :persistent => per,
                :shared     => !ssh
            }

            sdisk = QemuImg.new(disk_path, disk_opts)

            sdisk.convert("#{@bck_dir}/disk.#{did}.0", :m => '4', :O => 'qcow2', :U => '')

            case @inc_mode
            when :cbt
                bms = sdisk.bitmaps
                bms.each {|bm| sdisk.bitmap(bm['name'], :remove => '') } unless bms.nil?

                sdisk.bitmap("one-#{@vid}-0", :add => '')
            when :snapshot
                if snap_folder(did, false)
                    sdisk.read_paths("#{@vm_dir}/disk.#{did}", disk_opts)

                    base = sdisk.path
                elsif sdisk.name != '0'
                    base = sdisk['full-backing-filename']

                    sdisk.commit(:q => '')

                    FileUtils.rm(sdisk.path, :force => true)
                else
                    base = sdisk.path
                end

                ndisk = QemuImg.new("#{sdisk.snap}/1")

                ndisk.create(:f => 'qcow2', :o => 'backing_fmt=qcow2', :b => base)

                symlink("#{sdisk.slink}/1", "#{@vm_dir}/disk.#{did}")
            end
        end

        log("[BCK]: Full backup done in #{Time.now - init}s")
    end

    def backup_full_interactive(disks_s)
        init    = Time.now
        disks   = disks_s.split ':'
        exports = {}
        sources = []

        @vm.elements.each 'TEMPLATE/DISK' do |d|
            did = d.elements['DISK_ID'].text
            per = d.elements['SAVE'].nil? ? false : d.elements['SAVE'].text.casecmp('YES') == 0
            ssh = disk_local? d

            next unless disks.include? did

            disk_path = "#{@vm_dir}/disk.#{did}"
            disk_opts = {
                :vm_dir     => @vm_dir,
                :disk_id    => did,
                :persistent => per,
                :shared     => !ssh
            }

            sdisk = QemuImg.new(disk_path, disk_opts)

            if @inc_mode == :cbt
                bms = sdisk.bitmaps
                bms.each {|bm| sdisk.bitmap(bm['name'], :remove => '') } unless bms.nil?

                sdisk.bitmap("one-#{@vid}-0", :add => '')
            end

            Nbd.start_nbd(sdisk.path)
            sources << sdisk.path

            exports[did] = {
                :source => Nbd.uri(sdisk.path),
                :target => "#{@bck_dir}/disk.#{did}.0",
                :exporter => 'nbd',
                :format => 'qcow2',
                :size => d.elements['SIZE'].text.to_i
            }
        end

        log("[BCK]: Full backup ready for export in #{Time.now - init}s")

        onebex(exports)

        log("[BCK]: Full backup done in #{Time.now - init}s")
    ensure
        sources.each {|source| Nbd.stop_nbd(source) } if sources
    end

    private

    # Generate nbd URI to query block bitmaps for a device
    def mkuri(target)
        "nbd+unix:///#{target}?socket=#{@socket}"
    end

    # Symlink files (make it succeed by removing the new_path first)
    def symlink(exist_path, new_path)
        FileUtils.rm(new_path, :force => true)

        File.symlink(exist_path, new_path)
    end

    # Create the snap folder structure in the first backup (SSH driver)
    def snap_folder(disk_id, live)
        snap_dir  = "#{@vm_dir}/disk.#{disk_id}.snap"
        disk_path = "#{@vm_dir}/disk.#{disk_id}"

        return false if File.ftype(disk_path) == 'link'

        FileUtils.mkdir(snap_dir)

        if live
            opts = {
                :path   => disk_path,
                :dest   => "#{snap_dir}/0",
                :pivot  => '',
                :format => 'qcow2'
            }

            FileUtils.touch "#{snap_dir}/0"

            cmd("#{virsh} blockcopy", @dom.to_s, opts)
        else
            FileUtils.mv(disk_path, "#{snap_dir}/0")
        end

        symlink("disk.#{disk_id}.snap/0", disk_path)

        return true
    end

    #---------------------------------------------------------------------------
    # Start a Backup operation on the domain (See make_backup_live)
    #---------------------------------------------------------------------------
    def start_backup(disks, bck_id, pid, checkpoint)
        parent = "one-#{@vid}-#{pid}"
        bname  = "one-#{@vid}-#{bck_id}"

        parent_xml = "<incremental>#{parent}</incremental>" if pid != -1

        backup_xml = <<~EOS
            <domainbackup mode='pull'>
              #{parent_xml}
              <server transport='unix' socket='#{@socket}'/>
              <disks>
        EOS

        checkpoint_xml = <<~EOS
            <domaincheckpoint>
              <name>#{bname}</name>
              <disks>
        EOS

        @vm.elements.each 'TEMPLATE/DISK' do |d|
            did = d.elements['DISK_ID'].text
            tgt = d.elements['TARGET'].text
            szm = d.elements['SIZE'].text

            next unless disks.include? did

            spath = "#{@tmp_dir}/scracth.#{did}.qcow2"

            simg = QemuImg.new(spath)
            simg.create("#{szm}M", :f => 'qcow2')

            backup_xml << <<~EOS
                <disk name='#{tgt}' backup='yes' type='file'>
                  <scratch file='#{spath}'/>
                </disk>
            EOS

            checkpoint_xml << "<disk name='#{tgt}'/>"
        end

        checkpoint_xml << <<~EOS
              </disks>
            </domaincheckpoint>
        EOS

        backup_xml << <<~EOS
              </disks>
            </domainbackup>
        EOS

        backup_path = "#{@tmp_dir}/backup.xml"
        check_path  = "#{@tmp_dir}/checkpoint.xml"

        File.open(backup_path, 'w') {|f| f.write(backup_xml) }

        File.open(check_path, 'w') {|f| f.write(checkpoint_xml) }

        opts = { :reuse_external => '', :backupxml => backup_path }
        opts[:checkpointxml] = check_path if checkpoint

        cmd("#{virsh} backup-begin", @dom, opts)
    end

    #---------------------------------------------------------------------------
    # Stop an ongoing Backup operation on the domain
    #---------------------------------------------------------------------------
    def stop_backup
        out = cmd("#{virsh} domjobinfo", @dom, {})

        # Parse domjobinfo's output.
        job = out.lines.each_with_object({}) do |item, acc|
            key, value = item.split(':', 2)
            acc[key.strip] = value.strip unless value.nil?
        end

        # Check if there is an ongoing backup operation.
        return unless job.key?('Job type') && job['Job type'] != 'None'
        return unless job['Operation'] == 'Backup'

        cmd("#{virsh} domjobabort", @dom, {})
    end

    #---------------------------------------------------------------------------
    # Start OneBEX server for interactive backups
    #---------------------------------------------------------------------------
    def onebex(exports)
        TransferManager::OneBEX.start(
            :vm_id          => @vid,
            :ds_id          => @ds_id,
            :backup_dir     => @bck_dir,
            :exports        => exports
        )
    end

end
