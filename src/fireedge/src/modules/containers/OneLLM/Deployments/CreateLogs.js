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
import { ReactElement, useEffect, useState } from 'react'
import { Redirect, useHistory, useParams } from 'react-router-dom'
import {
  SkeletonStepsForm,
  SubmitButton,
  LogsViewer,
  ProgressBar,
  StatusTag,
  Text,
} from '@ComponentsModule'
import { Box, Stack } from '@mui/material'
import { last, filter } from 'lodash'
import { OneLlmAPI } from '@FeaturesModule'
import {
  ONELLM_DEPLOYMENT_STATES,
  PATH,
  T,
  TEXT_VARIANTS,
  TEXT_WEIGHTS,
} from '@ConstantsModule'
import {
  canRecoverDeployment,
  getOneLlmDeploymentProgress,
  getOneLlmDeploymentState,
} from '@ModelsModule'
import { useTranslation } from '@ProvidersModule'

/**
 * Displays model deployment creation status and logs.
 *
 * @returns {ReactElement} Deployment logs page
 */
export function CreateOneLlmDeploymentLogs() {
  const history = useHistory()
  const { translate } = useTranslation()
  const { id } = useParams()
  const invalidId = !/^\d+$/.test(id)
  const options = {
    pollingInterval: 3000,
    skipPollingIfUnfocused: true,
    skip: invalidId,
  }
  const { data: deployment = {} } = OneLlmAPI.useGetOneLlmDeploymentQuery(
    { id },
    options
  )
  const { data: logs, refetch } = OneLlmAPI.useGetOneLlmDeploymentLogsQuery(
    { id },
    options
  )
  const [recover] = OneLlmAPI.useRecoverOneLlmDeploymentMutation()
  const failed = canRecoverDeployment(deployment)
  const isFinalState = failed || ['RUNNING', 'DONE'].includes(deployment.state)

  const status = getOneLlmDeploymentState(deployment)
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    const nextProgress = getOneLlmDeploymentProgress(deployment.state)
    if (typeof nextProgress === 'number') setProgress(nextProgress)
  }, [deployment.state])

  const log = last(filter(logs?.lines, { level: 'info' }))
  const match = log?.text?.match(/^(.+?\[\w\])\s*(.*)/)
  const lastInfo = match ? match[2] : log?.text

  if (invalidId) return <Redirect to={PATH.ONELLM.DEPLOYMENTS.LIST} />

  return logs ? (
    <>
      <Stack
        direction="column"
        sx={{ flex: '1 1 auto', minHeight: 0, minWidth: 0 }}
      >
        <Text
          variant={TEXT_VARIANTS.BODY_SMALL}
          value={translate(T.DeploymentCreationLogs)}
        />
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          sx={{ marginTop: '10px' }}
        >
          <Stack direction="row" alignItems="center" gap={1}>
            <Text
              variant={TEXT_VARIANTS.BODY_SMALL}
              weight={TEXT_WEIGHTS.SEMIBOLD}
              value={deployment.name}
            />
            <StatusTag statusColor={status.color} statusName={status.name} />
          </Stack>
          <SubmitButton
            size="medium"
            type="primary"
            onClick={() => history.push(PATH.ONELLM.DEPLOYMENTS.LIST)}
            label={isFinalState ? T.Close : T.RunBackground}
          />
        </Stack>
        <Stack
          direction="column"
          sx={{ width: '100%', margin: '15px 0', gap: '4px' }}
        >
          {progress < 100 && (
            <Text
              variant={TEXT_VARIANTS.BODY_SMALL}
              weight={TEXT_WEIGHTS.SEMIBOLD}
              value={lastInfo}
              sx={{ color: 'text.action' }}
            />
          )}
          <ProgressBar value={progress} />
        </Stack>
        <Box
          sx={{
            display: 'flex',
            flex: '1 1 0',
            minHeight: 0,
            minWidth: 0,
            '& > *': {
              flex: '1 1 0',
              minHeight: 0,
              minWidth: 0,
            },
          }}
        >
          <LogsViewer
            logs={logs}
            getLogs={refetch}
            showShimmer={
              status.name !== ONELLM_DEPLOYMENT_STATES.UNKNOWN.name &&
              !isFinalState
            }
            options={{ followLogs: true }}
            onRetry={failed ? () => recover({ id }) : undefined}
            messageSuccessRetry={T.SuccessDeploymentRetried}
            messageErrorRetry={T.ErrorDeploymentRetry}
          />
        </Box>
      </Stack>
    </>
  ) : (
    <SkeletonStepsForm />
  )
}
