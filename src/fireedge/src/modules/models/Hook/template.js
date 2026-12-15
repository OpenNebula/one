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
import { jsonToXml } from '@UtilsModule'
import { supportsRemoteHookExecution } from './general'
import { hookVmEvents } from './states'

const managed = [
  'NAME',
  'TYPE',
  'RESOURCE',
  'CALL',
  'ON',
  'STATE',
  'LCM_STATE',
  'COMMAND',
  'ARGUMENTS',
  'REMOTE',
  'ARGUMENTS_STDIN',
  'TIMEOUT',
]
/**
 * Converts a stored hook into editable form values.
 *
 * @param {object} hook - Stored hook or empty draft.
 * @returns {object} Initial form values.
 */
export const getHookFormValues = (hook = {}) => {
  const template = hook.TEMPLATE ?? {}
  const type = String(hook.TYPE ?? '').toLowerCase()
  const preset =
    template.RESOURCE === 'VM' &&
    Object.keys(hookVmEvents).find(
      (key) =>
        hookVmEvents[key][0] === template.STATE &&
        hookVmEvents[key][1] === template.LCM_STATE
    )

  return {
    NAME: hook.NAME ?? '',
    TYPE: type,
    RESOURCE: template.RESOURCE ?? '',
    CALL: template.CALL ?? '',
    ON: preset || 'CUSTOM',
    STATE: template.STATE ?? '',
    LCM_STATE: template.LCM_STATE ?? '',
    COMMAND: template.COMMAND ?? '',
    ARGUMENTS: template.ARGUMENTS ?? '',
    REMOTE:
      supportsRemoteHookExecution(type, template.RESOURCE) &&
      String(template.REMOTE).toUpperCase() === 'YES'
        ? 'YES'
        : 'NO',
    ARGUMENTS_STDIN:
      String(template.ARGUMENTS_STDIN).toUpperCase() === 'YES' ? 'YES' : 'NO',
    TIMEOUT: template.TIMEOUT ?? '',
  }
}
/**
 * Builds a creation or replacement template while preserving extension attributes.
 *
 * @param {object} draft - Edited fields.
 * @param {object} original - Original hook when editing.
 * @param {boolean} creating - Include creation attributes.
 * @returns {object} Template to serialize for OpenNebula.
 */
export const buildHookTemplate = (draft = {}, original, creating = false) => {
  const values = Object.fromEntries(
    Object.entries(getHookFormValues()).map(([key, fallback]) => [
      key,
      String(draft[key] ?? fallback),
    ])
  )
  const template = { ...(original?.TEMPLATE ?? {}) }
  managed.forEach((key) => delete template[key])
  if (creating) {
    template.NAME = values.NAME.trim()
    template.TYPE = values.TYPE
  }
  if (values.TYPE === 'api') template.CALL = values.CALL.trim()
  else if (values.TYPE === 'state') {
    template.RESOURCE = values.RESOURCE
    if (values.RESOURCE === 'VM') {
      const states = hookVmEvents[values.ON] ?? [values.STATE, values.LCM_STATE]
      template.STATE = states[0]
      template.LCM_STATE = states[1]
      if (creating) template.ON = 'CUSTOM'
    } else template.STATE = values.STATE
  }
  template.COMMAND = values.COMMAND.trim()
  if (values.ARGUMENTS !== '') template.ARGUMENTS = values.ARGUMENTS
  template.ARGUMENTS_STDIN = values.ARGUMENTS_STDIN
  template.REMOTE = supportsRemoteHookExecution(values.TYPE, values.RESOURCE)
    ? values.REMOTE
    : 'NO'
  if (values.TIMEOUT !== '') template.TIMEOUT = String(values.TIMEOUT)

  return template
}

/**
 * Combines the template with the authoritative hook identity.
 *
 * @param {object} hook - Stored hook.
 * @returns {object} Configuration for inspection.
 */
export const getHookConfiguration = (hook) => ({
  ...hook.TEMPLATE,
  NAME: hook.NAME,
  TYPE: hook.TYPE,
})

/**
 * Formats hook attributes and retains nested or repeated values as XML.
 *
 * @param {object} template - Hook configuration.
 * @returns {string} Copyable getHookConfiguration.
 */
export const formatHookConfiguration = (template) => {
  // XML retains repeated and nested attributes when copying imported templates.
  if (
    Object.values(template).some((value) => value && typeof value === 'object')
  ) {
    return jsonToXml(template, { format: true })
  }

  return Object.entries(template)
    .filter(([, value]) => value != null)
    .map(([key, value]) => `${key} = ${JSON.stringify(String(value))}`)
    .join('\n')
}
