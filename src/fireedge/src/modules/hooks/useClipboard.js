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

import { useCallback, useEffect, useRef, useState } from 'react'

/** @enum {string} Clipboard state */
export const CLIPBOARD_STATUS = {
  INIT: 'INIT',
  ERROR: 'ERROR',
  COPIED: 'COPIED',
}

const { INIT, ERROR, COPIED } = CLIPBOARD_STATUS

const fallbackCopy = (text) => {
  const activeElement = document.activeElement
  const container =
    activeElement && activeElement !== document.body
      ? activeElement.parentElement ?? document.body
      : document.body
  const input = document.createElement('textarea')
  input.value = String(text)
  input.style.position = 'fixed'
  input.style.opacity = '0'

  container.appendChild(input)

  try {
    input.focus({ preventScroll: true })
    input.select()

    const isSelected =
      document.activeElement === input &&
      input.selectionStart === 0 &&
      input.selectionEnd === input.value.length

    if (!isSelected || !document.execCommand('copy')) {
      throw new Error('Unable to copy text')
    }
  } finally {
    input.remove()
    activeElement?.focus?.({ preventScroll: true })
  }
}

/**
 * @callback CallbackCopy
 * @param {string} text - Text to write on clipboard
 * @param {AbortSignal} [signal] - Cancels fallback and result handling
 * @returns {Promise<boolean>} Whether the text was copied successfully
 */

/**
 * @typedef {object} UseClipboard
 * @property {CallbackCopy} copy - Function to write text on clipboard
 * @property {CLIPBOARD_STATUS} state - Result state of copy action
 * @property {boolean} isCopied
 * - If the text is copied successfully, will be `true` temporally (2s)
 */

/**
 * Hook to manage a clipboard.
 *
 * @param {string|number} [tooltipDelay] - Time in milliseconds to hide the tooltip
 * @returns {UseClipboard} Returns management attributes
 */
const useClipboard = ({ tooltipDelay = 2000 } = {}) => {
  const isMounted = useRef(true)
  const resetTimer = useRef()
  const [state, setState] = useState()
  const [copiedText, setCopiedText] = useState()

  useEffect(
    () => () => {
      isMounted.current = false
      clearTimeout(resetTimer.current)
    },
    []
  )

  const isCopied = useCallback(
    (text) => copiedText === String(text),
    [copiedText]
  )

  const copy = useCallback(
    async (text, signal) => {
      if (signal?.aborted || !isMounted.current) return false

      const value = String(text)
      let copied = false
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(value)
          copied = true
        }
      } catch {}

      if (signal?.aborted || !isMounted.current) return false

      if (!copied) {
        try {
          fallbackCopy(value)
        } catch {
          setState(ERROR)

          return false
        }
      }

      if (signal?.aborted || !isMounted.current) return false

      clearTimeout(resetTimer.current)
      setCopiedText(value)
      setState(COPIED)
      if (+tooltipDelay > 0) {
        resetTimer.current = setTimeout(() => {
          setState(INIT)
          setCopiedText(undefined)
        }, +tooltipDelay)
      }

      return true
    },
    [tooltipDelay]
  )

  return { copy, state, isCopied }
}

export default useClipboard
