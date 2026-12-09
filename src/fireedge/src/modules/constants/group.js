/* ------------------------------------------------------------------------- *
 * Copyright 2002-2026, OpenNebula Project, OpenNebula Systems               *
 *                                                                           *
 * Licensed under the Apache License, Version 2.0 (the "License"); you may   *
 * not use this file except in compliance with the License. You may obtain   *
 * a copy of the License at                                                  *
 *                                                                           *
 * http://www.apache.org/licenses/LICENSE-2.0                                *
 *                                                                           *
 * Unless required by applicable law or agreed to in writing, software       *
 * distributed under the License is distributed on an "AS IS" BASIS,         *
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.  *
 * See the License for the specific language governing permissions and       *
 * limitations under the License.                                            *
 * ------------------------------------------------------------------------- */

/**
 * @typedef Group
 * @property {string|number} ID - Id
 * @property {string} NAME - Name
 * @property {{ ID: string[] }} [USERS] - List of user ids
 * @property {{ ID: string[] }} [ADMINS] - List of admin ids
 * @property {string|number} TEMPLATE - Template
 * @property {{ DATASTORE: import('./quota').DatastoreQuota|import('./quota').DatastoreQuota[] }} [DATASTORE_QUOTA] - Datastore quotas
 * @property {{ NETWORK: import('./quota').NetworkQuota|import('./quota').NetworkQuota[] }} [NETWORK_QUOTA] - Network quotas
 * @property {{ VM: import('./quota').VmQuota }} [VM_QUOTA] - VM quotas
 * @property {{ IMAGE: import('./quota').ImageQuota|import('./quota').ImageQuota[] }} [IMAGE_QUOTA] - Image quotas
 * @property {{
 * DATASTORE: import('./quota').DatastoreQuota|import('./quota').DatastoreQuota[],
 * NETWORK: import('./quota').NetworkQuota|import('./quota').NetworkQuota[],
 * VM: import('./quota').VmQuota,
 * IMAGE: import('./quota').ImageQuota|import('./quota').ImageQuota[]
 * }} [DEFAULT_GROUP_QUOTAS] - Default quotas
 * @property {{ VLAN_RULES: import('./vlanRule').VLANRule|import('./vlanRule').VLANRule[] }} [VLAN_RULES] - VLAN Rules
 */

export const GROUP_ACTIONS = {
  CREATE_DIALOG: 'create_dialog',
  UPDATE_DIALOG: 'update_dialog',
  QUOTAS_DIALOG: 'quotas_dialog',
  DELETE: 'delete',
  EDIT_ADMINS: 'edit_admins',
  ADD_USERS: 'add_users',
  REMOVE_USERS: 'remove_users',

  // VLAN Rules
  ADD_VLAN_RULE: 'add_vlan_rule',
  UPDATE_VLAN_RULE: 'update_vlan_rule',
  DELETE_VLAN_RULE: 'delete_vlan_rule',
}
