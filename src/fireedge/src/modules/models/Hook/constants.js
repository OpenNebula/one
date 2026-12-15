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
 * A hook returned by hook.info or hookpool.info.
 *
 * @typedef Hook
 * @property {string|number} ID - Resource ID.
 * @property {string} NAME - Resource name.
 * @property {string} TYPE - Stored hook type.
 * @property {object} TEMPLATE - Trigger, execution and user-defined attributes.
 * @property {object} [LOCK] - Resource lock information.
 * @property {object} [HOOKLOG] - Retained executions in an extended response.
 */
export const HOOK_TYPES = ['api', 'state']

export const HOOK_ACTIONS = {
  CREATE_DIALOG: 'create_dialog',
  UPDATE_DIALOG: 'update_dialog',
  DELETE: 'delete',
  LOCK: 'lock',
  UNLOCK: 'unlock',
}
