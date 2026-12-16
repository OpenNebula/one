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
  InfoSlot,
  SummarySlot,
  TabSlot,
  ButtonGroup,
  MenuButton,
  StatusTag,
  TagList,
  AlertNotification,
  getLabelMenuButtonProps,
} from '@ComponentsModule'
import { useModalsApi, VmAPI, ImageAPI, useGeneral } from '@FeaturesModule'
import { useClipboard } from '@HooksModule'
import { Component, useMemo, useState } from 'react'
import {
  PATH,
  RESOURCE_NAMES,
  T,
  UNITS,
  STATIC_FILES_URL,
  DEFAULT_TEMPLATE_LOGO,
  VM_ACTION_ENUM,
} from '@ConstantsModule'
import { useHistory } from 'react-router-dom'
import { Box, useTheme } from '@mui/material'
import PropTypes from 'prop-types'
import { ResourceLinkActions } from '@modules/containers/ResourceSingleView/LinkActions'
import {
  Lock,
  NoLock,
  RefreshDouble,
  Cancel,
  Trash,
  Cart,
  SaveFloppyDisk,
  Check as CopiedIcon,
  Copy as CopyIcon,
} from 'iconoir-react'
import {
  getBackupList,
  getDiskSize,
  getIpAddresses,
  getVirtualMachineState,
  getVmHostname,
  getVmClusterId,
  getLabelTags,
} from '@ModelsModule'

import { cloneObject, jsonToXml, formatDisplaySize, set } from '@UtilsModule'
import { VirtualMachine } from '@ResourcesModule'
import { getIpSummaryStyles } from '@modules/containers/VirtualMachines/Details/styles'

const VmTabSlot = ({ navigation, ...props }) => (
  <TabSlot key={navigation.revision} defaultTab={navigation.tab} {...props} />
)

VmTabSlot.propTypes = { navigation: PropTypes.object.isRequired }
VmTabSlot.displayName = 'TabSlot'

const VmErrorAlert = ({ message, isDismissible, onDismiss }) => (
  <AlertNotification
    type="primary"
    status="error"
    description={String(message)}
    isDismissible={isDismissible}
    onDismiss={onDismiss}
    style={{ width: '100%', boxSizing: 'border-box' }}
  />
)

VmErrorAlert.propTypes = {
  message: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  isDismissible: PropTypes.bool,
  onDismiss: PropTypes.func,
}

/**
 * @param {object} root0 - Params
 * @param {boolean} root0.isOpen - Is isOpen
 * @param {object} root0.selectedVm - Selected VM group
 * @param {Function} root0.handleClose - Handle close
 * @param {object} root0.viewConfig - View config
 * @param {Array} [root0.placeholderSlots] - Loading or error slots
 * @param {object} [root0.linkedDetail] - Query for the linked resource
 * @returns {Component} - Single view details drawer
 */
