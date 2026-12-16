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

import { T, TEXT_VARIANTS, VM_ACTION_ENUM, VM_ACTIONS } from '@ConstantsModule'
import { MenuButton, Table, Text } from '@ComponentsModule'
import { Box, Link } from '@mui/material'
import { isVmAvailableAction, vmdisksTable } from '@ModelsModule'
import { useTranslation } from '@ProvidersModule'
import { stringToBoolean } from '@UtilsModule'
import { useGeneralApi, useModalsApi } from '@FeaturesModule'
import * as VirtualMachine from '@modules/resources/VirtualMachine'
import {
  SNAPSHOT_TYPE,
  SnapshotCreateDialog,
} from '@modules/resources/VirtualMachine/Tabs/Snapshot/SnapshotCreateDialog'
import { getStyles } from '@modules/resources/VirtualMachine/Tabs/Storage/styles'
import Graphs from '@modules/resources/VirtualMachine/Tabs/Storage/graphs'
import {
  Camera,
  Expand,
  HardDrive,
  MinusCircle,
  MoreVert,
  SaveFloppyDisk,
} from 'iconoir-react'
import PropTypes from 'prop-types'
import { Component, useState } from 'react'

const isImageDisk = (disk) => disk?.IMAGE_ID !== undefined
const isContextDisk = (disk) => stringToBoolean(disk?.IS_CONTEXT)
const getDiskSnapshots = (disk) =>
  [].concat(disk?.SNAPSHOTS ?? []).filter(Boolean)
const diskActionIcons = {
  [VM_ACTION_ENUM.DISK_SAVEAS]: <SaveFloppyDisk />,
  [VM_ACTION_ENUM.RESIZE_DISK]: <Expand />,
  [VM_ACTION_ENUM.DETACH_DISK]: <MinusCircle />,
}
const menuGroupHeader = (title) => ({
  renderContent: (
    <Box role="presentation" sx={{ px: 1.5, py: 0.75 }}>
      <Text value={title} variant={TEXT_VARIANTS.CAPTION} />
    </Box>
  ),
})

const getAttachDiskOptions = ({
  actions,
  config,
  selectedVm,
  showModal,
  onSuccess,
}) =>
  [VM_ACTION_ENUM.ATTACH_DISK_VOLATILE, VM_ACTION_ENUM.ATTACH_DISK_IMAGE].map(
    (eACTION) => {
      const action = actions?.[eACTION]
      const actionType = VM_ACTIONS?.[eACTION]
      const title = T?.[eACTION]

      return {
        eACTION,
        dataCy: actionType ? `action-${actionType}` : undefined,
        title,
        tooltip: action?.tooltip ?? title,
        isDisabled:
          action?.isDisabled ||
          !config?.actions?.[actionType] ||
          !isVmAvailableAction(actionType, selectedVm),
        onClick: () =>
          showModal({
            name: title,
            isFormDialog: true,
            dialogProps: {
              title,
              dataCy: `modal-${actionType}`,
              steps: action?.form,
            },
            onSubmit: async (formData) => {
              const result = await action?.mutate?.(formData)
              if (result?.error) return false
              action?.success && onSuccess?.(action.success)

              return result
            },
          }),
      }
    }
  )

/**
 * @param {object} root0 - Params
 * @param {object} root0.data - Tab specific data
 * @param {object} root0.config - Tab view configuration
 * @returns {Component} - VM storage tab
 */
