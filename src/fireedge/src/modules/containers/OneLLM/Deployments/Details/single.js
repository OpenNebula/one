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
import { Box, useTheme } from '@mui/material'
import {
  AlertNotification,
  DetailsDrawer,
  getLabelMenuButtonProps,
  InfoSlot,
  SummarySlot,
  TabSlot,
  StatusTag,
  Tag,
  ToggleGroup,
} from '@ComponentsModule'
import {
  canDeleteDeployment,
  getOneLlmDeploymentState,
  getLabelTags,
} from '@ModelsModule'
import { OneLlmAPI, useModalsApi } from '@FeaturesModule'
import { OneLlmDeployment } from '@ResourcesModule'
import { RESOURCE_NAMES, T } from '@ConstantsModule'
import {
  createActions,
  formatOdsError,
  getPermissionOctet,
  timeFromMilliseconds,
} from '@UtilsModule'
import {
  Trash,
  RefreshDouble,
  RefreshCircular,
  Cancel,
  Edit,
} from 'iconoir-react'

/**
 * @param {object} props - Selection, actions and close handler
 * @param {boolean} props.isOpen - Whether the drawer is open
 * @param {object} props.selectedData - Selected deployment
 * @param {object} props.availableActions - Enabled actions
 * @param {Function} props.handleClose - Close handler
 * @returns {*} Deployment single view
 */
