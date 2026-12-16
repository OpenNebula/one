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
  DetailsDrawer,
  getLabelMenuButtonProps,
  InfoSlot,
  SummarySlot,
  TabSlot,
  Tag,
  ToggleGroup,
} from '@ComponentsModule'
import { OneLlmAPI, useModalsApi } from '@FeaturesModule'
import { OneLlmModel } from '@ResourcesModule'
import { RESOURCE_NAMES, T } from '@ConstantsModule'
import { getLabelTags } from '@ModelsModule'
import {
  createActions,
  getPermissionOctet,
  formatDisplaySize,
  timeFromMilliseconds,
} from '@UtilsModule'
import { Trash, RefreshDouble, Cancel, Edit } from 'iconoir-react'

/**
 * @param {object} props - Selection, actions and close handler
 * @param {boolean} props.isOpen - Whether the drawer is open
 * @param {object} props.selectedData - Selected model
 * @param {object} props.availableActions - Enabled actions
 * @param {Function} props.handleClose - Close handler
 * @returns {*} Model single view
 */
export const SingleView = ({
  isOpen = false,
  selectedData = {},
  availableActions = {},
  handleClose,
}) => {
  const { palette } = useTheme()
  const { showModal } = useModalsApi()
  const [update, updating] = OneLlmAPI.useUpdateOneLlmModelMutation()
  const { data, isFetching, refetch } = OneLlmAPI.useGetOneLlmModelQuery(
    { id: selectedData.id },
    { skip: !isOpen || selectedData.id == null }
  )
  const model =
    data?.id != null && String(data.id) === String(selectedData.id)
      ? data
      : selectedData
  const { open: confirmDelete, isLoading: isRemoving } =
    OneLlmModel.Forms.useDeleteModelConfirmation()
  const [changePermissions, { isLoading: isChangingPermissions }] =
    OneLlmAPI.useChangeOneLlmModelPermissionsMutation()
  const [changeOwner, { isLoading: isChangingOwner }] =
    OneLlmAPI.useChangeOneLlmModelOwnerMutation()
  const [changeGroup, { isLoading: isChangingGroup }] =
    OneLlmAPI.useChangeOneLlmModelGroupMutation()
  const isDisabled =
    isFetching ||
    updating.isLoading ||
    isRemoving ||
    isChangingPermissions ||
    isChangingOwner ||
    isChangingGroup ||
    model.id == null

  const handleRename = (name) =>
    update({ id: model.id, template: { name } }).unwrap()

  const handleChangePermission = (permission) =>
    changePermissions({
      id: model.id,
      octet: getPermissionOctet(model.permissions, permission),
    }).unwrap()

  const handleChangeOwnership = ({ user, group }) => {
    if (user != null && String(user) !== '-1') {
      return changeOwner({
        id: model.id,
        owner_id: Number(user),
        ...(group != null &&
          String(group) !== '-1' && { group_id: Number(group) }),
      }).unwrap()
    }

    if (group != null && String(group) !== '-1') {
      return changeGroup({ id: model.id, group_id: Number(group) }).unwrap()
    }
  }

  const toggleOptions = [
    [
      getLabelMenuButtonProps({
        selectedRows: [model],
        resourceType: RESOURCE_NAMES.ONELLM_MODEL,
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
                dialogProps: { title: T.Update, dataCy: 'modal-edit-model' },
                form: OneLlmModel.Forms.EditForm({
                  initialValues: {
                    name: model.name,
                    description: model.description ?? '',
                  },
                }),
                onSubmit: async ({ name, description }) => {
                  try {
                    await update({
                      id: model.id,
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
        filters: { delete: false, ...availableActions },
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
                  color: isDisabled
                    ? palette.text.disabled
                    : palette.icon.error,
                }}
              />
            ),
            isDestructive: true,
            isDisabled,
            onClick: () => confirmDelete([model], handleClose),
            'data-cy': 'action-model-delete',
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
  ]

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
            title: model.name,
            id: model.id,
            dataCy: 'onellm-model',
            tags: getLabelTags(model.LABELS),
            labels: [
              [T.Owner, model.uname],
              [T.Group, model.gname],
              [
                `${T.Registered} ${
                  model.registration_time == null
                    ? '-'
                    : timeFromMilliseconds(
                        +model.registration_time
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
                model.source?.type ? (
                  <Tag
                    key="source"
                    title={model.source.type}
                    status="default"
                  />
                ) : (
                  '-'
                ),
                T.Source,
              ],
              ...(model.publisher
                ? [
                    [
                      <Tag
                        key="publisher"
                        title={model.publisher}
                        status="default"
                      />,
                      T.Publisher,
                    ],
                  ]
                : []),
              [model.source?.reference ?? '-', T.Repository],
              [
                model.source?.size == null
                  ? '-'
                  : formatDisplaySize(model.source.size, 'B'),
                T.Size,
              ],
            ],
          },
        ],
        [
          TabSlot,
          {
            tabs: OneLlmModel.Tabs.Single,
            resourceId: OneLlmModel.RID,
            tabProps: {
              selected: model,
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
