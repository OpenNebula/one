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
import { T } from '@ConstantsModule'

const INVALID_NAME_CHARACTERS = /[&|:\\";/'#{}$<>\t\n\v\f\r]/

/**
 * Checks whether a stored hook has an ID, including zero.
 *
 * @param {string|number} id - Hook ID.
 * @returns {boolean} Whether the ID is present.
 */
export const hasHookId = (id) => id !== undefined && id !== null && id !== ''

/**
 * Gets the display label or the original type for an imported hook.
 *
 * @param {string} type - Stored hook type.
 * @param {Function} [translate] - Active translator for known types.
 * @returns {string} Label.
 */
export const getHookTypeLabel = (type, translate = (label) => label) => {
  switch (String(type).toLowerCase()) {
    case 'api':
      return translate(T.HookTypeApi)
    case 'state':
      return translate(T.HookTypeState)
    default:
      return type ?? '—'
  }
}

const hookTypeTags = new Map([
  ['state', [T.State, 'miscellaneous']],
  ['api', [T.HookApiTag, 'miscellaneous3']],
])

const hookResourceLabels = new Map([
  ['VM', T.VM],
  ['HOST', T.Host],
  ['IMAGE', T.Image],
  ['NET', T.Network],
])

/**
 * Resolves the text and design-system status of a Hook category.
 *
 * @param {string} value - Stored type or resource value.
 * @param {'type'|'resource'} category - Category to resolve.
 * @param {Function} translate - Active translator.
 * @returns {object} Label and tag status.
 */
export const getHookCategoryTag = (value, category, translate) => {
  const raw = String(value ?? '')
  const [label, status] =
    category === 'type'
      ? hookTypeTags.get(raw.toLowerCase()) ?? []
      : [hookResourceLabels.get(raw.toUpperCase()), 'miscellaneous2']

  return label
    ? { label: translate(label), status }
    : { label: raw || '—', status: 'default' }
}

/**
 * @param {object} hook - Stored Hook.
 * @returns {string|undefined} Resource associated with a state hook.
 */
export const getHookStateResource = (hook) =>
  String(hook?.TYPE ?? '').toLowerCase() === 'state'
    ? hook.TEMPLATE?.RESOURCE
    : undefined

/**
 * @param {object} hook - Stored Hook.
 * @param {Function} translate - Active translator.
 * @returns {object[]} Type tag followed by the state resource tag, if present.
 */
export const getHookCategoryTags = (hook, translate) => {
  const resource = getHookStateResource(hook)

  return [
    getHookCategoryTag(hook.TYPE, 'type', translate),
    ...(resource ? [getHookCategoryTag(resource, 'resource', translate)] : []),
  ]
}

const hookStateLabels = {
  MONITORED: T.Monitored,
  OFFLINE: T.Offline,
  LOCKED: T.Locked,
  CLONE: T.Clone,
  USED_PERS: T.HookImageUsedPersistent,
  LOCKED_USED: T.HookImageLockedUsed,
  LOCKED_USED_PERS: T.HookImageLockedUsedPersistent,
  LOCK_CREATE: T.HookNetworkLockedCreating,
  LOCK_DELETE: T.HookNetworkLockedDeleting,
  BACKUP: T.Backup,
  RESTORE: T.Restore,
}

/**
 * @param {string} state - Stored state or LCM state.
 * @param {Function} [translate] - Active translator for known states.
 * @returns {string} Display label or the original state code.
 */
export const getHookStateLabel = (state, translate = (label) => label) => {
  const displayLabel = hookStateLabels[state] ?? T[state]

  return typeof displayLabel === 'string'
    ? translate(displayLabel)
    : state ?? '—'
}

/**
 * Describes the event that runs a hook.
 *
 * @param {object} hook - Hook returned by OpenNebula.
 * @param {Function} translate - Active translator.
 * @returns {string} Trigger description.
 */
export const getHookTriggerLabel = (hook, translate) => {
  const template = hook?.TEMPLATE ?? {}
  if (hook?.TYPE === 'api')
    return translate(T.HookAfterApiCall, [template.CALL ?? '—'])
  if (hook?.TYPE !== 'state') return '—'

  const label = {
    VM: T.HookVmEntersState,
    HOST: T.HookHostEntersState,
    IMAGE: T.HookImageEntersState,
    NET: T.HookNetworkEntersState,
  }[template.RESOURCE]
  const states = [template.STATE, template.LCM_STATE].filter(Boolean)
  if (!label)
    return [template.RESOURCE, ...states].filter(Boolean).join(' / ') || '—'
  const running =
    template.RESOURCE === 'VM' &&
    template.STATE === 'ACTIVE' &&
    template.LCM_STATE === 'RUNNING'

  const event = running
    ? translate(T.Running)
    : states.map((state) => getHookStateLabel(state, translate)).join(' / ')

  return translate(label, [event || '—'])
}

/**
 * @param {object} hook - Hook returned by OpenNebula.
 * @returns {boolean} Whether the hook has an active lock.
 */
export const isHookLocked = (hook) => Number(hook?.LOCK?.LOCKED) > 0

/**
 * Checks the USE and MANAGE locks that restrict MANAGE operations.
 *
 * @param {object} hook - Hook returned by OpenNebula.
 * @returns {boolean} Whether editing, renaming and deletion are restricted.
 */
export const isHookManageLocked = (hook) =>
  [1, 2].includes(Number(hook?.LOCK?.LOCKED))

/**
 * Checks whether the event supplies an execution host.
 *
 * @param {string} type - Hook type.
 * @param {string} resource - Triggering resource.
 * @returns {boolean} Whether remote execution is available.
 */
export const supportsRemoteHookExecution = (type, resource) =>
  type === 'state' && ['VM', 'HOST'].includes(resource)

/**
 * Checks the name accepted by HookPool::allocate and PoolObjectSQL::name_is_valid.
 *
 * @param {string} name - Trimmed hook name.
 * @returns {boolean} Whether the name can be stored.
 */
export const isValidHookName = (name) =>
  Boolean(name) &&
  !INVALID_NAME_CHARACTERS.test(name) &&
  new TextEncoder().encode(name).length <= 128
