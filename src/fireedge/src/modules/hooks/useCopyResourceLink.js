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

import { useLayoutEffect, useRef, useState } from 'react'
import { generatePath, useHistory, useLocation } from 'react-router-dom'
import { T } from '@ConstantsModule'
import { useAuth, useGeneral, useGeneralApi } from '@FeaturesModule'
import { isValidResourceId } from '@UtilsModule'
import useClipboard from '@modules/hooks/useClipboard'

const COPY_TIMEOUT_MS = 2500

/**
 * Copies a resource's canonical detail URL and confirms a successful copy.
 *
 * @param {object} options - Resource link options
 * @param {string} options.path - Detail route containing the resource ID parameter
 * @param {string|number} options.id - Resource ID
 * @param {boolean} options.isOpen - Whether the resource drawer is open
 * @returns {object} Copy link function, ID validity and manual copy state
 */
const useCopyResourceLink = ({ path, id, isOpen }) => {
  const history = useHistory()
  const location = useLocation()
  const { copy } = useClipboard()
  const { user, view, isLogged } = useAuth()
  const { zone } = useGeneral()
  const { enqueueSuccess } = useGeneralApi()
  const attempt = useRef()
  const [manualCopyUrl, setManualCopyUrl] = useState('')
  const isValidId = isValidResourceId(id)

  const closeManualCopy = () => {
    attempt.current?.abort()
    setManualCopyUrl('')
  }

  useLayoutEffect(() => {
    setManualCopyUrl('')

    return () => attempt.current?.abort()
  }, [id, path, zone, location, isOpen, isLogged, user?.ID, user?.GID, view])

  const copyLink = async () => {
    closeManualCopy()

    if (!path || !isValidId || !isOpen || !isLogged) return

    const pathname = generatePath(path, { id })
    const search = new URLSearchParams({ zone }).toString()
    const url = new URL(
      history.createHref({ pathname, search }),
      window.location.origin
    ).href

    const controller = new AbortController()
    const { signal } = controller
    attempt.current = controller

    let timeout
    const timedOutOrAborted = new Promise((resolve) => {
      timeout = setTimeout(() => resolve(false), COPY_TIMEOUT_MS)
      signal.addEventListener('abort', () => resolve(false), { once: true })
    })
    const copied = await Promise.race([copy(url, signal), timedOutOrAborted])
    clearTimeout(timeout)

    if (signal.aborted) return

    attempt.current = undefined
    controller.abort()

    if (copied) {
      enqueueSuccess(T.LinkCopied)
    } else {
      setManualCopyUrl(url)
    }
  }

  return { copyLink, isValidId, manualCopyUrl, closeManualCopy }
}

export default useCopyResourceLink
