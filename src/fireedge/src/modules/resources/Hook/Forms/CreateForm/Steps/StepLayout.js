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

import { ScriptNotice } from '../../ScriptNotice'
import { Stack } from '@mui/material'
import { styled } from '@mui/material/styles'
import { getHookFormValues } from '@ModelsModule'
import PropTypes from 'prop-types'
import { useEffect } from 'react'
import { useFormContext } from 'react-hook-form'

const HookStepStack = styled(Stack)({
  '&& .tooltip-icon': {
    width: 14,
    height: 14,
    flexShrink: 0,
  },
})

/**
 * Displays the active fields and reports unsaved changes across both form steps.
 *
 * @param {object} props - Step properties.
 * @param {Function} props.onDraftChange - Reports whether the draft has changed.
 * @param {object} props.children - Active step fields.
 * @returns {object} Step content.
 */
export const StepLayout = ({ children, onDraftChange }) => {
  const { watch, initialValues } = useFormContext()
  const values = { ...watch('trigger'), ...watch('execution') }
  const baseline = getHookFormValues(initialValues)
  const changed = Object.keys(baseline).some(
    (key) => (values[key] ?? '') !== baseline[key]
  )
  useEffect(() => {
    onDraftChange(changed)
  }, [onDraftChange, changed])

  return (
    <HookStepStack height="100%" spacing={2}>
      <ScriptNotice />
      {children}
    </HookStepStack>
  )
}
StepLayout.propTypes = {
  children: PropTypes.node,
  onDraftChange: PropTypes.func.isRequired,
}
