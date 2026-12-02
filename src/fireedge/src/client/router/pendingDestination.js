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

const STORAGE_KEY = 'sunstone.pendingDestination'

/**
 * Gets the internal URL that the current tab was trying to open before login.
 *
 * @returns {string} Pending Sunstone URL
 */
export const getPendingDestination = () => {
  try {
    const destination = window.sessionStorage.getItem(STORAGE_KEY)

    return /^\/[^/\\?#]/.test(destination ?? '') ? destination : ''
  } catch {
    return ''
  }
}

/**
 * Stores or consumes the pending destination for this tab.
 *
 * @param {string} destination - Internal Sunstone URL, or empty to clear it
 */
export const setPendingDestination = (destination) => {
  try {
    if (destination) {
      window.sessionStorage.setItem(STORAGE_KEY, destination)
    } else {
      window.sessionStorage.removeItem(STORAGE_KEY)
    }
  } catch {}
}
