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

import {
  HOST_STATES,
  IMAGE_STATES,
  VM_LCM_STATES,
  VM_STATES,
  VN_STATES,
} from '@ConstantsModule'

// The UI state tables also contain historical display states. Only offer states
// accepted by the corresponding parser used by src/hm/HookState*.cc.
const namesExcept = (states, excluded) =>
  states.map(({ name }) => name).filter((name) => !excluded.includes(name))

export const hookStateOptions = {
  VM: namesExcept(VM_STATES, ['FAILED']),
  HOST: HOST_STATES.map(({ name }) => name).filter(
    (name) => !name.startsWith('MONITORING_')
  ),
  IMAGE: namesExcept(IMAGE_STATES, ['INIT']),
  NET: namesExcept(VN_STATES, ['INIT', 'UPDATE_FAILURE']),
}

export const hookLcmOptions = namesExcept(VM_LCM_STATES, [
  'CANCEL',
  'FAILURE',
  'DISK_SNAPSHOT_REVERT',
  'DISK_SNAPSHOT_REVERT_SUSPENDED',
])

export const hookVmEvents = {
  PROLOG: ['ACTIVE', 'PROLOG'],
  RUNNING: ['ACTIVE', 'RUNNING'],
  SHUTDOWN: ['ACTIVE', 'EPILOG'],
  STOP: ['STOPPED', 'LCM_INIT'],
  DONE: ['DONE', 'LCM_INIT'],
  UNKNOWN: ['ACTIVE', 'UNKNOWN'],
}
