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
  STYLE_BUTTONS,
  STATES,
  T,
  TEXT_VARIANTS,
  TEXT_WEIGHTS,
  VM_ACTION_ENUM,
  VM_ACTIONS,
  VM_STATES,
} from '@ConstantsModule'
import {
  Button,
  CollapsiblePanel,
  Dropdown,
  MenuButton,
  Table,
  Text,
  Tooltip,
} from '@ComponentsModule'
import { Box } from '@mui/material'
import { vmdisksnapshotsTable, vmdisksTable } from '@ModelsModule'
import { stringToBoolean } from '@UtilsModule'
import { Camera, MoreVert } from 'iconoir-react'
import PropTypes from 'prop-types'
import { Component, useEffect, useMemo, useState } from 'react'
import * as VirtualMachine from '@modules/resources/VirtualMachine'

const isImageDisk = (disk) => disk?.IMAGE_ID !== undefined
const isContextDisk = (disk) => stringToBoolean(disk?.IS_CONTEXT)
const getDiskSnapshots = (disk) =>
  [].concat(disk?.SNAPSHOTS ?? []).filter(Boolean)

const getSnapshotContext = (disk, snapshot) => ({
  ...snapshot,
  DISK_ID: disk?.DISK_ID,
  SNAPSHOT_ID: snapshot?.SNAPSHOT_ID ?? snapshot?.ID,
})

/**
 * Displays the snapshots belonging to one selected VM disk.
 *
 * @param {object} props - Component properties
 * @param {object} props.actions - Resolved VM actions
 * @param {object} props.config - Current view configuration
 * @param {boolean} props.isPerformingAction - Whether a VM action is running
 * @param {number|string} props.initialDiskId - Disk selected from another tab
 * @param {Function} props.onCreateSnapshot - Opens the snapshot creation dialog
 * @param {Function} props.onOpenSnapshot - Opens snapshot details
 * @param {Function} props.onSuccess - Action success callback
 * @param {object} props.selectedVm - Selected virtual machine
 * @param {Function} props.showModal - Modal opener
 * @returns {Component} Single disk snapshots panel
 */
