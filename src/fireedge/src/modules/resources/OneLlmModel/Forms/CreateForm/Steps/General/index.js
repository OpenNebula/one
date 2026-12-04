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
import { OneLlmAPI } from '@FeaturesModule'
import { T } from '@ConstantsModule'
import {
  FIELDS,
  SCHEMA,
} from '@modules/resources/OneLlmModel/Forms/CreateForm/Steps/General/schema'

export const STEP_ID = 'general'

const Content = () => {
  const { control, setValue, getValues, clearErrors } = useFormContext()
  const source = useWatch({ control, name: `${STEP_ID}.TYPE` })
  const sourcesQuery = OneLlmAPI.useGetOneLlmModelSourcesQuery()
  const { data: sources = [], isFetching } = sourcesQuery
  const inputsQuery = OneLlmAPI.useGetOneLlmModelSourceInputsQuery(
    { source },
    { skip: !source }
  )
  const inputs = inputsQuery.currentData
  const fields = useMemo(
    () => FIELDS({ sources, isFetching }),
    [sources, isFetching]
  )

  useEffect(() => {
    const definition = getValues(`${STEP_ID}.DEFINITION`)
    if (source && definition?.type === source) return

    const loaded = source && Array.isArray(inputs)
    setValue(
      `${STEP_ID}.DEFINITION`,
      loaded ? { type: source, inputs } : undefined
    )
    setValue('user_inputs', {})
    clearErrors([STEP_ID, 'user_inputs'])
  }, [source, inputs, setValue, getValues, clearErrors])

  return (
    <FormWithSchema
      id={STEP_ID}
      cy="model-general"
      legend={T.BasicModelConfiguration}
      fields={fields}
    />
  )
}

/**
 * @returns {object} Model metadata and source selection step
 */
const General = () => ({
  id: STEP_ID,
  label: T.General,
  resolver: SCHEMA,
  optionsValidate: { abortEarly: false },
  content: Content,
})

export default General
