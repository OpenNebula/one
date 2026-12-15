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
import { useTheme } from '@mui/material'
import { Accordion, FormWithSchema } from '@ComponentsModule'
import { T } from '@ConstantsModule'
import { FIELDS, SCHEMA } from './schema'
import { StepLayout } from '../StepLayout'
import { getExecutionFieldStyles } from './styles'
export const STEP_ID = 'execution'
const Content = ({ mainFields, advancedFields, onDraftChange }) => {
  const fieldStyles = getExecutionFieldStyles(useTheme())

  return (
    <StepLayout onDraftChange={onDraftChange}>
      <FormWithSchema
        id={STEP_ID}
        cy="hook-execution"
        fields={mainFields}
        columns={[mainFields]}
        gridContainerSx={{ rowGap: 2 }}
        gridItemSx={fieldStyles}
      />
      <Accordion
        options={[
          {
            title: T.HookAdvancedSettings,
            description: (
              <FormWithSchema
                id={STEP_ID}
                cy="hook-advanced"
                fields={advancedFields}
                columns={[advancedFields]}
                gridItemSx={fieldStyles}
                gridContainerSx={{ rowGap: 2 }}
              />
            ),
          },
        ]}
      />
    </StepLayout>
  )
}
Content.propTypes = {
  mainFields: PropTypes.array.isRequired,
  advancedFields: PropTypes.array.isRequired,
  onDraftChange: PropTypes.func.isRequired,
}

/**
 * Builds the execution step.
 *
 * @param {object} props - Step configuration.
 * @param {Function} props.translate - Active translator.
 * @param {Function} props.onDraftChange - Draft status listener.
 * @returns {object} Step definition.
 */
const Execution = ({ translate, onDraftChange }) => {
  const fields = FIELDS(translate)

  return {
    id: STEP_ID,
    label: T.Execution,
    maxContentWidth: 675,
    resolver: SCHEMA(translate),
    optionsValidate: { abortEarly: false },
    content: (props) => (
      <Content {...props} {...fields} onDraftChange={onDraftChange} />
    ),
  }
}

export default Execution
