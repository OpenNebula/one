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

import { useCallback, useEffect, useRef } from 'react'
import { useHistory } from 'react-router'
import { T } from '@ConstantsModule'
import { useModalsApi } from '@FeaturesModule'

/**
 * Confirm navigation away from a draft and keep the form open during a save.
 *
 * @param {object} pending - Ref tracking an in-flight submission.
 * @param {Function} translate - Active translator.
 * @returns {object} Draft listener and navigation after a confirmed exit.
 */
export const useHookFormNavigation = (pending, translate) => {
  const history = useHistory()
  const { showModal } = useModalsApi()
  const dirty = useRef(false)
  const unblock = useRef()
  const onDraftChange = useCallback((value) => {
    dirty.current = value
  }, [])

  const leave = useCallback(
    (path, state) => {
      unblock.current?.()
      history.push(path, state)
    },
    [history]
  )

  useEffect(() => {
    const beforeUnload = (event) => {
      if (dirty.current || pending.current) {
        event.preventDefault()
        event.returnValue = ''
      }
    }

    window.addEventListener('beforeunload', beforeUnload)
    unblock.current = history.block((location) => {
      if (pending.current) return false
      if (!dirty.current) return undefined

      showModal({
        isConfirmDialog: true,
        dialogProps: {
          title: translate(T.Cancel),
          description: translate(T['form.cancel.progress.confirmation']),
          confirmLabel: T.Continue,
          cancelLabel: T.Cancel,
          confirmButtonProps: { isDestructive: true },
        },
        onSubmit: () => leave(location),
      })

      return false
    })

    return () => {
      unblock.current()
      window.removeEventListener('beforeunload', beforeUnload)
    }
  }, [history, leave, pending, showModal, translate])

  return { leave, onDraftChange }
}