export const SingleView = ({
  isOpen = false,
  placeholderSlots,
  linkedDetail,
  selectedVm = {},
  handleClose,
  viewConfig = {},
}) => {
  const [snapshotNavigation, setSnapshotNavigation] = useState({ revision: 0 })
  const openDiskSnapshots = (diskId) =>
    setSnapshotNavigation((previous) => ({
      revision: previous.revision + 1,
      tab: 'snapshot',
      diskId,
    }))
  const { zone, defaultZone } = useGeneral()
  const { copy, isCopied } = useClipboard()
  const history = useHistory()
  const vmId = selectedVm?.ID
  const hostName = getVmHostname(selectedVm)
  const { palette } = useTheme()
  const { showModal } = useModalsApi()
  const {
    data: fetchedVm,
    isFetching: isFetchingVm,
    refetch: refetchVm,
  } = VmAPI.useGetVmQuery(
    { id: vmId, extended: true },
    { skip: !vmId || Boolean(linkedDetail), refetchOnMountOrArgChange: true }
  )
  const extendedVmData = linkedDetail ? selectedVm : fetchedVm
  const isLoadingExtended = linkedDetail?.isFetching ?? isFetchingVm
  const refreshVm = linkedDetail?.refetch ?? refetchVm
  const vmData = extendedVmData ?? selectedVm
  const isCurrentVmData = extendedVmData?.ID === vmId
  const vmLogo =
    (isCurrentVmData &&
      (extendedVmData?.USER_TEMPLATE?.LOGO ||
        extendedVmData?.USER_TEMPLATE?.USER_TEMPLATE?.LOGO ||
        extendedVmData?.TEMPLATE?.LOGO)) ||
    DEFAULT_TEMPLATE_LOGO
  const vmState = getVirtualMachineState(vmData)
  const vmIps = getIpAddresses(vmData)
  const vmLabelTags = useMemo(() => getLabelTags(vmData?.LABELS), [vmData])
  const clusterId = getVmClusterId(vmData)
  const vmBackupIds = useMemo(() => getBackupList(vmData), [vmData])
  const {
    data: backupPool = [],
    isFetching: isFetchingBackups,
    refetch: refreshBackups,
  } = ImageAPI.useGetBackupsQuery(undefined, { skip: !vmId })
  const backups = useMemo(
    () =>
      backupPool
        ?.filter(({ ID } = {}) => vmBackupIds?.includes(ID))
        ?.filter(Boolean) ?? [],
    [backupPool, vmBackupIds]
  )

  const { actions, isLoading: isPerformingAction } =
    VirtualMachine.Actions.useActions({
      context:
        (fn) =>
        (params = {}) =>
          fn?.({ id: vmId, ...params }),
    })

  const generalOptions = VirtualMachine.Actions.Utils.generateMenuOptions({
    keys: VirtualMachine.Actions.Groups.General,
    actions,
    vm: selectedVm,
    formContext: vmData,
    viewConfig,
    showModal,
  })

  const stateOptions = VirtualMachine.Actions.Utils.generateMenuOptions({
    keys: VirtualMachine.Actions.Groups.State,
    actions,
    vm: selectedVm,
    viewConfig,
    showModal,
  })

  const [saveAsTemplateAction, createAppAction] =
    VirtualMachine.Actions.Utils.generateMenuOptions({
      keys: [VM_ACTION_ENUM.SAVE_AS_TEMPLATE, VM_ACTION_ENUM.CREATE_APP_DIALOG],
      actions,
      vm: selectedVm,
      formContext: vmData,
      viewConfig,
      showModal,
    })

  const [
    { title: _unlockTitle, ...unlockAction },
    { title: _lockTitle, ...lockAction },
  ] = VirtualMachine.Actions.Utils.generateMenuOptions({
    keys: [VM_ACTION_ENUM.UNLOCK, VM_ACTION_ENUM.LOCK],
    actions,
    vm: selectedVm,
    viewConfig,
    showModal,
  })

  const terminateActions = VirtualMachine.Actions.Utils.generateMenuOptions({
    keys: [VM_ACTION_ENUM.TERMINATE, VM_ACTION_ENUM.TERMINATE_HARD],
    actions,
    vm: selectedVm,
    viewConfig,
    showModal: (modalProps) =>
      showModal({
        ...modalProps,
        onSubmit: async (...args) => {
          handleClose?.()
          await modalProps?.onSubmit?.(...args)
        },
      }),
  })

  const consoleOptions = useMemo(
    () =>
      VirtualMachine.Actions.Utils.generateConsoleOptions({
        vm: selectedVm,
        viewConfig,
        zone,
        defaultZone,
      }),
    [selectedVm, viewConfig, zone, defaultZone]
  )

  const {
    [VM_ACTION_ENUM.RENAME]: renameAction,
    [VM_ACTION_ENUM.UPDATE_USER_TEMPLATE]: updateUserTemplateAction,
    [VM_ACTION_ENUM.CHANGE_MODE]: changePermissionsAction,
    [VM_ACTION_ENUM.CHANGE_OWNER]: changeOwnerAction,
  } = actions

  const handleRename = async (newName) => {
    await renameAction?.mutate({ name: newName })
  }

  const handleCreateApp = () => {
    history.push(PATH.STORAGE.MARKETPLACE_APPS.CREATE, [
      RESOURCE_NAMES.VM,
      vmData,
    ])
  }

  const handleChangePermission = async (newPermission) => {
    await changePermissionsAction.mutate({ ...newPermission })
  }

  const handleChangeOwnership = async (newOwnership) => {
    await changeOwnerAction.mutate({ ...newOwnership })
  }

  const attributes = useMemo(
    () =>
      Object.entries(extendedVmData?.USER_TEMPLATE ?? {})?.map(
        ([key, value]) => ({
          key,
          value,
        })
      ),
    [extendedVmData]
  )

  const handleDeleteAttribute = async (index) => {
    const newAttributes = Object.fromEntries(
      attributes
        ?.filter((_, idx) => index !== idx)
        ?.map(({ key, value }) => [key, value])
    )

    await updateUserTemplateAction.mutate({
      replace: 0,
      template: jsonToXml(newAttributes),
    })
  }

  const handleEditAttribute = async ({ path, value }) => {
    if (!path) return

    const newAttributes = cloneObject(
      extendedVmData?.USER_TEMPLATE ?? selectedVm?.USER_TEMPLATE ?? {}
    )

    set(newAttributes, path, value)

    await updateUserTemplateAction.mutate({
      replace: 0,
      template: jsonToXml(newAttributes),
    })
  }

  const handleAddAttribute = async (newEntry) => {
    const newAttributes = Object.fromEntries(
      [newEntry]?.concat(attributes)?.map(({ key, value }) => [key, value])
    )

    await updateUserTemplateAction.mutate({
      replace: 1,
      template: jsonToXml(newAttributes),
    })
  }

  const userTemplate =
    extendedVmData?.USER_TEMPLATE ?? selectedVm?.USER_TEMPLATE ?? {}
  const vmError = userTemplate?.ERROR

  const handleDismissVmError = async () => {
    if (!vmId || !vmError) return false

    const templateWithoutError = { ...userTemplate }
    delete templateWithoutError.ERROR

    const result = await updateUserTemplateAction.mutate({
      replace: 0,
      template: jsonToXml(templateWithoutError),
    })

    if (result?.error) return false

    await refreshVm()
  }

  const handleRefresh = async () => {
    await Promise.all([
      refreshVm(),
      vmId && refreshBackups ? refreshBackups() : undefined,
    ])
  }

  const vmIsLocked = Object.hasOwn(selectedVm, 'LOCK')

  const isActionsDisabled = isPerformingAction || isLoadingExtended

  return (
    <DetailsDrawer
      isOpen={isOpen}
      placeholderSlots={placeholderSlots}
      isLoading={isLoadingExtended}
      slots={[
        [
          InfoSlot,
          {
            isTitleEditable: true,
            onTitleChange: handleRename,
            isTitleEditDisabled: isPerformingAction,
            dataCy: 'vm-info',
            icon: `${STATIC_FILES_URL}/${vmLogo}`,
            title: selectedVm?.NAME,
            id: vmId,
            labels: [
              [T.Owner, selectedVm?.UNAME],
              [T.Group, selectedVm?.GNAME],
              [T.Host, hostName],
            ],
            tags: vmLabelTags,
            Toolbar: () => (
              <Box
                sx={(theme) => ({
                  display: 'flex',
                  flexDirection: 'row',
                  gap: `${theme.scale[500]}px`,
                })}
              >
                <MenuButton
                  dataCy="action-vm-console"
                  placeholder={T.Console}
                  options={[consoleOptions]}
                  compactable
                />

                <MenuButton
                  dataCy="action-vm-host"
                  placeholder={T.VMActions}
                  options={[generalOptions]}
                  compactable
                />

                <MenuButton
                  dataCy="action-vm-manage"
                  placeholder={T.VMState}
                  options={[stateOptions]}
                  compactable
                />

                <ButtonGroup
                  selected={[vmIsLocked ? 'lock' : 'unlock']}
                  buttons={[
                    {
                      value: 'lock',
                      startIcon: <Lock width="16px" height="16px" />,
                      isDisabled: isActionsDisabled,
                      ...lockAction,
                      tooltip: T.Lock,
                    },
                    {
                      value: 'unlock',
                      startIcon: <NoLock width="16px" height="16px" />,
                      isDisabled: isActionsDisabled,
                      ...unlockAction,
                      tooltip: T.Unlock,
                    },
                  ]}
                />
                <ResourceLinkActions
                  resource={RESOURCE_NAMES.VM}
                  id={vmId}
                  isOpen={isOpen}
                  size="medium"
                  options={[
                    [
                      {
                        startIcon: (
                          <SaveFloppyDisk width="16px" height="16px" />
                        ),
                        onClick: saveAsTemplateAction?.onClick,
                        value: 'save-as-template',
                        tooltip: T.SaveAsTemplate,
                        isDisabled:
                          isActionsDisabled || saveAsTemplateAction?.isDisabled,
                        compactable: true,
                      },
                      {
                        startIcon: <Cart width="16px" height="16px" />,
                        onClick: handleCreateApp,
                        value: 'create-app',
                        tooltip: T.CreateApp,
                        isDisabled:
                          isActionsDisabled || createAppAction?.isDisabled,
                        compactable: true,
                      },
                    ],
                    [
                      {
                        ...getLabelMenuButtonProps({
                          selectedRows: [selectedVm],
                          resourceType: RESOURCE_NAMES.VM,
                          isDisabled: !vmId || isActionsDisabled,
                        }),
                        compactable: true,
                      },
                      {
                        startIcon: <RefreshDouble width="16px" height="16px" />,
                        onClick: handleRefresh,
                        value: 'refresh',
                        dataCy: 'action-refresh',
                        tooltip: T.Refresh,
                        isDisabled: isActionsDisabled,
                        compactable: true,
                      },
                    ],
                    [
                      {
                        value: 'delete',
                        iconOnly: (
                          <Trash
                            width="16px"
                            height="16px"
                            style={{
                              color:
                                vmIsLocked || isActionsDisabled
                                  ? palette.text.disabled
                                  : palette.icon.error,
                            }}
                          />
                        ),
                        options: [terminateActions],
                        placeholder: T.Delete,
                        isDisabled: vmIsLocked || isActionsDisabled,
                      },
                      {
                        value: 'compact-overflow',
                        compactToolbarOverflow: true,
                        isDisabled: isActionsDisabled,
                      },
                      {
                        startIcon: <Cancel width="16px" height="16px" />,
                        onClick: handleClose,
                        value: 'close',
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
                <StatusTag
                  key="state"
                  statusColor={vmState?.color}
                  statusName={vmState?.name ?? T.Unknown}
                />,
                T.State,
              ],
              [hostName ?? T.Unknown, T.Hostname],
              [
                `${selectedVm?.TEMPLATE?.CPU || '-'}/${
                  selectedVm?.TEMPLATE?.VCPU || selectedVm?.TEMPLATE?.CPU || '-'
                }`,
                `${T.CPU}/${T.VCPU}`,
              ],

              [
                formatDisplaySize(selectedVm?.TEMPLATE?.MEMORY ?? 0, UNITS.MB),
                T.Memory,
              ],

              [
                formatDisplaySize(getDiskSize(selectedVm), UNITS.MB),
                `${T.Disk} ${T.Total}`,
              ],
              [
                vmIps.length ? (
                  <Box key="ips" sx={getIpSummaryStyles}>
                    <TagList
                      max={1}
                      tags={vmIps.map((ip) => ({
                        title: ip,
                        endIcon: isCopied(ip) ? <CopiedIcon /> : <CopyIcon />,
                        onClick: () => copy(ip),
                      }))}
                    />
                  </Box>
                ) : (
                  '-'
                ),
                T.ip,
              ],
            ]?.filter(([value]) => value != null),
          },
        ],
        ...(vmError
          ? [
              [
                VmErrorAlert,
                {
                  message: vmError,
                  isDismissible: !isActionsDisabled,
                  onDismiss: handleDismissVmError,
                },
                { overflowY: 'visible' },
              ],
            ]
          : []),
        [
          VmTabSlot,
          {
            tabs: VirtualMachine.Tabs.Single,
            resourceId: VirtualMachine.RID,
            navigation: snapshotNavigation,
            tabProps: {
              selectedVm,
              openDiskSnapshots,
              snapshotDiskId: snapshotNavigation.diskId,
              snapshotConfig: viewConfig?.['info-tabs']?.snapshot,
              extendedVmData,
              clusterId,
              attributes,
              backups,
              isFetchingBackups,
              isLoadingExtended,
              refreshVm,
              handleChangeOwnership,
              handleChangePermission,
              handleDeleteAttribute,
              handleEditAttribute,
              handleAddAttribute,
              vmIsLocked,
              isActionsDisabled,
            },
          },
          { flex: '1 1 0' },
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
  selectedVm: PropTypes.object,
  handleClose: PropTypes.func,
  actions: PropTypes.array,
  states: PropTypes.array,
  viewConfig: PropTypes.object,
}
