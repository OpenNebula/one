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

import { ReactElement } from 'react'
import { generatePath, useHistory } from 'react-router-dom'
import { Box, Link, Typography } from '@mui/material'
import { ArrowTrSquare } from 'iconoir-react'
import {
  AlertDialog,
  DefaultFormStepper,
  SkeletonStepsForm,
} from '@ComponentsModule'
import { PATH, RESOURCE_NAMES, T } from '@ConstantsModule'
import {
  OneKsAPI,
  OneLlmAPI,
  SystemAPI,
  useGeneralApi,
  useViews,
} from '@FeaturesModule'
import { useTranslation } from '@ProvidersModule'
import { OneLlmDeployment } from '@ResourcesModule'
import { generateDocLink } from '@UtilsModule'
import { formStepperBreakpoints } from '@StylesModule'

/**
 * Displays the deployment creation page with dynamic serving inputs.
 *
 * @returns {ReactElement} Deployment creation form
 */
export function CreateOneLlmDeployment() {
  const history = useHistory()
  const { translate } = useTranslation()
  const { getResourceView } = useViews()
  const canCreateCluster =
    getResourceView(RESOURCE_NAMES.ONEKS)?.actions?.create_dialog === true
  const { data: version } = SystemAPI.useGetOneVersionQuery()
  const {
    data: clusters = [],
    isFetching,
    isError,
  } = OneKsAPI.useGetOneKsClustersQuery(
    { onellm: true },
    { refetchOnMountOrArgChange: true }
  )
  const { enqueueSuccess } = useGeneralApi()
  const [create] = OneLlmAPI.useCreateOneLlmDeploymentMutation()

  const handleCancel = () => history.push(PATH.ONELLM.DEPLOYMENTS.LIST)
  const onSubmit = async (template) => {
    try {
      const deployment = await create({ template }).unwrap()
      enqueueSuccess(T.SuccessDeploymentStarted, deployment?.id)
      history.push(
        generatePath(PATH.ONELLM.DEPLOYMENTS.CREATE_LOGS, { id: deployment.id })
      )
    } catch {
      // The shared API handler reports errors; keep the form available to retry.
      return false
    }
  }

  if (isFetching && clusters.length === 0) return <SkeletonStepsForm />

  if (!isError && clusters.length === 0) {
    return (
      <AlertDialog
        title={translate(T.NoOneLlmClusters)}
        onClose={handleCancel}
        actionsProps={{
          cancel: { label: T.Close, onClick: handleCancel },
          confirm: {
            label: T.CreateK8sCluster,
            onClick: () => history.push(PATH.ONEKS.CREATE),
            isDisabled: !canCreateCluster,
          },
        }}
      >
        <Typography paragraph>
          {translate(T.OneLlmClusterRequirements)}
        </Typography>
        <Box component="ul" sx={{ pl: 3, mb: 2 }}>
          {[
            T.OneLlmClusterRunningRequirement,
            T.OneLlmClusterMonitorRequirement,
            T.OneLlmClusterWorkersRequirement,
            T.OneLlmClusterApplicationRequirement,
          ].map((requirement) => (
            <Typography component="li" key={requirement}>
              {translate(requirement)}
            </Typography>
          ))}
        </Box>
        <Link
          href={generateDocLink(version, 'platform_services/oneks/')}
          target="_blank"
          rel="noopener noreferrer"
          sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
        >
          {translate(T.Documentation)}
          <ArrowTrSquare width={16} height={16} aria-hidden="true" />
        </Link>
      </AlertDialog>
    )
  }

  return (
    <OneLlmDeployment.Forms.CreateForm
      onSubmit={onSubmit}
      fallback={<SkeletonStepsForm />}
    >
      {(config) => (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            flex: '1 1 auto',
            minHeight: 0,
            containerType: 'inline-size',
            containerName: 'deployment-form',
            '& > .form-stepper:has(> .content > .deployment-advanced)': {
              flex: '1 1 0',
              minHeight: 0,
              gridTemplateRows: 'auto minmax(0, 1fr) auto',
              [`@container deployment-form (min-width: ${formStepperBreakpoints.wide}px)`]:
                {
                  gridTemplateRows: 'minmax(0, 1fr) auto',
                },
            },
            '& > .form-stepper > .content:has(> .deployment-advanced)': {
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              paddingBottom: 0,
              overflow: 'hidden',
            },
          }}
        >
          <DefaultFormStepper {...config} onCancel={handleCancel} />
        </Box>
      )}
    </OneLlmDeployment.Forms.CreateForm>
  )
}
