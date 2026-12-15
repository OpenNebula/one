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

import PropTypes from 'prop-types'
import { useEffect, useRef } from 'react'
import { useFormContext } from 'react-hook-form'
import { FormWithSchema } from '@ComponentsModule'
import { T } from '@ConstantsModule'
import { FIELDS, SCHEMA } from './schema'
import { StepLayout } from '../StepLayout'
export const STEP_ID = 'trigger'
const Content = ({ fields, editing, setFormData, onDraftChange }) => {
  const { watch, getValues, setValue } = useFormContext()
  const values = watch(STEP_ID) ?? {}
  const previous = useRef({ TYPE: values.TYPE, RESOURCE: values.RESOURCE })
  useEffect(() => {
    const changedType = previous.current.TYPE !== values.TYPE
    if (
      !editing &&
      (changedType || previous.current.RESOURCE !== values.RESOURCE)
    ) {
      setValue('trigger.STATE', '')
      setValue('trigger.LCM_STATE', '')
      setValue('trigger.ON', 'CUSTOM')
      setValue('execution.REMOTE', 'NO')
      if (changedType) {
        setValue('trigger.RESOURCE', '')
        setValue('trigger.CALL', '')
      }
      // The shared stepper restores its saved values when switching steps.
      setFormData(getValues())
    }
    previous.current = { ...values }
  }, [values.TYPE, values.RESOURCE, editing, getValues, setValue, setFormData])

  return (
    <StepLayout onDraftChange={onDraftChange}>
      <FormWithSchema id={STEP_ID} cy="hook-trigger" fields={fields} />
    </StepLayout>
  )
}
Content.propTypes = {
  fields: PropTypes.array.isRequired,
  editing: PropTypes.bool,
  onDraftChange: PropTypes.func.isRequired,
  setFormData: PropTypes.func.isRequired,
}
/**
 * Builds the trigger step.
 *
 * @param {object} props - Step configuration.
 * @param {boolean} props.editing - Whether the hook already exists.
 * @param {Function} props.translate - Active translator.
 * @param {Function} props.onDraftChange - Draft status listener.
 * @returns {object} Step definition.
 */
const Trigger = ({ translate, editing = false, onDraftChange }) => {
  const fields = FIELDS(translate, editing)

  return {
    id: STEP_ID,
    label: T.HookTrigger,
    maxContentWidth: 675,
    resolver: SCHEMA(translate),
    optionsValidate: { abortEarly: false },
    content: (props) => (
      <Content
        {...props}
        fields={fields}
        editing={editing}
        onDraftChange={onDraftChange}
      />
    ),
  }
}

export default Trigger
