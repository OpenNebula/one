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
import { Alert, Box } from '@mui/material'
import { Check as CopiedIcon, Copy as CopyIcon } from 'iconoir-react'
import {
  DetailsCard,
  StatusTag,
  Tag,
  PermissionsTab,
  OwnershipTab,
  ResourceLink,
} from '@ComponentsModule'
import { OneLlmAPI, OneKsAPI } from '@FeaturesModule'
import { useClipboard } from '@HooksModule'
import { getOneLlmDeploymentState } from '@ModelsModule'
import { RESOURCE_NAMES, T } from '@ConstantsModule'
import {
  aggregateOwnership,
  aggregatePermissions,
  timeToString,
} from '@UtilsModule'
import { getStyles } from '@modules/resources/OneLlmDeployment/Tabs/Info/styles'

/**
 * @param {object} props - Tab props
 * @param {object} props.data - Selected deployments and action handlers
 * @param {object} props.config - Panel visibility and actions
 * @returns {*} Deployment information, permissions and ownership
 */
export const Info = ({ data = {}, config = {} }) => {
  const { copy, isCopied } = useClipboard()
  const {
    selected = {},
    loadError,
    handleChangePermission,
    handleChangeOwnership,
    isActionsDisabled,
  } = data
  const selectedResources = [].concat(selected).filter(Boolean)
  const isSingle = selectedResources.length === 1
  const metadata = selectedResources.map(
    ({
      uid: resourceUid,
      uname: resourceUname,
      gid: resourceGid,
      gname: resourceGname,
      permissions: resourcePermissions,
    }) => ({
      UID: resourceUid,
      UNAME: resourceUname,
      GID: resourceGid,
      GNAME: resourceGname,
      PERMISSIONS: resourcePermissions,
    })
  )
  const permissions = aggregatePermissions(metadata)
  const {
    UID: uid,
    UNAME: uname,
    GID: gid,
    GNAME: gname,
  } = aggregateOwnership(metadata)
  const isDisabled = isActionsDisabled || selectedResources.length === 0
  const deployment = isSingle ? selectedResources[0] : {}
  const {
    id,
    name,
    description,
    url,
    model_id: modelId,
    cluster_id: clusterId,
    engine = {},
    orchestrator = {},
    roles = {},
    registration_time: created,
  } = deployment

  const { data: models = [] } = OneLlmAPI.useGetOneLlmModelsQuery()
  const { data: clusters = [] } = OneKsAPI.useGetOneKsClustersQuery(undefined, {
    selectFromResult: (result) => ({
      ...result,
      data: result.data?.map((resource) => resource.DOCUMENT ?? resource),
    }),
  })
  const model = models.find(
    ({ id: value }) => String(value) === String(modelId)
  )
  const cluster = clusters.find(
    ({ ID: value }) => String(value) === String(clusterId)
  )
  const reference = (resource, item, value) =>
    item ? (
      <ResourceLink resource={resource} data={value}>
        {item.name ?? item.NAME} (#{value})
      </ResourceLink>
    ) : (
      value ?? '-'
    )
  const { color: stateColor, name: stateName } =
    getOneLlmDeploymentState(deployment)
  const resources = roles.main?.resources ?? {}
  const configRows = (prefix, value) =>
    Object.entries(value)
      .filter(([key]) => key !== 'type' && key !== 'credentials')
      .map(([key, item]) => [
        `${prefix}: ${key}`,
        item == null
          ? '-'
          : typeof item === 'object'
          ? JSON.stringify(item)
          : String(item),
      ])

  return (
    <Box sx={getStyles()}>
      {loadError && (
        <Alert severity="error">
          {typeof loadError.data === 'string'
            ? loadError.data
            : T.SomethingWrong}
        </Alert>
      )}
      <Box className="mainContainer">
        <Box className="permsInfoContainer">
          {config.information_panel?.enabled && isSingle && (
            <Box className="detailsContainer">
              <DetailsCard
                title={T.Information}
                options={[
                  [T.ID, id],
                  [T.Name, name],
                  [T.Description, description],
                  [
                    T.State,
                    <StatusTag
                      key="state"
                      statusColor={stateColor}
                      statusName={stateName}
                    />,
                  ],
                  [
                    T.Model,
                    reference(RESOURCE_NAMES.ONELLM_MODEL, model, modelId),
                  ],
                  [
                    T.K8SCluster,
                    reference(RESOURCE_NAMES.ONEKS, cluster, clusterId),
                  ],
                  [
                    T.Engine,
                    engine.type ? (
                      <Tag key="engine" title={engine.type} status="default" />
                    ) : (
                      '-'
                    ),
                  ],
                  [
                    T.Orchestrator,
                    orchestrator.type ? (
                      <Tag
                        key="orchestrator"
                        title={orchestrator.type}
                        status="default"
                      />
                    ) : (
                      '-'
                    ),
                  ],
                  [
                    T.Endpoint,
                    url ? (
                      <Box
                        key="deployment-endpoint"
                        className="deployment-endpoint"
                      >
                        <Tag
                          title={url}
                          endIcon={
                            isCopied(url) ? <CopiedIcon /> : <CopyIcon />
                          }
                          onClick={() => copy(url)}
                          type="button"
                        />
                      </Box>
                    ) : (
                      '-'
                    ),
                  ],
                  [T.Created, timeToString(created)],
                ].map(([label, value]) => [label, value ?? '-'])}
              />
            </Box>
          )}
          <Box className="permissionsOwnershipContainer">
            {config.permissions_panel?.enabled && (
              <PermissionsTab
                title={T.Permissions}
                actions={config.permissions_panel.actions}
                options={{
                  ownerUse: permissions?.OWNER_U,
                  ownerManage: permissions?.OWNER_M,
                  ownerAdmin: permissions?.OWNER_A,
                  groupUse: permissions?.GROUP_U,
                  groupManage: permissions?.GROUP_M,
                  groupAdmin: permissions?.GROUP_A,
                  otherUse: permissions?.OTHER_U,
                  otherManage: permissions?.OTHER_M,
                  otherAdmin: permissions?.OTHER_A,
                }}
                handleEdit={handleChangePermission}
                isDisabled={
                  isDisabled ||
                  selectedResources.some((resource) => !resource.permissions)
                }
              />
            )}
            {config.ownership_panel?.enabled && (
              <OwnershipTab
                title={T.Ownership}
                actions={config.ownership_panel.actions}
                userId={uid == null ? undefined : Number(uid)}
                userName={uname}
                groupId={gid == null ? undefined : Number(gid)}
                groupName={gname}
                handleEdit={handleChangeOwnership}
                isDisabled={isDisabled}
              />
            )}
          </Box>
        </Box>
        {config.information_panel?.enabled && isSingle && (
          <Box className="deploymentConfiguration">
            <DetailsCard
              title={T.DeploymentConfiguration}
              options={[
                [T.Replicas, roles.main?.replicas ?? '-'],
                [T.CPU, resources.cpu ?? '-'],
                [T.Memory, resources.memory ?? '-'],
                [T.GPU, resources.gpu ?? '-'],
                ...configRows(T.Engine, engine),
                ...configRows(T.Orchestrator, orchestrator),
              ]}
            />
          </Box>
        )}
      </Box>
    </Box>
  )
}

Info.propTypes = { data: PropTypes.object, config: PropTypes.object }
Info.id = 'info'
Info.title = T.Info
