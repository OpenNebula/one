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
import { getObjectSchemaFromFields, generateKey } from '@UtilsModule'
import { inputFields } from '@modules/resources/OneLLM/inputFields'
import { generalFields, GENERAL_SCHEMA } from './schema'

/* eslint-disable jsdoc/require-jsdoc */
const Content = () => {
  const { control, setValue, getValues, clearErrors } = useFormContext()
  const engine = useWatch({ control, name: 'general.engine' })
  const orchestrator = useWatch({ control, name: 'general.orchestrator' })
  const engines = OneLlmAPI.useGetOneLlmDeploymentEnginesQuery()
  const orchestrators = OneLlmAPI.useGetOneLlmDeploymentOrchestratorsQuery()
  const engineQuery = OneLlmAPI.useGetOneLlmDeploymentEngineInputsQuery(
    { type: engine },
    { skip: !engine }
  )
  const orchestratorQuery =
    OneLlmAPI.useGetOneLlmDeploymentOrchestratorInputsQuery(
      { type: orchestrator },
      { skip: !orchestrator }
    )
  const engineInputs = engineQuery.currentData
  const orchestratorInputs = orchestratorQuery.currentData

  useEffect(() => {
    for (const [key, type, inputs] of [
      ['engine', engine, engineInputs],
      ['orchestrator', orchestrator, orchestratorInputs],
    ]) {
      const path = `general.${key.toUpperCase()}_DEFINITION`
      const previous = getValues(path)
      if (type && previous?.type === type) continue
      const loaded = type && Array.isArray(inputs)
      setValue(path, loaded ? { type, inputs, key: generateKey() } : undefined)
      setValue(
        `configuration.${key}`,
        loaded
          ? getObjectSchemaFromFields(inputFields(inputs)).getDefault()
          : {}
      )
      clearErrors([path, `configuration.${key}`])
    }
  }, [
    engine,
    orchestrator,
    engineInputs,
    orchestratorInputs,
    getValues,
    setValue,
    clearErrors,
  ])
  const fields = useMemo(
    () =>
      generalFields({
        engines: engines.data,
        orchestrators: orchestrators.data,
        loading: {
          engines: engines.isFetching,
          orchestrators: orchestrators.isFetching,
        },
      }),
    [
      engines.data,
      orchestrators.data,
      engines.isFetching,
      orchestrators.isFetching,
    ]
  )

  return (
    <FormWithSchema
      id="general"
      cy="deployment-general"
      legend={T.BasicDeploymentConfiguration}
      fields={fields}
    />
  )
}
export default () => ({
  id: 'general',
  label: T.General,
  resolver: GENERAL_SCHEMA,
  optionsValidate: { abortEarly: false },
  content: Content,
})
