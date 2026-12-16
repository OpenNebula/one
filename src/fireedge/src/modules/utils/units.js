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
 * File to define functions that do something about units
 */

import { UNITS } from '@ConstantsModule'

const BASE = 1024
const MAX_DECIMALS = 1
const SIZE_UNITS = ['B', ...Object.values(UNITS)]

/**
 * Choose the largest unit that represents the size exactly within the decimal limit.
 *
 * @param {number|string} value - Size in the first unit
 * @param {string[]} units - Available units in ascending order
 * @returns {{value: number|string, unit: string}} Size and unit to display
 */
export const getDisplaySize = (value, units) => {
  let displayValue = value == null || value === '' ? value : Number(value)
  let unitIndex = 0

  while (displayValue >= BASE && unitIndex < units.length - 1) {
    const nextValue = displayValue / BASE

    if (!Number.isInteger(nextValue * 10 ** MAX_DECIMALS)) break

    displayValue = nextValue
    unitIndex += 1
  }

  return { value: displayValue, unit: units[unitIndex] }
}

/**
 * Format a size for display using its largest exact unit.
 *
 * @param {number|string} value - Size in the supplied unit
 * @param {string} unit - Unit of the supplied value
 * @returns {string} Formatted size and unit
 */
export const formatDisplaySize = (value, unit = UNITS.KB) => {
  const size = Number(value)
  const unitIndex = SIZE_UNITS.indexOf(unit)

  if (
    value == null ||
    value === '' ||
    !Number.isFinite(size) ||
    unitIndex < 0
  ) {
    return '-'
  }

  if (size === 0) return `0 ${UNITS.KB}`

  const { value: displayValue, unit: displayUnit } = getDisplaySize(
    Math.abs(size),
    SIZE_UNITS.slice(unitIndex)
  )

  return `${size < 0 ? '-' : ''}${displayValue} ${displayUnit}`
}

/**
 * Converts some MB, GB or TB to MB.
 *
 * @param {number} value - Numeric value
 * @param {string} unit - Type of unit (MB, GB or TB)
 * @returns {number} Value in MB
 */
export const convertToMB = (value, unit) => {
  switch (unit) {
    case UNITS.KB:
      return value * (1 / BASE)
    case UNITS.MB:
      return value
    case UNITS.GB:
      return value * BASE
    case UNITS.TB:
      return value * BASE * BASE
    default:
      return value
  }
}
