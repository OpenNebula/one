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

require 'find'

module OneCfg

    # Transactional operations with configuration files
    class Transaction

        # Files left behind by the package managers
        PKG_LEFTOVERS = ['*.rpmnew', '*.rpmsave', '*.rpmorig', '*.dpkg-dist',
                         '*.dpkg-old', '*.dpkg-new', '*.dpkg-tmp']

        attr_accessor :prefix
        attr_accessor :read_from
        attr_accessor :unprivileged
        attr_accessor :no_operation
        attr_accessor :hook_post_copy

        def initialize
            # TODO: move common defaults on a single place
            @prefix         = '/'
            @read_from      = nil
            @unprivileged   = false
            @no_operation   = false
            @hook_post_copy = nil
        end

        # Runs a passed code block on a copy of configuration files in
        # a transaction-like way. If block finishes successfully,
        # the changed configuration files are copied back to their
        # right place. Code gets transactino prefix directory and
        # file FileOperation object.
        #
        # @yield [tr_prefix, fops] Execute custom code with
        #
        # @return [Boolean,Nil] True on successful migration.
        def execute
            OneCfg::LOG.ddebug("Preparing transaction for prefix '#{@prefix}'")

            check_symlinks(@prefix)
            check_symlinks(@read_from) if @read_from

            ### emergency backup ### <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
            backup = backup_dirs
            ### emergency backup ### <<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<

            tr_prefix = Dir.mktmpdir

            # copy data from @read_from/@prefix into transaction_prefix,
            # skipping package manager leftovers in the package snapshot
            if @read_from
                OneCfg::Common::Backup.restore_dirs(
                    @read_from,
                    OneCfg::CONFIG_BACKUP_DIRS,
                    tr_prefix,
                    OneCfg::Common::Backup::PKG_TEMP_FILES
                )
            else
                OneCfg::Common::Backup.restore_dirs(
                    @prefix,
                    OneCfg::CONFIG_BACKUP_DIRS,
                    tr_prefix
                )
            end

            # file operations will be locked to transaction prefix
            fops = OneCfg::Config::FileOperation.new(tr_prefix, @unprivileged)

            # run custom code
            OneCfg::LOG.ddebug("Running transaction in '#{tr_prefix}'")
            ret = yield(tr_prefix, fops)

            # in no-operation mode, we finish before copying
            # changed configuration back
            if @no_operation
                OneCfg::LOG.ddebug('Transaction code successful, but ' \
                                   'executed in no-op mode. Changes will ' \
                                   'NOT BE SAVED!')

                OneCfg::LOG.info('Changes ARE NOT saved in no-op mode!')

                return(ret)
            end

            OneCfg::LOG.ddebug('Transaction code successful')

            keep_new_files(tr_prefix) if @read_from

            # Copy updated configuration back from transaction_prefix
            # to original @prefix location. Restore on any failure.
            begin
                # We copy back from transaction_prefix only CONFIG_UPDATE_DIRS,
                # which should be a subset of directories we have
                # backuped. This enables to work with whole remotes/,
                # but copy back only remotes/etc.
                OneCfg::Common::Backup.restore_dirs(
                    tr_prefix,
                    OneCfg::CONFIG_UPDATE_DIRS, # <-- !!!
                    @prefix
                )

                if @hook_post_copy
                    OneCfg::LOG.ddebug('Running transaction post-copy hook')
                    @hook_post_copy.call(ret)
                end
            rescue StandardError
                restore_dirs(backup)

                raise
            end

            OneCfg::LOG.ddebug('Transaction done')

            ret
        ensure
            # cleanup temporary transaction directory
            if defined?(tr_prefix) && !tr_prefix.nil? && File.exist?(tr_prefix)
                FileUtils.rm_r(tr_prefix)
            end
        end

        private

        # Copies files created in prefix since the snapshot we read from
        # into the transaction, so that they survive the final copy back.
        # Package manager leftovers are not copied.
        #
        # @param tr_prefix [String] Transaction prefix
        def keep_new_files(tr_prefix)
            utils = OneCfg::Config::Utils

            OneCfg::CONFIG_UPDATE_DIRS.each do |dir|
                dir = utils.prefixed(dir, @prefix)
                next unless File.directory?(dir)

                Find.find(dir) do |path|
                    name    = utils.unprefixed(path, @prefix)
                    tr_path = utils.prefixed(name, tr_prefix)

                    # known from snapshot or created by the transaction
                    next if File.exist?(File.join(@read_from, name)) ||
                            File.exist?(tr_path)

                    leftover = PKG_LEFTOVERS.any? do |pattern|
                        File.fnmatch?(pattern, File.basename(path))
                    end

                    unless leftover
                        OneCfg::LOG.info("Keep new '#{name}'")
                        FileUtils.cp_r(path, tr_path, :preserve => true)
                    end

                    Find.prune
                end
            end
        end

        # Checks there are no symlinks in backup directories.
        # Raise exception in case of error.
        #
        # NOTE: Only CONFIG_UPDATE_DIRS are checked, not the whole
        # CONFIG_BACKUP_DIRS. OneForm (shipped in 7.4) replaces the
        # IPAM driver files in /var/lib/one/remotes/ipam/<driver> with
        # symlinks to /usr/lib/one/oneform/drivers/<driver>/ipam, so
        # checking all of /var/lib/one/remotes would break every upgrade
        # from 7.4.0 on hosts where oneform-server was ever started.
        #
        # @param custom_prefix [String] Custom prefix to check
        def check_symlinks(custom_prefix = @prefix)
            OneCfg::CONFIG_UPDATE_DIRS.each do |dir|
                pre_dir = OneCfg::Config::Utils.prefixed(dir, custom_prefix)
                OneCfg::LOG.dddebug("Checking symbolic links in '#{pre_dir}'")

                Dir["#{pre_dir}/**/**"].each do |f|
                    if File.symlink?(f)
                        raise OneCfg::Config::Exception::FatalError,
                              "Found symbolic links in '#{f}'"
                    end
                end
            end
        end

        # Backup all dirs inside prefix. This is intended as
        # backup for emergency cases, when upgrade fails and
        # we need to revert changes back.
        #
        # @return [String] Backup path
        def backup_dirs
            backup = OneCfg::Common::Backup.backup_dirs(
                OneCfg::CONFIG_BACKUP_DIRS,
                nil, # backup name autogenerated
                @prefix
            )

            OneCfg::LOG.unknown("Backup stored in '#{backup}'")

            backup
        rescue StandardError => e
            raise OneCfg::Config::Exception::FatalError,
                  "Error making backup due to #{e.message}"
        end

        # Restore all dirs inside prefix. This is intended as
        # restore after upgrade failure of production directories.
        #
        # @param backup [String] Backup path
        def restore_dirs(backup)
            OneCfg::LOG.unknown('Restoring from backups')

            OneCfg::Common::Backup.restore_dirs(
                backup,
                OneCfg::CONFIG_BACKUP_DIRS,
                @prefix
            )

            OneCfg::LOG.debug('Restore successful')
        rescue StandardError
            msg = 'Fatal error on restore, we are very sorry! ' \
                  'You have to restore following directories ' \
                  'manually:'

            OneCfg::CONFIG_BACKUP_DIRS.each do |dir|
                src = File.join(backup, dir)
                dst = prefixed(dir)

                msg << "\n\t- copy #{src} into #{dst}"
            end

            OneCfg::LOG.fatal(msg)

            raise
        end

    end

end