export const SingleView = ({
  isOpen = false,
  selectedData = {},
  availableActions = {},
  handleClose,
}) => {
  const { palette } = useTheme()
  const { showModal } = useModalsApi()
  const [update, updating] = OneLlmAPI.useUpdateOneLlmDeploymentMutation()
  const { data, error, isLoading, refetch } =
    OneLlmAPI.useGetOneLlmDeploymentQuery(
      { id: selectedData.id },
      {
        skip: !isOpen || selectedData.id == null,
      }
    )
  const deployment =
    data?.id != null && String(data.id) === String(selectedData.id)
      ? data
      : selectedData
  const deploymentError = formatOdsError(deployment.error)
  const { open: confirmAction, isLoading: isRemoving } =
    OneLlmDeployment.Forms.useDeploymentConfirmation()
  const [changePermissions, { isLoading: isChangingPermissions }] =
    OneLlmAPI.useChangeOneLlmDeploymentPermissionsMutation()
  const [changeOwner, { isLoading: isChangingOwner }] =
    OneLlmAPI.useChangeOneLlmDeploymentOwnerMutation()
  const [changeGroup, { isLoading: isChangingGroup }] =
    OneLlmAPI.useChangeOneLlmDeploymentGroupMutation()
  const isDisabled =
    isLoading ||
    updating.isLoading ||
    isRemoving ||
    isChangingPermissions ||
    isChangingOwner ||
    isChangingGroup ||
    deployment.id == null

  const handleRename = (name) =>
    update({ id: deployment.id, template: { name } }).unwrap()

  const handleChangePermission = (permission) =>
    changePermissions({
      id: deployment.id,
      octet: getPermissionOctet(deployment.permissions, permission),
    }).unwrap()

  const handleChangeOwnership = ({ user, group }) => {
    if (user != null && String(user) !== '-1') {
      return changeOwner({
        id: deployment.id,
        owner_id: Number(user),
        ...(group != null &&
          String(group) !== '-1' && { group_id: Number(group) }),
      }).unwrap()
    }

    if (group != null && String(group) !== '-1') {
      return changeGroup({
        id: deployment.id,
        group_id: Number(group),
      }).unwrap()
    }
  }

  const { color: stateColor, name: stateName } =
    getOneLlmDeploymentState(deployment)
  const toggleOptions = [
    createActions({
      filters: { recover: false, ...availableActions },
      actions: [
        {
          accessor: 'recover',
          value: 'recover',
          title: T.Recover,
          tooltip: T.Recover,
          startIcon: <RefreshCircular width="16px" height="16px" />,
          isDisabled,
          onClick: () => confirmAction([deployment], 'recover', handleClose),
        },
      ],
    }),
    [
      getLabelMenuButtonProps({
        selectedRows: [deployment],
        resourceType: RESOURCE_NAMES.ONELLM_DEPLOYMENT,
        isDisabled,
      }),
      ...createActions({
        filters: { update_dialog: false, ...availableActions },
        actions: [
          {
            accessor: 'update_dialog',
            value: 'edit',
            'data-cy': 'action-update_dialog',
            tooltip: T.Update,
            startIcon: <Edit width="16px" height="16px" />,
            isDisabled,
            onClick: () =>
              showModal({
                dialogProps: {
                  title: T.Update,
                  dataCy: 'modal-edit-deployment',
                },
                form: OneLlmDeployment.Forms.EditForm({
                  initialValues: {
                    name: deployment.name,
                    description: deployment.description ?? '',
                  },
                }),
                onSubmit: async ({ name, description }) => {
                  try {
                    await update({
                      id: deployment.id,
                      template: { name, description },
                    }).unwrap()
                  } catch {
                    return false
                  }
                },
              }),
          },
        ],
      }),
      {
        startIcon: <RefreshDouble width="16px" height="16px" />,
        tooltip: T.Refresh,
        value: 'refresh',
        onClick: refetch,
        isDisabled,
      },
    ],
    [
      ...createActions({
        filters: {
          delete: false,
          ...availableActions,
        },
        actions: [
          {
            accessor: 'delete',
            value: 'delete',
            tooltip: T.Delete,
            startIcon: (
              <Trash
                width="16px"
                height="16px"
                style={{
                  color:
                    isDisabled || !canDeleteDeployment(deployment)
                      ? palette.text.disabled
                      : palette.icon.error,
                }}
              />
            ),
            isDestructive: true,
            isDisabled: isDisabled || !canDeleteDeployment(deployment),
            onClick: () => confirmAction([deployment], 'delete'),
            'data-cy': 'action-deployment-delete',
          },
        ],
      }),
      {
        startIcon: <Cancel width="16px" height="16px" />,
        tooltip: T.Close,
        value: 'close',
        onClick: handleClose,
      },
    ],
  ].filter(({ length }) => length > 0)

  return (
    <DetailsDrawer
      isOpen={isOpen}
      slots={[
        [
          InfoSlot,
          {
            isTitleEditable: true,
            onTitleChange: handleRename,
            isTitleEditDisabled: isDisabled,
            title: deployment.name,
            id: deployment.id,
            dataCy: 'onellm-deployment',
            tags: getLabelTags(deployment.LABELS),
            labels: [
              [T.Owner, deployment.uname],
              [T.Group, deployment.gname],
              [
                `${T.Created} ${
                  deployment.registration_time == null
                    ? '-'
                    : timeFromMilliseconds(
                        +deployment.registration_time
                      ).toRelative()
                }`,
              ],
            ],
            Toolbar: () => (
              <Box
                sx={(theme) => ({
                  display: 'flex',
                  gap: `${theme.scale[500]}px`,
                })}
              >
                <ToggleGroup size="medium" options={toggleOptions} />
              </Box>
            ),
          },
        ],
        [
          SummarySlot,
          {
            labels: [
              [
                <StatusTag
                  key="state"
                  statusColor={stateColor}
                  statusName={stateName}
                />,
                T.State,
              ],
              [
                deployment.engine?.type ? (
                  <Tag
                    key="engine"
                    title={deployment.engine.type}
                    status="default"
                  />
                ) : (
                  '-'
                ),
                T.Engine,
              ],
              [
                deployment.orchestrator?.type ? (
                  <Tag
                    key="orchestrator"
                    title={deployment.orchestrator.type}
                    status="default"
                  />
                ) : (
                  '-'
                ),
                T.Orchestrator,
              ],
            ],
          },
        ],
        ...(deploymentError
          ? [
              [
                AlertNotification,
                {
                  type: 'primary',
                  status: 'error',
                  description: String(deploymentError),
                  isDismissible: false,
                  style: { width: '100%', boxSizing: 'border-box' },
                },
                {
                  overflowY: 'visible',
                  '& > [role="alert"] .alert-content': {
                    alignItems: 'center',
                  },
                },
              ],
            ]
          : []),
        [
          TabSlot,
          {
            tabs: OneLlmDeployment.Tabs.Single,
            resourceId: OneLlmDeployment.RID,
            tabProps: {
              selected: deployment,
              loadError: error,
              handleChangePermission,
              handleChangeOwnership,
              isActionsDisabled: isDisabled,
            },
          },
        ],
      ]}
    />
  )
}

SingleView.propTypes = {
  isOpen: PropTypes.bool,
  selectedData: PropTypes.object,
  availableActions: PropTypes.object,
  handleClose: PropTypes.func,
}
