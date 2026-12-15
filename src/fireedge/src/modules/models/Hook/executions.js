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
import { timeToString } from '@UtilsModule'

/**
 * @param {string|number} timestamp - Execution time in Unix seconds.
 * @returns {string|undefined} Last execution date in Sunstone's configured format.
 */
export const formatHookLastExecution = (timestamp) =>
  timestamp == null || String(timestamp).trim() === ''
    ? undefined
    : timeToString(timestamp)

/**
 * Indexes the latest retained execution by hook ID.
 *
 * @param {object[]} records - Execution records.
 * @returns {object} Latest record for each hook.
 */
export const getLatestHookExecutions = (records) =>
  records.reduce((map, record) => {
    const key = String(record.HOOK_ID)
    const previous = map[key]
    const time = Number(record.TIMESTAMP)
    const previousTime = Number(previous?.TIMESTAMP ?? -1)
    if (
      !previous ||
      time > previousTime ||
      (time === previousTime &&
        Number(record.EXECUTION_ID) > Number(previous.EXECUTION_ID))
    )
      map[key] = record

    return map
  }, {})

/**
 * Maps a recorded exit code to its Sunstone label and status.
 *
 * @param {object} record - Execution record.
 * @returns {object} Status label and color.
 */
export const getHookExecutionState = (record) => {
  if (!record) return { text: T.HookNoRecords, status: 'disabled' }
  const code = record.EXECUTION_RESULT?.CODE
  if (
    code === undefined ||
    code === null ||
    String(code).trim() === '' ||
    !Number.isFinite(Number(code))
  )
    return { text: T.Unknown, status: 'default' }

  return Number(code) === 0
    ? { text: T.HookSucceeded, status: 'success' }
    : { text: T.FAILED, status: 'error' }
}

/**
 * Decodes base64 output from the execution log as UTF-8.
 *
 * @param {string} value - Stored output.
 * @param {Function} translate - Active translator.
 * @returns {string} Decoded output or a readable error.
 */
export const decodeHookOutput = (value, translate) => {
  if (!value) return ''
  try {
    return new TextDecoder().decode(
      Uint8Array.from(atob(String(value).replace(/\s/g, '')), (char) =>
        char.charCodeAt(0)
      )
    )
  } catch {
    return translate(T.HookUnableToDecodeStoredOutput)
  }
}

/**
 * Displays mixed literal arguments and base64-encoded event payloads as text.
 *
 * @param {string} value - Arguments stored in the execution record.
 * @returns {string} Arguments with readable UTF-8 payloads expanded.
 */
export const decodeHookArguments = (value) =>
  String(value ?? '').replace(/\S+/g, (argument) => {
    try {
      const binary = atob(argument)
      if (btoa(binary) !== argument) return argument
      const decoded = new TextDecoder('utf-8', { fatal: true }).decode(
        Uint8Array.from(binary, (char) => char.charCodeAt(0))
      )

      return Array.from(decoded).some(
        (char) => char < ' ' && !'\r\n\t'.includes(char)
      )
        ? argument
        : decoded
    } catch {
      return argument
    }
  })
