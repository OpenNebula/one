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
 * Upper case the first character of an input string.
 *
 * @param {string} input - Input string
 * @returns {string} Input string modified
 */
export const upperCaseFirst = (input) =>
  input ? input?.charAt(0)?.toUpperCase() + input.substring(1) : input

/**
 * Transform into a lower case with spaces between words, then capitalize the string.
 *
 * @param {string} input - String to transform
 * @returns {string} Sentence
 * @example // "test-string" => "Test string"
 * @example // "test_string" => "Test string"
 * @example // "testString" => "Test string"
 * @example // "TESTString" => "Test string"
 */
export const sentenceCase = (input) => {
  if (typeof input !== 'string') return input
  const sentence = input
    ?.replace(/[-_]([A-Za-z])/g, ' $1')
    ?.replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    ?.replace(/([a-z])([A-Z])/g, '$1 $2')
    ?.toLowerCase()

  return upperCaseFirst(sentence)
}

/**
 * Transform into a string with the separator denoted by the next word capitalized.
 *
 * @param {string} input - String to transform
 * @returns {string} string
 * @example // "test-string" => "testString"
 * @example // "test_string" => "testString"
 */
export const camelCase = (input) =>
  input
    .toLowerCase()
    .replace(/([-_\s][a-z])/gi, ($1) => $1.toUpperCase().replace(/[-_\s]/g, ''))

/**
 * Transform into a snake case string.
 *
 * @param {string} input - String to transform
 * @returns {string} string
 * @example // "test-string" => "test_string"
 * @example // "testString" => "test_string"
 * @example // "TESTString" => "test_string"
 */
export const toSnakeCase = (input) => sentenceCase(input).replace(/\s/g, '_')

/**
 * Converts the string value into a boolean.
 *
 * @param {string} str - String value.
 * @returns {boolean} - If str is "yes" or 1 then returns true,
 * in other cases, return false.
 */
export const stringToBoolean = (str) =>
  ['yes', 'true'].includes(String(str).toLowerCase()) || +str === 1

/**
 * Extract numeric characters from a value.
 *
 * @param {string|number} value - Value to clean
 * @param {number} length - Maximum number of digits to return
 * @returns {string} Digits-only string
 */
export const getDigits = (value = '', length) => {
  const digits = `${value}`.replace(/\D/g, '')

  return length == null ? digits : digits.slice(0, length)
}

/**
 * Convert a value to a lower-case string.
 *
 * @param {string|number} value - Value to normalize
 * @returns {string} Lower-case string
 */
export const toLowerCaseString = (value) => `${value ?? ''}`.toLowerCase()

/**
 * Compare resource IDs regardless of numeric/string source type.
 *
 * @param {string|number} a - First ID
 * @param {string|number} b - Second ID
 * @returns {boolean} True when both IDs are equivalent
 */
export const isSameId = (a, b) => `${a ?? ''}` === `${b ?? ''}`

/**
 * Checks the decimal format and range of an OpenNebula resource ID.
 *
 * @param {string|number} [id] - Resource ID
 * @returns {boolean} True when the ID is a non-negative signed 32-bit integer
 */
export const isValidResourceId = (id) =>
  (typeof id === 'string' || typeof id === 'number') &&
  /^(0|[1-9]\d*)$/.test(String(id)) &&
  Number(id) <= 0x7fffffff
