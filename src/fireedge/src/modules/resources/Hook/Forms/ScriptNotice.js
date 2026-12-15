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

import { styled } from '@mui/material/styles'
import PropTypes from 'prop-types'
import { createContext, useContext, useState } from 'react'
import { AlertNotification } from '@ComponentsModule'
import { T } from '@ConstantsModule'

const DismissNotice = createContext()

const WrappingNotice = styled(AlertNotification)({
  // Let the message wrap when the form is narrower than the alert's minimum.
  '&& > .alert-content': { minWidth: 0 },
})

/**
 * Fits a notice to the width of the Hook form.
 *
 * @param {object} props - Alert notification properties.
 * @returns {object} Alert adapted to the form width.
 */
export const FullWidthNotice = (props) => (
  <WrappingNotice
    {...props}
    style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}
  />
)

/**
 * Keeps dismissal for the lifetime of the hook editor, across step changes.
 *
 * @param {object} props - Provider props.
 * @param {object} props.children - Form stepper.
 * @returns {object} Form with a shared dismissal state.
 */
export const ScriptNoticeProvider = ({ children }) => {
  const [visible, setVisible] = useState(true)

  return (
    <DismissNotice.Provider value={visible ? () => setVisible(false) : null}>
      {children}
    </DismissNotice.Provider>
  )
}
ScriptNoticeProvider.propTypes = { children: PropTypes.node }

/**
 * @returns {object|null} Script notice at the top of the active step.
 */
export const ScriptNotice = () => {
  const dismiss = useContext(DismissNotice)
  if (!dismiss) return null

  return (
    <FullWidthNotice
      type="secondary"
      status="information"
      title={T.HookScriptRequired}
      description={T.HookScriptRequiredDescription}
      onDismiss={dismiss}
    />
  )
}