export const DiskSnapshotsPanel = ({
  actions,
  config,
  isPerformingAction,
  initialDiskId,
  onCreateSnapshot,
  onOpenSnapshot,
  onSuccess,
  selectedVm,
  showModal,
}) => {
  const [selectedDiskId, setSelectedDiskId] = useState(initialDiskId)
  const { data: disks = [], isFetching: isFetchingDisks } =
    vmdisksTable.useData({ id: selectedVm?.ID }, { skip: !selectedVm?.ID })

  const selectableDisks = useMemo(
    () => disks.filter((disk) => !isContextDisk(disk) && isImageDisk(disk)),
    [disks]
  )

  useEffect(() => {
    if (!selectableDisks.length) return
    const selectedDiskExists = selectableDisks.some(
      (disk) => String(disk?.DISK_ID) === String(selectedDiskId)
    )

    if (!selectedDiskExists) setSelectedDiskId(selectableDisks[0]?.DISK_ID)
  }, [selectableDisks, selectedDiskId])

  const selectedDisk = selectableDisks.find(
    (disk) => String(disk?.DISK_ID) === String(selectedDiskId)
  )
  const { data: snapshots = [], isFetching: isFetchingSnapshots } =
    vmdisksnapshotsTable.useData(
      { id: selectedVm?.ID, diskId: selectedDiskId },
      { skip: !selectedVm?.ID || selectedDiskId == null }
    )
  const snapshotRows = snapshots.map((snapshot) => ({
    ...snapshot,
    ID: `disk-${selectedVm?.ID}-${selectedDisk?.DISK_ID}-${
      snapshot?.SNAPSHOT_ID ?? snapshot?.ID
    }`,
    SNAPSHOT_ID: snapshot?.SNAPSHOT_ID ?? snapshot?.ID,
    SNAPSHOT_KIND: 'disk',
    VM: selectedVm,
    DISK: selectedDisk,
    SNAPSHOTS: snapshots,
    actions,
    config,
    showModal,
    onSuccess,
  }))
  const totalSnapshots = selectableDisks.reduce(
    (total, disk) => total + getDiskSnapshots(disk).length,
    0
  )
  const diskOptions = selectableDisks.map((disk) => ({
    text: `${T.Disk} ${disk?.DISK_ID} — ID ${disk?.DISK_ID}${
      disk?.IMAGE ? ` · ${disk.IMAGE}` : ''
    } (${getDiskSnapshots(disk).length})`,
    value: String(disk?.DISK_ID),
  }))
  const selectedDiskOption = diskOptions.find(
    ({ value }) => value === String(selectedDiskId)
  )

  const columns = useMemo(
    () => [
      ...vmdisksnapshotsTable.columns(),
      {
        header: '',
        id: 'actions',
        grow: false,
        cell: ({ row }) => {
          const snapshot = row?.original
          const diskId = selectedDisk?.DISK_ID
          const snapshotId = snapshot?.SNAPSHOT_ID ?? snapshot?.ID
          const snapshotContext = getSnapshotContext(selectedDisk, snapshot)
          const actionKeys = [
            VM_ACTION_ENUM.SNAPSHOT_DISK_REVERT,
            VM_ACTION_ENUM.SNAPSHOT_DISK_RENAME,
            isImageDisk(selectedDisk) && VM_ACTION_ENUM.DISK_SAVEAS,
            VM_ACTION_ENUM.SNAPSHOT_DISK_DELETE,
          ].filter(Boolean)
          const snapshotOptions =
            VirtualMachine.Actions.Utils.generateMenuOptions({
              keys: actionKeys,
              actions,
              vm: selectedVm,
              paramsContext: snapshotContext,
              formContext: snapshotContext,
              viewConfig: config,
              showModal,
              onSuccess,
            })?.map((option) => {
              const actionType = VM_ACTIONS?.[option?.eACTION]
              const title =
                option?.eACTION === VM_ACTION_ENUM.SNAPSHOT_DISK_REVERT
                  ? T.Restore
                  : option?.eACTION === VM_ACTION_ENUM.DISK_SAVEAS
                  ? T.SaveAsImage
                  : option?.title

              return {
                ...option,
                title,
                tooltip: option?.isDisabled ? option?.tooltip : title,
                dataCy:
                  actionType && diskId !== undefined && snapshotId !== undefined
                    ? `${actionType}-${diskId}-${snapshotId}`
                    : option?.dataCy,
              }
            }) ?? []

          const allDisabled = snapshotOptions.every(
            (option) => option.isDisabled
          )
          const disabledReason = allDisabled
            ? snapshotOptions.find((option) => option.tooltip)?.tooltip ??
              T.ResourceUnavailable
            : ''

          return (
            <Tooltip title={disabledReason}>
              <Box
                component="span"
                onClick={(event) => event.stopPropagation()}
              >
                <MenuButton
                  dataCy={`disk-snapshot-actions-${diskId}-${snapshotId}`}
                  iconOnly={<MoreVert />}
                  options={[snapshotOptions]}
                />
              </Box>
            </Tooltip>
          )
        },
      },
    ],
    [actions, config, onSuccess, selectedDisk, selectedVm, showModal]
  )

  const [createDiskSnapshotOption] = selectedDisk
    ? VirtualMachine.Actions.Utils.generateMenuOptions({
        keys: [VM_ACTION_ENUM.SNAPSHOT_DISK_CREATE],
        actions,
        vm: selectedVm,
        paramsContext: selectedDisk,
        formContext: selectedDisk,
        viewConfig: config,
        showModal,
        onSuccess,
      })
    : []

  return (
    <Box className="snapshot-panel-container">
      <CollapsiblePanel
        className="snapshot-panel disk-snapshot-panel"
        title={T.SingleDisk}
        tag={totalSnapshots}
        isDefaultCollapsed
        summaryProps={{ 'data-cy': 'disk-snapshots-panel-summary' }}
        contentProps={{
          'data-cy': 'disk-snapshots-panel-content',
          sx: { padding: 0 },
        }}
      >
        <Text
          className="snapshot-panel-description"
          value={T.SingleDiskSnapshotConcept}
          variant={TEXT_VARIANTS.BODY_SMALL}
        />
        <Box className="disk-snapshot-controls">
          <Box className="disk-snapshot-selector">
            <Text
              value={T.Disk}
              variant={TEXT_VARIANTS.BODY_SMALL}
              weight={TEXT_WEIGHTS.SEMIBOLD}
            />
            <Dropdown
              dataCy="disk-snapshot-selector"
              options={diskOptions}
              initialValue={selectedDiskOption}
              onChange={(option) => setSelectedDiskId(option?.value)}
              placeholder={T.Disk}
              isDisabled={isFetchingDisks || diskOptions.length === 0}
              disableClearable
            />
          </Box>
          <Box className="disk-snapshot-info">
            <Box className="disk-snapshot-info-title">
              <Text
                component="span"
                value={
                  selectedDisk ? `${T.Disk} ${selectedDisk?.DISK_ID}` : T.Disk
                }
                variant={TEXT_VARIANTS.BODY_SMALL}
                weight={TEXT_WEIGHTS.SEMIBOLD}
              />
              {selectedDisk && (
                <Text
                  component="span"
                  value={`ID ${selectedDisk?.DISK_ID}`}
                  variant={TEXT_VARIANTS.CAPTION}
                />
              )}
            </Box>
            <Text
              value={
                selectedDisk
                  ? isImageDisk(selectedDisk)
                    ? T.ImageDisk
                    : T.VolatileDisk
                  : '-'
              }
              variant={TEXT_VARIANTS.BODY_SMALL}
            />
          </Box>
          {[STATES.ACTIVE, STATES.SUSPENDED, STATES.POWEROFF].includes(
            VM_STATES[+selectedVm?.STATE]?.name
          ) && (
            <Button
              {...createDiskSnapshotOption}
              onClick={() =>
                onCreateSnapshot?.({ diskId: selectedDisk?.DISK_ID })
              }
              dataCy="disk-snapshot-create"
              title={T.CreateForThisDisk}
              startIcon={<Camera />}
              type={STYLE_BUTTONS.TYPE.SECONDARY}
              tooltip={
                isImageDisk(selectedDisk)
                  ? createDiskSnapshotOption?.tooltip
                  : T.VmSnapshotNotAvailable
              }
              isDisabled={
                !isImageDisk(selectedDisk) ||
                createDiskSnapshotOption?.isDisabled
              }
            />
          )}
        </Box>
        <Table
          dataCy="disk-snapshots"
          columns={columns}
          data={snapshotRows}
          isRowsSelectable
          showSelectionHint={false}
          onRowClick={onOpenSnapshot}
          getRowId={(snapshot) =>
            `${selectedDisk?.DISK_ID}-${snapshot?.SNAPSHOT_ID ?? snapshot?.ID}`
          }
          isLoading={
            isFetchingDisks || isFetchingSnapshots || isPerformingAction
          }
          emptyContentProps={{
            title: T.NoDiskSnapshots,
            subtitle: T.DiskSnapshotsWillAppearHere,
            size: 'small',
          }}
          size="medium"
          isDisablePagination
          sx={{ border: 'none', borderRadius: 0 }}
        />
      </CollapsiblePanel>
    </Box>
  )
}

DiskSnapshotsPanel.propTypes = {
  actions: PropTypes.object,
  config: PropTypes.object,
  isPerformingAction: PropTypes.bool,
  initialDiskId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onCreateSnapshot: PropTypes.func,
  onOpenSnapshot: PropTypes.func,
  onSuccess: PropTypes.func,
  selectedVm: PropTypes.object,
  showModal: PropTypes.func,
}

export default DiskSnapshotsPanel
