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
  T,
  RESOURCE_NAMES,
  VM_ACTION_ENUM,
  STYLE_BUTTONS,
  TEXT_VARIANTS,
} from '@ConstantsModule'
import {
  Table,
  MenuButton,
  Button,
  Tooltip,
  CollapsiblePanel,
  Text,
} from '@ComponentsModule'
import { Box } from '@mui/material'
import PropTypes from 'prop-types'
import { useState } from 'react'
import { getStyles } from '@modules/resources/VirtualMachine/Tabs/Snapshot/styles'
import DiskSnapshotsPanel from '@modules/resources/VirtualMachine/Tabs/Snapshot/DiskSnapshotsPanel'
import {
  SNAPSHOT_TYPE,
  SnapshotCreateDialog,
} from '@modules/resources/VirtualMachine/Tabs/Snapshot/SnapshotCreateDialog'
import * as VirtualMachine from '@modules/resources/VirtualMachine'
import { MoreVert, Plus } from 'iconoir-react'
import { useGeneralApi, useModalsApi } from '@FeaturesModule'
import { vmsnapshotsTable } from '@ModelsModule'
import { useResourceSingleViewContext } from '@ProvidersModule'

/**
 * @param {object} root0 - Params
 * @param {object} root0.data - Tab specific data
 * @param {object} root0.config - Tab view configuration
 * @returns {object} - VM Instances info tab
 */
