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

import { useEffect, useMemo } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { FormWithSchema } from '@ComponentsModule'
import { T } from '@ConstantsModule'
import { getObjectSchemaFromFields, sentenceCase } from '@UtilsModule'
import { useTranslation } from '@ProvidersModule'
import {
  FIELDS,
  SCHEMA,
} from '@modules/resources/OneLlmModel/Forms/CreateForm/Steps/UserInputs/schema'

export const STEP_ID = 'user_inputs'

const Content = () => {
  const { translate } = useTranslation()
  const { control, setValue } = useFormContext()
  const definition = useWatch({ control, name: 'general.DEFINITION' })
  const inputSource = useWatch({ control, name: `${STEP_ID}.sourceType` })
  const fields = useMemo(() => FIELDS(definition?.inputs), [definition])

  useEffect(() => {
    if (definition && inputSource !== definition.type) {
      setValue(STEP_ID, {
        sourceType: definition.type,
        values: getObjectSchemaFromFields(fields).getDefault(),
      })
    }
  }, [definition, inputSource, fields, setValue])

  return (
    <FormWithSchema
      id={`${STEP_ID}.values`}
      cy="model-source-inputs"
      legend={translate(
        T.ModelSourceConfiguration,
        sentenceCase(definition?.type)
      )}
      fields={fields}
    />
  )
}

/**
 * @returns {object} Dynamic source input step
 */
const UserInputs = () => ({
  id: STEP_ID,
  label: T.SourceConfiguration,
  resolver: SCHEMA,
  optionsValidate: { abortEarly: false },
  content: Content,
})

export default UserInputs
