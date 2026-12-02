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

import {
  DetailsDrawer,
  getLabelMenuButtonProps,
  InfoSlot,
  SummarySlot,
  TabSlot,
  ResourceActionConfirmation,
} from '@ComponentsModule'

import { Component, useEffect, useMemo } from 'react'
import { timeFromMilliseconds, getPermissionOctet } from '@UtilsModule'
import { ServiceTemplate } from '@ResourcesModule'
import { getLabelTags } from '@ModelsModule'
import { T, PATH, RESOURCE_NAMES } from '@ConstantsModule'
import { Box, useTheme } from '@mui/material'
import PropTypes from 'prop-types'
import { ResourceLinkActions } from '@modules/containers/ResourceSingleView/LinkActions'
import {
  RefreshDouble,
  Edit,
  KeyframesCouple as CloneIcon,
  Cancel,
  Trash,
  Play,
} from 'iconoir-react'
import { useHistory } from 'react-router'
import {
  VmTemplateAPI,
  ServiceTemplateAPI,
  useModalsApi,
} from '@FeaturesModule'

/**
 * @param {object} root0 - Params
 * @param {boolean} root0.isOpen - Is isOpen
 * @param {object} root0.selectedTemplate - Selected VM template
 * @param {Function} root0.handleClose - Handle close
 * @param {Array} root0.actions - Available actions
 * @param {Array} [root0.placeholderSlots] - Loading or error slots
 * @param {object} [root0.linkedDetail] - Query for the linked resource
 * @returns {Component} - Single view details drawer
 */