export const Snapshot = ({ data, config }) => {
  const [createDialog, setCreateDialog] = useState()
  const { showModal } = useModalsApi()
  const { enqueueSuccess } = useGeneralApi()
  const { openResourceSingleView, goBackResourceSingleView } =
    useResourceSingleViewContext()
  const { selectedVm } = data || {}
  const handleActionSuccess = (message) =>
    message && enqueueSuccess(message, [selectedVm?.ID])
  const openSnapshot = (snapshot) =>
    openResourceSingleView(RESOURCE_NAMES.VM_SNAPSHOT, snapshot, {
      breadcrumbs: [
        { label: T.Snapshots, onClick: goBackResourceSingleView },
        { label: snapshot?.NAME ?? String(snapshot?.SNAPSHOT_ID ?? '') },
      ],
    })

  const { actions, isLoading: isPerformingAction } =
    VirtualMachine.Actions.useActions({
      context:
        (fn) =>
        (params = {}) =>
          fn?.({
            id: selectedVm?.ID,
            ...params,
          }),
    })

  const { data: snapshots = [], isFetching: isFetchingSnapshots } =
    vmsnapshotsTable.useData({ id: selectedVm?.ID }, { skip: !selectedVm?.ID })
  const snapshotRows = snapshots.map((snapshot) => ({
    ...snapshot,
    ID: `vm-${selectedVm?.ID}-${snapshot?.SNAPSHOT_ID}`,
    SNAPSHOT_KIND: 'vm',
    VM: selectedVm,
    actions,
    config,
    showModal,
    onSuccess: handleActionSuccess,
  }))
  const columns = [
    ...vmsnapshotsTable.columns(),
    {
      header: '',
      id: 'actions',
      grow: false,
      cell: ({ row }) => {
        const snapshot = row?.original
        const id = snapshot?.SNAPSHOT_ID ?? snapshot?.ID
        const snapshotOptions =
          VirtualMachine.Actions.Utils.generateMenuOptions({
            keys: VirtualMachine.Actions.Groups.Snapshot,
            actions,
            vm: selectedVm,
            paramsContext: snapshot,
            formContext: snapshot,
            viewConfig: config,
            showModal,
            onSuccess: handleActionSuccess,
          })?.map((option) => {
            if (option?.eACTION === VM_ACTION_ENUM.SNAPSHOT_REVERT) {
              return {
                ...option,
                dataCy:
                  id !== undefined ? `snapshot-revert-${id}` : option?.dataCy,
              }
            }

            if (option?.eACTION === VM_ACTION_ENUM.SNAPSHOT_DELETE) {
              return {
                ...option,
                dataCy:
                  id !== undefined ? `snapshot-delete-${id}` : option?.dataCy,
              }
            }

            return option
          }) ?? []

        const allDisabled = snapshotOptions.every((option) => option.isDisabled)
        const disabledReason = allDisabled
          ? snapshotOptions.find((option) => option.tooltip)?.tooltip ??
            T.ResourceUnavailable
          : ''

        return (
          <Tooltip title={disabledReason}>
            <Box component="span" onClick={(event) => event.stopPropagation()}>
              <MenuButton
                dataCy={`snapshot-actions-${id}`}
                iconOnly={<MoreVert />}
                options={[snapshotOptions]}
              />
            </Box>
          </Tooltip>
        )
      },
    },
  ]

  const [createVmSnapshotOption, createDiskSnapshotOption] =
    VirtualMachine.Actions.Utils.generateMenuOptions({
      keys: [
        VM_ACTION_ENUM.SNAPSHOT_CREATE,
        VM_ACTION_ENUM.SNAPSHOT_DISK_CREATE,
      ],
      actions,
      vm: selectedVm,
      viewConfig: config,
      showModal,
      onSuccess: handleActionSuccess,
    })
  const canCreateVm =
    !createVmSnapshotOption?.isDisabled &&
    typeof actions?.[VM_ACTION_ENUM.SNAPSHOT_CREATE]?.mutate === 'function'
  const canCreateDisk =
    !createDiskSnapshotOption?.isDisabled &&
    typeof actions?.[VM_ACTION_ENUM.SNAPSHOT_DISK_CREATE]?.mutate === 'function'
  const { tooltip: createVmSnapshotTooltip, ...createVmSnapshotButtonProps } =
    createVmSnapshotOption ?? {}
  const openCreateDialog = ({ type, diskId } = {}) =>
    setCreateDialog({ type, diskId })

  return (
    <Box sx={(theme) => getStyles({ theme })}>
      <Box className="snapshot-create-container">
        <Tooltip
          title={canCreateVm || canCreateDisk ? '' : createVmSnapshotTooltip}
        >
          <Box component="span" className="snapshot-create-button">
            <Button
              {...createVmSnapshotButtonProps}
              isDisabled={!canCreateVm && !canCreateDisk}
              onClick={() =>
                openCreateDialog({
                  type: canCreateVm ? SNAPSHOT_TYPE.VM : SNAPSHOT_TYPE.DISK,
                })
              }
              dataCy="snapshot-create"
              startIcon={<Plus />}
              type={STYLE_BUTTONS.TYPE.PRIMARY}
            />
          </Box>
        </Tooltip>
        <Text
          value={T.VmSnapshotCreateConcept}
          variant={TEXT_VARIANTS.BODY_SMALL}
        />
      </Box>
      <Box className="snapshot-panel-container">
        <CollapsiblePanel
          className="snapshot-panel"
          title={T.VmSnapshotPanelTitle}
          tag={snapshots.length}
          isDefaultCollapsed
          summaryProps={{ 'data-cy': 'snapshots-panel-summary' }}
          contentProps={{
            'data-cy': 'snapshots-panel-content',
            sx: { padding: 0 },
          }}
        >
          <Table
            dataCy="snapshots"
            columns={columns}
            data={snapshotRows}
            isRowsSelectable
            showSelectionHint={false}
            onRowClick={openSnapshot}
            topRow={
              <Text
                value={T.VmSnapshotPanelConcept}
                variant={TEXT_VARIANTS.BODY_SMALL}
              />
            }
            isLoading={isFetchingSnapshots || isPerformingAction}
            emptyContentProps={{
              title: T.NoSnapshots,
              subtitle: T.VmSnapshotsWillAppearHere,
            }}
            size="medium"
            isDisablePagination
            sx={{ border: 'none', borderRadius: 0 }}
          />
        </CollapsiblePanel>
      </Box>
      <DiskSnapshotsPanel
        actions={actions}
        config={config}
        isPerformingAction={isPerformingAction}
        onSuccess={handleActionSuccess}
        onOpenSnapshot={openSnapshot}
        onCreateSnapshot={({ diskId }) =>
          openCreateDialog({ type: SNAPSHOT_TYPE.DISK, diskId })
        }
        initialDiskId={data?.snapshotDiskId}
        selectedVm={selectedVm}
        showModal={showModal}
      />
      {createDialog && (
        <SnapshotCreateDialog
          key={`${createDialog.type}-${createDialog.diskId ?? ''}`}
          actions={actions}
          config={config}
          initialDiskId={createDialog.diskId}
          initialType={createDialog.type}
          onCancel={() => setCreateDialog(undefined)}
          onSuccess={handleActionSuccess}
          selectedVm={selectedVm}
        />
      )}
    </Box>
  )
}

Snapshot.propTypes = {
  data: PropTypes.object,
  config: PropTypes.object,
}

Snapshot.id = 'snapshot'
Snapshot.title = T.Snapshots
