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

# frozen_string_literal: true

# Migrator
module Migrator

    # Preupgrade steps
    def pre_up
        ['/etc/one/fireedge/sunstone/views/aioperator'].each do |dir|
            mkdir(dir, 'root', 'oneadmin', 0o750)
        end
    end

    # Upgrade steps
    def up
        process('/etc/one/oneform-server.conf', 'Yaml') do |old, new|
            break unless old.is_a?(Hash) && new.is_a?(Hash)

            host = old[:host]
            port = old[:port]

            new.delete(:host)
            new.delete(:port)

            new[:server] ||= {}
            new[:server][:bind] = host if old.key?(:host)
            new[:server][:port] = port if old.key?(:port)
        end

        process('/etc/one/oned.conf', 'Augeas::ONE') do |old, new|
            break unless old && new

            bug7899_scripts_remote_dir(new)
        end

        process('/etc/one/onehem-server.conf', 'Yaml') do |old, new|
            break unless old.is_a?(Hash) && new.is_a?(Hash)

            bug7899_remote_hook_base_path(old, new)
        end

        %w[admin user groupadmin cloud aioperator].each do |view|
            process("/etc/one/fireedge/sunstone/views/#{view}/vm-tab.yaml", 'Yaml') do |old, new|
                snapshot_disk_actions(old, new, view)
                storage_snapshot_actions(new)
            end
        end
    end

    # Snapshot management is configured separately under the Snapshot tab.
    def storage_snapshot_actions(config)
        return unless config.is_a?(Hash) && config['info-tabs'].is_a?(Hash)

        tabs = config['info-tabs']
        storage = tabs['storage']
        return unless storage.is_a?(Hash) && storage['actions'].is_a?(Hash)

        actions = storage['actions']
        snapshot = tabs['snapshot']
        snapshot_actions = snapshot['actions'] if snapshot.is_a?(Hash)
        return unless snapshot_actions.is_a?(Hash)

        if !actions.key?('disk-snapshot-create') &&
           snapshot_actions.key?('disk-snapshot-create')
            actions['disk-snapshot-create'] = snapshot_actions['disk-snapshot-create']
        end
        %w[disk-snapshot-revert disk-snapshot-delete disk-snapshot-rename].each do |key|
            actions.delete(key) if snapshot_actions.key?(key)
        end
    end

    # Preserve existing snapshot settings and inherit disk permissions from
    # the Storage tab when exposing disk snapshots in the Snapshot tab.
    def snapshot_disk_actions(old, new, view)
        return unless new.is_a?(Hash)

        old = new unless old.is_a?(Hash)

        old_tabs = old['info-tabs']
        new_tabs = new['info-tabs']
        return unless old_tabs.is_a?(Hash) && new_tabs.is_a?(Hash)

        snapshot = new_tabs['snapshot']
        old_snapshot = old_tabs['snapshot']
        return unless snapshot.is_a?(Hash) && old_snapshot.is_a?(Hash)

        actions = snapshot['actions']
        old_actions = old_snapshot['actions']
        return unless actions.is_a?(Hash) && old_actions.is_a?(Hash)

        old_storage = old_tabs['storage']
        storage = old_storage['actions'] if old_storage.is_a?(Hash)
        storage = {} unless storage.is_a?(Hash)
        fallback = {
            'disk-snapshot-create' => 'snapshot-create',
            'disk-snapshot-revert' => 'snapshot-revert',
            'disk-snapshot-delete' => 'snapshot-delete',
            'disk-snapshot-rename' => 'snapshot-create'
        }

        legacy_keys = {
            'disk-snapshot-create' => 'snapshot_disk_create',
            'disk-snapshot-revert' => 'snapshot_disk_revert',
            'disk-snapshot-delete' => 'snapshot_disk_delete',
            'disk-snapshot-rename' => 'snapshot_disk_rename',
            'disk-saveas' => 'disk_saveas'
        }

        legacy_keys.each do |key, legacy_key|
            next if actions.key?(key)

            if storage.key?(key) || storage.key?(legacy_key)
                setting = storage.fetch(key) { storage[legacy_key] }
                setting = setting.fetch('enabled', false) if setting.is_a?(Hash)
                actions[key] = old_storage['enabled'] == false ? false : setting
            elsif view == 'cloud' && old_storage.is_a?(Hash) &&
                  old_storage['enabled'] != false && fallback.key?(key) &&
                  old_actions.key?(fallback[key])
                actions[key] = old_actions[fallback[key]]
            end
        end
    end

    # Since 7.5.80 the remote scripts directory is fixed to
    # /var/lib/one-remotes; the configuration attribute is gone
    def bug7899_scripts_remote_dir(new)
        new.rm('SCRIPTS_REMOTE_DIR')
    end

    # Since 7.5.80 the remote hooks are executed from the hooks
    # directory inside the fixed remote scripts directory. Drop the old
    # stock value so that the new default applies; keep custom paths.
    def bug7899_remote_hook_base_path(old, new)
        return unless old[:remote_hook_base_path] == '/var/tmp/one/hooks'

        new.delete(:remote_hook_base_path)
    end

end
