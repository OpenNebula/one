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
import { get } from 'lodash'
import { boolean, object, string } from 'yup'
import { T } from '@ConstantsModule'
import { getObjectSchemaFromFields } from '@UtilsModule'
import { inputFields } from '@modules/resources/OneLLM/inputFields'
import { GENERAL_SCHEMA, CONFIGURATION_SCHEMA } from './schema'

/* eslint-disable jsdoc/require-jsdoc */
export const toDeploymentConfiguration = (form) => {
  const general = GENERAL_SCHEMA.validateSync(form.general, {
    stripUnknown: true,
  })
  const config = CONFIGURATION_SCHEMA(form).validateSync(form.configuration, {
    stripUnknown: true,
  })
  const component = (key) => {
    const definition = general[`${key.toUpperCase()}_DEFINITION`]
    const values = getObjectSchemaFromFields(
      inputFields(definition.inputs)
    ).validateSync(config[key] ?? {}, { stripUnknown: true })
    const result = { type: general[key] }
    for (const input of definition.inputs) {
      const value = get(values, input.name)
      if (value !== undefined && value !== null && value !== '')
        result[input.name] = value
    }

    return result
  }

  return {
    name: general.name,
    ...(general.description && { description: general.description }),
    model_id: Number(general.model_id),
    cluster_id: Number(config.cluster_id),
    engine: component('engine'),
    orchestrator: component('orchestrator'),
    roles: {
      main: {
        replicas: 1,
        resources: {
          ...config.resources,
          memory: `${config.resources.memory}Mi`,
        },
      },
    },
  }
}

export const ADVANCED_SCHEMA = object({
  enabled: boolean().default(false),
  configuration: string().default(''),
  manifest: string()
    .default('')
    .when('enabled', {
      is: true,
      then: (schema) =>
        schema
          .test(
            'non-empty-manifest',
            T.DeploymentManifestRequired,
            (value) => !!value?.trim()
          )
          .test(
            'current-configuration',
            T.DeploymentManifestOutdated,
            function () {
              try {
                return (
                  this.parent.configuration ===
                  JSON.stringify(
                    toDeploymentConfiguration(this.options.context)
                  )
                )
              } catch {
                return false
              }
            }
          ),
    }),
})

export const toDeploymentTemplate = (form) => {
  const template = toDeploymentConfiguration(form)
  const advanced = ADVANCED_SCHEMA.validateSync(form.advanced, {
    context: form,
    abortEarly: false,
  })

  return {
    ...template,
    ...(advanced.enabled === true && { manifest: advanced.manifest }),
  }
}