export const SingleView = ({
  isOpen = false,
  placeholderSlots,
  linkedDetail,
  selectedTemplate = {},
  handleClose,
  actions,
}) => {
  const history = useHistory()
  const { palette } = useTheme()
  const { showModal } = useModalsApi()

  useEffect(() => {
    import('@modules/containers/VmTemplates/Details')
  }, [])

  const { data: vmTemplates = [], isFetching: isLoadingVMTemplates } =
    VmTemplateAPI.useGetTemplatesQuery()

  const [fetchDetail, { isFetching: isRefreshingTemplate }] =
    ServiceTemplateAPI.useLazyGetServiceTemplateQuery()
  const refreshTemplate = (...args) =>
    linkedDetail?.refetch() ?? fetchDetail(...args)
  const [rename, { isLoading: isRenaming }] =
    ServiceTemplateAPI.useRenameServiceTemplateMutation()
  const [remove, { isLoading: isRemoving }] =
    ServiceTemplateAPI.useRemoveServiceTemplateMutation()
  const [clone, { isLoading: isCloning }] =
    ServiceTemplateAPI.useCloneServiceTemplateMutation()
  const [changePermissions, { isLoading: isChangingPermissions }] =
    ServiceTemplateAPI.useChangeServiceTemplatePermissionsMutation()
  const [changeOwnership, { isLoading: isChangingOwnership }] =
    ServiceTemplateAPI.useChangeServiceTemplateOwnershipMutation()

  const handleOpenCloneForm = () =>
    showModal({
      name: T.Clone,
      dialogProps: {
        title: T.Clone,
        dataCy: 'modal-clone',
      },
      onSubmit: async (cloneData) =>
        await clone({ id: selectedTemplate?.ID, ...cloneData }),
      form: ServiceTemplate.Forms.CloneForm({
        stepProps: {},
        initialValues: {
          name: `Copy of ${selectedTemplate?.NAME}`,
        },
      }),
    })

  const handleOpenDeleteForm = () =>
    showModal({
      isConfirmDialog: true,
      dialogProps: {
        title: `${T.Delete} ${T.ServiceTemplate}`,
        dataCy: 'modal-delete',
        description: (
          <ResourceActionConfirmation
            description={T['resource.delete.confirmation']}
            resources={selectedTemplate}
            resourceType={T.ServiceTemplates}
          />
        ),
        confirmLabel: T.Delete,
        actionsProps: {
          confirm: {
            isDestructive: true,
          },
        },
      },
      onSubmit: async () => {
        await remove({ id: selectedTemplate?.ID })
        handleClose()
      },
    })

  const handleInstantiate = () =>
    history.push(PATH.TEMPLATE.SERVICES.INSTANTIATE, selectedTemplate)

  const handleEdit = () => {
    history.push(PATH.TEMPLATE.SERVICES.CREATE, selectedTemplate)
  }

  const handleRename = async (newName) => {
    await rename({ id: selectedTemplate?.ID, name: newName })
  }

  const handleChangePermission = async (newPermission) => {
    const octet = getPermissionOctet(
      selectedTemplate?.PERMISSIONS,
      newPermission
    )
    if (octet === undefined) return

    await changePermissions({
      id: selectedTemplate?.ID,
      octet,
    })

    await refreshTemplate({ id: selectedTemplate?.ID })
  }

  const handleChangeOwnership = async (newOwnership) => {
    await changeOwnership({ id: selectedTemplate?.ID, ...newOwnership })
    await refreshTemplate({ id: selectedTemplate?.ID })
  }

  const isActionsDisabled =
    isLoadingVMTemplates ||
    isCloning ||
    isRenaming ||
    isRemoving ||
    isRefreshingTemplate ||
    isChangingOwnership ||
    isChangingPermissions

  const vmTemplateIdMap = useMemo(
    () => Object.fromEntries(vmTemplates.map((t) => [String(t.ID), t])),
    [vmTemplates]
  )

  return (
    <DetailsDrawer
      isOpen={isOpen}
      placeholderSlots={placeholderSlots}
      slots={[
        [
          InfoSlot,
          {
            dataCy: 'service-template-info',
            isTitleEditable: true,
            onTitleChange: handleRename,
            isTitleEditDisabled: isRenaming,
            title: selectedTemplate?.NAME,
            id: selectedTemplate?.ID,
            tags: getLabelTags(selectedTemplate?.LABELS),
            labels: [
              [T.Owner, selectedTemplate?.UNAME],
              [T.Group, selectedTemplate?.GNAME],
              [
                `${T.Registered} ${timeFromMilliseconds(
                  +selectedTemplate?.TEMPLATE?.BODY?.registration_time
                ).toRelative()}`,
              ],
            ],
            Toolbar: () => (
              <Box
                sx={(theme) => ({
                  display: 'flex',
                  flexDirection: 'row',
                  gap: `${theme.scale[500]}px`,
                })}
              >
                <ResourceLinkActions
                  resource={RESOURCE_NAMES.SERVICE_TEMPLATE}
                  id={selectedTemplate?.ID}
                  isOpen={isOpen}
                  size="medium"
                  options={[
                    [
                      {
                        startIcon: <Play width="16px" height="16px" />,
                        onClick: handleInstantiate,
                        value: 'instantiate',
                        'data-cy': 'action-instantiate_dialog',
                        isDisabled: isActionsDisabled,
                        tooltip: T.Instantiate,
                      },
                      {
                        startIcon: <CloneIcon width="16px" height="16px" />,
                        onClick: handleOpenCloneForm,
                        value: 'clone',
                        'data-cy': 'action-clone',
                        isDisabled: isActionsDisabled,
                        tooltip: T.Clone,
                      },
                    ],
                    [
                      {
                        ...getLabelMenuButtonProps({
                          selectedRows: [selectedTemplate],
                          resourceType: RESOURCE_NAMES.SERVICE_TEMPLATE,
                          isDisabled: isActionsDisabled,
                        }),
                      },
                      {
                        startIcon: <Edit width="16px" height="16px" />,
                        onClick: handleEdit,
                        value: 'edit',
                        'data-cy': 'action-update_dialog',
                        isDisabled: isActionsDisabled,
                        tooltip: T.Edit,
                      },
                      {
                        startIcon: <RefreshDouble width="16px" height="16px" />,
                        onClick: () =>
                          refreshTemplate({ id: selectedTemplate?.ID }),
                        value: 'refresh',
                        'data-cy': 'action-refresh',
                        isDisabled: isActionsDisabled,
                        tooltip: T.Refresh,
                      },
                    ],

                    [
                      {
                        startIcon: (
                          <Trash
                            width="16px"
                            height="16px"
                            style={{
                              color: isActionsDisabled
                                ? palette.text.disabled
                                : palette.icon.error,
                            }}
                          />
                        ),
                        onClick: handleOpenDeleteForm,
                        value: 'delete',
                        'data-cy': 'action-delete',
                        isDisabled: isActionsDisabled,
                        tooltip: T.Delete,
                      },
                      {
                        startIcon: <Cancel width="16px" height="16px" />,
                        onClick: handleClose,
                        value: 'close',
                        'data-cy': 'action-close',
                        tooltip: T.Close,
                      },
                    ],
                  ]}
                />
              </Box>
            ),
          },
        ],
        [
          SummarySlot,
          {
            labels: [
              [
                [].concat(selectedTemplate?.TEMPLATE?.BODY?.roles)?.length ?? 0,
                T.Roles,
              ],

              [
                Object?.keys(selectedTemplate?.TEMPLATE?.BODY?.networks ?? {})
                  ?.length ?? 0,
                T.Networks,
              ],
            ]?.filter(([value]) => value !== undefined),
          },
        ],
        [
          TabSlot,
          {
            tabs: ServiceTemplate.Tabs.Single,
            resourceId: ServiceTemplate.RID,
            tabProps: {
              selected: selectedTemplate,
              handleChangeOwnership,
              handleChangePermission,
              vmTemplateIdMap,
              isActionsDisabled,
            },
          },
        ],
      ]}
    />
  )
}

SingleView.displayName = 'SingleView'

SingleView.propTypes = {
  isOpen: PropTypes.bool,
  placeholderSlots: PropTypes.array,
  linkedDetail: PropTypes.object,
  selectedTemplate: PropTypes.object,
  handleClose: PropTypes.func,
  actions: PropTypes.array,
}
