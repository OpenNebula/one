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
import { useEffect, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { Box } from '@mui/material'
import {
  AlertNotification,
  Button,
  Switch,
  ErrorHelper,
  Legend,
  Text,
  TextArea,
} from '@ComponentsModule'
import { T } from '@ConstantsModule'
import { OneLlmAPI, useGeneralApi } from '@FeaturesModule'
import { ADVANCED_SCHEMA, toDeploymentConfiguration } from './template'
import { getStyles } from './styles'

/* eslint-disable jsdoc/require-jsdoc */
const Content = () => {
  const {
    control,
    getValues,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useFormContext()
  const advanced = useWatch({ control, name: 'advanced' })
  const enabled = advanced?.enabled === true
  const [preview, { isLoading }] =
    OneLlmAPI.usePreviewOneLlmDeploymentMutation()
  const [retry, setRetry] = useState(0)
  const { enqueueInfo } = useGeneralApi()

  useEffect(() => {
    clearErrors('advanced')
    if (!enabled) return

    let active = true
    const load = async () => {
      try {
        const template = toDeploymentConfiguration(getValues())
        const configuration = JSON.stringify(template)
        const previous = getValues('advanced.configuration')
        if (previous === configuration) return
        if (previous) {
          setValue('advanced.enabled', false)
          setValue('advanced.configuration', '')
          setValue('advanced.manifest', '')
          enqueueInfo(T.DeploymentManifestOutdated)

          return
        }

        setValue('advanced.manifest', '')
        const result = await preview({ template }).unwrap()
        if (!active) return
        if (!result?.manifest?.trim()) throw new Error('Empty manifest')
        setValue('advanced.manifest', result.manifest)
        setValue('advanced.configuration', configuration)
      } catch {
        if (active) {
          setError('advanced.manifest', {
            type: 'preview',
            message: T.DeploymentPreviewFailed,
          })
        }
      }
    }
    load()

    return () => {
      active = false
    }
  }, [enabled, retry, preview, getValues, setValue, setError, clearErrors])

  return (
    <Box className="deployment-advanced" sx={getStyles}>
      <Legend title={T.KubernetesManifestConfiguration} />
      <Text value={T.DeploymentAdvancedDescription} />
      <Switch
        label={T.EnableAdvancedYamlConfiguration}
        isChecked={enabled}
        onChange={(checked) => setValue('advanced.enabled', checked)}
        data-cy="deployment-edit-yaml"
      />
      {enabled && (
        <>
          {isLoading ? (
            <Text value={T.Loading} />
          ) : advanced?.configuration ? (
            <>
              <AlertNotification
                className="deployment-manifest-warning"
                type="primary"
                status="warning"
                description={T.DeploymentManifestWarning}
                isDismissible={false}
                style={{ width: '100%', boxSizing: 'border-box' }}
              />
              <TextArea
                className="deployment-manifest-textarea"
                label={T.Manifest}
                initialValue={advanced.manifest}
                minRows={1}
                onChange={(value) => setValue('advanced.manifest', value)}
                inputProps={{
                  'data-cy': 'deployment-manifest',
                  spellCheck: false,
                }}
              />
            </>
          ) : (
            <Button
              title={T.Retry}
              onClick={() => setRetry((value) => value + 1)}
            />
          )}
          {errors.advanced?.manifest && (
            <ErrorHelper label={errors.advanced.manifest.message} />
          )}
        </>
      )}
    </Box>
  )
}

export default () => ({
  id: 'advanced',
  label: T.AdvancedConfiguration,
  resolver: ADVANCED_SCHEMA,
  optionsValidate: { abortEarly: false },
  content: Content,
})
