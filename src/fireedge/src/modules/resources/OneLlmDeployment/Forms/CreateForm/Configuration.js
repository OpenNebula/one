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
import { useEffect } from 'react'
import { getObjectSchemaFromFields } from '@UtilsModule'
import { useWatch, useFormContext } from 'react-hook-form'
import { FormWithSchema } from '@ComponentsModule'
import { T } from '@ConstantsModule'
import { inputFields } from '@modules/resources/OneLLM/inputFields'
import { CONFIGURATION_SCHEMA, locationFields, resourceFields } from './schema'

/* eslint-disable jsdoc/require-jsdoc */
const Content = () => {
  const { control, getValues, setValue, clearErrors } = useFormContext()
  const general = useWatch({ control, name: 'general' })
  useEffect(() => {
    for (const key of ['engine', 'orchestrator']) {
      const definition = general?.[`${key.toUpperCase()}_DEFINITION`]
      if (
        definition &&
        getValues(`configuration.${key}Definition`) !== definition.key
      ) {
        setValue(
          `configuration.${key}`,
          getObjectSchemaFromFields(inputFields(definition.inputs)).getDefault()
        )
        setValue(`configuration.${key}Definition`, definition.key)
        clearErrors(`configuration.${key}`)
      }
    }
  }, [general, getValues, setValue, clearErrors])
  const engineFields = inputFields(general?.ENGINE_DEFINITION?.inputs)
  const orchestratorFields = inputFields(
    general?.ORCHESTRATOR_DEFINITION?.inputs
  )

  return (
    <>
      <FormWithSchema
        id="configuration"
        cy="deployment-location"
        legend={T.DeploymentLocation}
        fields={locationFields()}
      />
      <FormWithSchema
        id="configuration.resources"
        cy="deployment-resources"
        legend={T.DeploymentCapacity}
        fields={resourceFields}
        sxRoot={{ mt: 3 }}
      />
      {engineFields.length > 0 && (
        <FormWithSchema
          id="configuration.engine"
          legend={T.Engine}
          fields={engineFields}
        />
      )}
      {orchestratorFields.length > 0 && (
        <FormWithSchema
          id="configuration.orchestrator"
          legend={T.Orchestrator}
          fields={orchestratorFields}
        />
      )}
    </>
  )
}
export default () => ({
  id: 'configuration',
  label: T.Configuration,
  resolver: CONFIGURATION_SCHEMA,
  optionsValidate: { abortEarly: false },
  content: Content,
})