export const Storage = ({ data, config }) => {
  const { showModal } = useModalsApi()
  const { enqueueSuccess } = useGeneralApi()
  const { translate } = useTranslation()
  const { selectedVm, openDiskSnapshots, snapshotConfig } = data || {}
  const [snapshotDisk, setSnapshotDisk] = useState()
  const handleActionSuccess = (message) =>
    message && enqueueSuccess(message, [selectedVm?.ID])
  const { actions, isLoading: isPerformingAction } =
    VirtualMachine.Actions.useActions({
      context:
        (fn) =>
        (params = {}) =>
          fn?.({ id: selectedVm?.ID, ...params }),
    })
  const { data: disks = [], isFetching: isFetchingDisks } =
    vmdisksTable.useData({ id: selectedVm?.ID }, { skip: !selectedVm?.ID })
  const canViewSnapshots = snapshotConfig?.enabled === true
  const diskSnapshotAction = VM_ACTIONS.SNAPSHOT_DISK_CREATE
  const createConfig = {
    ...config,
    actions: {
      ...config?.actions,
      [VM_ACTIONS.SNAPSHOT_CREATE]: Boolean(
        snapshotConfig?.enabled &&
          snapshotConfig?.actions?.[VM_ACTIONS.SNAPSHOT_CREATE]
      ),
      [diskSnapshotAction]: Boolean(
        config?.actions?.[diskSnapshotAction] &&
          snapshotConfig?.actions?.[diskSnapshotAction]
      ),
    },
  }
  const columns = [
    { header: T.ID, id: 'id', accessorKey: 'DISK_ID', grow: false },
    {
      header: T.Disk,
      id: 'disk',
      cell: ({ row }) =>
        isContextDisk(row.original)
          ? T.Context
          : `${T.Disk} ${row.original?.DISK_ID ?? '-'}`,
    },
    {
      header: T.Type,
      id: 'type',
      cell: ({ row }) =>
        isContextDisk(row.original)
          ? T.Context
          : isImageDisk(row.original)
          ? T.ImageDisk
          : T.VolatileDisk,
    },
    {
      header: T.Snapshots,
      id: 'snapshots',
      cell: ({ row }) => {
        const disk = row.original
        const count = getDiskSnapshots(disk).length
        if (!count) return null

        const label = `${count} ${translate(T.Snapshots).toLowerCase()}`

        return canViewSnapshots && !isContextDisk(disk) ? (
          <Link
            component="button"
            type="button"
            data-cy={`disk-snapshot-link-${disk?.DISK_ID}`}
            onClick={() => openDiskSnapshots?.(disk?.DISK_ID)}
            sx={{ color: 'text.action', cursor: 'pointer' }}
          >
            {label}
          </Link>
        ) : (
          <Text value={label} />
        )
      },
    },
    {
      header: '',
      id: 'actions',
      grow: false,
      cell: ({ row }) => {
        const disk = row.original
        if (isContextDisk(disk)) return null

        const [createOption] = VirtualMachine.Actions.Utils.generateMenuOptions(
          {
            keys: [VM_ACTION_ENUM.SNAPSHOT_DISK_CREATE],
            actions,
            vm: selectedVm,
            viewConfig: createConfig,
            showModal,
          }
        )
        const diskOptions =
          VirtualMachine.Actions.Utils.generateMenuOptions({
            keys: [
              isImageDisk(disk) && VM_ACTION_ENUM.DISK_SAVEAS,
              VM_ACTION_ENUM.RESIZE_DISK,
              VM_ACTION_ENUM.DETACH_DISK,
            ].filter((key) => key && config?.actions?.[VM_ACTIONS[key]]),
            actions,
            vm: selectedVm,
            paramsContext: disk,
            formContext: disk,
            viewConfig: config,
            showModal,
            onSuccess: handleActionSuccess,
          })?.map((option) => ({
            ...option,
            startIcon: diskActionIcons[option.eACTION],
            dataCy: `${VM_ACTIONS[option.eACTION]}-${disk?.DISK_ID}`,
          })) ?? []
        const snapshotOptions = [
          createConfig.actions[diskSnapshotAction] && {
            ...createOption,
            title: T.CreateSnapshot,
            dataCy: `disk-snapshot-create-${disk?.DISK_ID}`,
            startIcon: <Camera />,
            isDisabled: !isImageDisk(disk) || createOption?.isDisabled,
            onClick: () => setSnapshotDisk(disk),
          },
          canViewSnapshots && {
            title: T.ViewSnapshots,
            dataCy: `disk-snapshots-${disk?.DISK_ID}`,
            startIcon: <HardDrive />,
            onClick: () => openDiskSnapshots?.(disk?.DISK_ID),
          },
        ].filter(Boolean)
        const optionGroups = [
          diskOptions.length && [
            menuGroupHeader(T.DiskActions),
            ...diskOptions,
          ],
          snapshotOptions.length && [
            menuGroupHeader(T.SnapshotActions),
            ...snapshotOptions,
          ],
        ].filter(Boolean)

        if (!optionGroups.length) return null

        return (
          <MenuButton
            dataCy={`disk-actions-${disk?.DISK_ID}`}
            iconOnly={<MoreVert />}
            options={optionGroups}
          />
        )
      },
    },
  ]
  const attachDiskOptions = getAttachDiskOptions({
    actions,
    config,
    onSuccess: handleActionSuccess,
    selectedVm,
    showModal,
  })

  return (
    <Box sx={(theme) => getStyles({ theme })}>
      <MenuButton
        dataCy="action-disk-attach"
        placeholder={T.AttachDisk}
        options={[attachDiskOptions]}
      />
      <Box className="table-container">
        <Table
          dataCy="disk"
          columns={columns}
          data={disks}
          topRow={<Text value={T.Disks} />}
          isLoading={isFetchingDisks || isPerformingAction}
          emptyContentProps={{
            title: T.NoDisks,
            subtitle: T.AttachedDisksWillAppearHere,
          }}
          size="medium"
          isDisablePagination
        />
      </Box>
      <Box className="graph-container">
        <Graphs id={selectedVm?.ID} />
      </Box>
      {snapshotDisk && (
        <SnapshotCreateDialog
          actions={actions}
          config={createConfig}
          initialDiskId={snapshotDisk.DISK_ID}
          initialType={SNAPSHOT_TYPE.DISK}
          onCancel={() => setSnapshotDisk(undefined)}
          onSuccess={handleActionSuccess}
          selectedVm={selectedVm}
        />
      )}
    </Box>
  )
}

Storage.propTypes = { data: PropTypes.object, config: PropTypes.object }
Storage.id = 'storage'
Storage.title = T.Storage
