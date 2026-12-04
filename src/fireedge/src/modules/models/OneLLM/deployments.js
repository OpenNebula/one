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
import { createTable, timeFromMilliseconds } from '@UtilsModule'
import { OneLlmAPI } from '@FeaturesModule'
import { ONELLM_DEPLOYMENT_STATES, T } from '@ConstantsModule'
import { StatusTag, Tag } from '@ComponentsModule'
import { createLabelColumn, getLabelText } from '@modules/models/labels'

/* eslint-disable jsdoc/require-jsdoc */
export const getOneLlmDeploymentState = ({ state } = {}) =>
  ONELLM_DEPLOYMENT_STATES[state] ?? ONELLM_DEPLOYMENT_STATES.UNKNOWN

export const getOneLlmDeploymentStateLabel = (item) => {
  const { name } = getOneLlmDeploymentState(item)

  return T[name] ?? name
}

/**
 * @param {string} state - Deployment lifecycle state
 * @returns {number|undefined} Progress for the current creation phase
 */
export const getOneLlmDeploymentProgress = (state) =>
  ({ PENDING: 0, DEPLOYING: 50, RUNNING: 100 }[state])

export const ONELLM_DEPLOYMENTS_COLUMNS = [
  { header: T.ID, id: 'id', accessorKey: 'id', grow: false },
  { header: T.Name, id: 'name', accessorKey: 'name', truncate: true },
  {
    header: T.State,
    id: 'state',
    accessorFn: getOneLlmDeploymentStateLabel,
    cell: ({ row }) => {
      const { color, name } = getOneLlmDeploymentState(row.original)

      return <StatusTag statusColor={color} statusName={name} />
    },
  },
  { header: T.Model, id: 'model_id', accessorKey: 'model_name' },
  {
    header: T.Engine,
    id: 'engine',
    accessorKey: 'engine.type',
    cell: ({ getValue }) =>
      getValue() ? <Tag title={getValue()} status="default" /> : '-',
  },
  {
    header: T.Orchestrator,
    id: 'orchestrator',
    accessorKey: 'orchestrator.type',
    cell: ({ getValue }) =>
      getValue() ? <Tag title={getValue()} status="default" /> : '-',
  },
  { header: T.Replicas, id: 'replicas', accessorKey: 'roles.main.replicas' },
  { header: T.K8SCluster, id: 'cluster_id', accessorKey: 'cluster_name' },
  { header: T.Owner, id: 'owner', accessorKey: 'uname', grow: false },
  { header: T.Group, id: 'group', accessorKey: 'gname', grow: false },
  {
    header: T.Created,
    id: 'created',
    accessorKey: 'registration_time',
    grow: false,
    cell: ({ getValue }) =>
      getValue() == null ? '-' : timeFromMilliseconds(+getValue()).toRelative(),
  },
  createLabelColumn({ grow: false }),
]
export const llmDeploymentsTable = createTable(
  ONELLM_DEPLOYMENTS_COLUMNS,
  OneLlmAPI.useGetOneLlmDeploymentsQuery,
  { dataCy: 'onellm-deployments' }
)
export const getOneLlmDeploymentSearchValue = (item = {}) =>
  [
    item.id,
    item.name,
    item.state,
    getOneLlmDeploymentStateLabel(item),
    item.model_name,
    item.cluster_name,
    item.roles?.main?.replicas,
    item.engine?.type,
    item.orchestrator?.type,
    item.uname,
    item.gname,
    item.registration_time != null &&
      timeFromMilliseconds(+item.registration_time).toRelative(),
    getLabelText(item.LABELS),
  ]
    .filter((value) => value != null && value !== false)
    .join(' ')
    .toLowerCase()
export const canDeleteDeployment = ({ state }) =>
  ['PENDING', 'RUNNING', 'DEPLOYING_FAILURE', 'DELETING_FAILURE'].includes(
    state
  )
export const canRecoverDeployment = ({ state }) =>
  ['DEPLOYING_FAILURE', 'DELETING_FAILURE'].includes(state)
