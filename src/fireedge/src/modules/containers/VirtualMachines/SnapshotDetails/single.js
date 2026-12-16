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

import { Component, useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import { Box } from '@mui/material'
import {
  Cancel,
  Trash,
  Undo,
  HardDrive,
  ModernTv,
  MoreVert,
} from 'iconoir-react'
import {
  AlertNotification,
  Button,
  CompactToolbarOverflow,
  DetailsDrawer,
  InfoSlot,
  MenuButton,
  Tag,
  Text,
  Tree,
} from '@ComponentsModule'
import {
  STYLE_BUTTONS,
  T,
  TEXT_VARIANTS,
  TEXT_WEIGHTS,
  UNITS,
  VM_ACTION_ENUM,
  VM_ACTIONS,
} from '@ConstantsModule'
import { isVmAvailableAction } from '@ModelsModule'
import { prettyBytes, stringToBoolean, timeToString } from '@UtilsModule'
import { useResourceSingleViewContext, useTranslation } from '@ProvidersModule'
import { VirtualMachine } from '@ResourcesModule'

const getSnapshotId = (snapshot) => snapshot?.SNAPSHOT_ID ?? snapshot?.ID

const buildSnapshotTree = (snapshots) => {
  const nodes = new Map(
    snapshots.map((snapshot) => [
      String(getSnapshotId(snapshot)),
      {
        id: String(getSnapshotId(snapshot)),
        label: snapshot.NAME ?? '-',
        snapshot,
        children: [],
      },
    ])
  )
  const roots = []

  nodes.forEach((node) => {
    const parentId = node.snapshot?.PARENT
    const parent =
      parentId == null || String(parentId) === ''
        ? undefined
        : nodes.get(String(parentId))
    let ancestor = parent
    const visited = new Set([node.id])
    while (ancestor && !visited.has(ancestor.id)) {
      visited.add(ancestor.id)
      const nextId = ancestor.snapshot?.PARENT
      ancestor =
        nextId == null || String(nextId) === ''
          ? undefined
          : nodes.get(String(nextId))
    }
    if (parent && !ancestor) parent.children.push(node)
    else roots.push(node)
  })

  return roots
}
const Section = ({ title, children, action }) => (
  <Box
    sx={(theme) => ({
      border: `${theme.borderWidth.sm}px solid ${theme.palette.border.primary}`,
      borderRadius: `${theme.borderRadius.lg}px`,
      overflow: 'hidden',
      '& .snapshot-details-section-title': {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: `${theme.scale[400]}px ${theme.scale[500]}px`,
        borderBottom: `${theme.borderWidth.sm}px solid ${theme.palette.border.primary}`,
        fontWeight: 600,
        color: 'text.headings',
      },
      '& .snapshot-details-section-content': {
        padding: `${theme.scale[500]}px`,
      },
    })}
  >
    <Box className="snapshot-details-section-title">
      <Text
        value={title}
        variant={TEXT_VARIANTS.BODY_MEDIUM}
        weight={TEXT_WEIGHTS.SEMIBOLD}
      />
      {action}
    </Box>
    <Box className="snapshot-details-section-content">{children}</Box>
  </Box>
)

Section.propTypes = {
  title: PropTypes.string,
  children: PropTypes.node,
  action: PropTypes.node,
}

const DetailsRows = ({ rows = [] }) => (
  <Box
    sx={(theme) => ({
      '& .snapshot-details-row': {
        display: 'grid',
        gridTemplateColumns: 'minmax(120px, 1fr) minmax(0, 2fr)',
        gap: `${theme.scale[500]}px`,
        padding: `${theme.scale[300]}px 0`,
        '&:not(:last-child)': {
          borderBottom: `${theme.borderWidth.sm}px solid ${theme.palette.border.primary}`,
        },
      },
      '& .snapshot-details-label': { color: 'text.body', fontWeight: 600 },
    })}
  >
    {rows.map(([label, value]) => (
      <Box className="snapshot-details-row" key={label}>
        <Text
          className="snapshot-details-label"
          value={label}
          variant={TEXT_VARIANTS.BODY_SMALL}
          weight={TEXT_WEIGHTS.SEMIBOLD}
        />
        <Text value={value} variant={TEXT_VARIANTS.BODY_SMALL} />
      </Box>
    ))}
  </Box>
)

DetailsRows.propTypes = { rows: PropTypes.array }

/**
 * Displays a VM or disk snapshot as an entry in the resource drawer stack.
 *
 * @param {object} root0 - Snapshot drawer properties
 * @param {object} root0.selectedSnapshot - Snapshot selected in the table
 * @param {Function} root0.handleClose - Closes the resource drawer stack
 * @returns {Component} Snapshot details drawer
 */
export const SnapshotDetails = ({
  selectedSnapshot: initialSnapshot = {},
  handleClose,
}) => {
  const { translate } = useTranslation()
  const { popResourceSingleView } = useResourceSingleViewContext()
  const renameInProgress = useRef(false)
  const [selectedId, setSelectedId] = useState(() =>
    String(getSnapshotId(initialSnapshot))
  )
  const [renamedSnapshots, setRenamedSnapshots] = useState({})
  useEffect(
    () => setSelectedId(String(getSnapshotId(initialSnapshot))),
    [initialSnapshot]
  )
  const relationships = useMemo(
    () =>
      []
        .concat(initialSnapshot?.SNAPSHOTS ?? [])
        .filter(Boolean)
        .map((snapshot) => ({
          ...snapshot,
          NAME:
            renamedSnapshots[String(getSnapshotId(snapshot))] ?? snapshot.NAME,
        })),
    [initialSnapshot?.SNAPSHOTS, renamedSnapshots]
  )
  const treeItems = useMemo(
    () => buildSnapshotTree(relationships),
    [relationships]
  )
  const selectedDiskSnapshot = relationships.find(
    (snapshot) => String(getSnapshotId(snapshot)) === selectedId
  )
  const selectedSnapshot = selectedDiskSnapshot
    ? {
        ...initialSnapshot,
        ...selectedDiskSnapshot,
        ACTIVE: selectedDiskSnapshot.ACTIVE,
        SNAPSHOT_ID: getSnapshotId(selectedDiskSnapshot),
      }
    : initialSnapshot
  const isDisk = selectedSnapshot?.SNAPSHOT_KIND === 'disk'
  const snapshotId = getSnapshotId(selectedSnapshot)
  const activeSnapshot = relationships.find((snapshot) =>
    stringToBoolean(snapshot?.ACTIVE)
  )
  const disk = selectedSnapshot?.DISK
  const vm = selectedSnapshot?.VM
  const actionKeys = isDisk
    ? [
        VM_ACTION_ENUM.SNAPSHOT_DISK_REVERT,
        VM_ACTION_ENUM.SNAPSHOT_DISK_DELETE,
        VM_ACTION_ENUM.SNAPSHOT_DISK_RENAME,
        disk?.IMAGE_ID !== undefined && VM_ACTION_ENUM.DISK_SAVEAS,
      ].filter(Boolean)
    : [VM_ACTION_ENUM.SNAPSHOT_REVERT, VM_ACTION_ENUM.SNAPSHOT_DELETE]
  const options = actionKeys.flatMap((actionKey) =>
    VirtualMachine.Actions.Utils.generateMenuOptions({
      keys: [actionKey],
      actions: selectedSnapshot?.actions,
      vm,
      paramsContext: isDisk
        ? {
            ...selectedSnapshot,
            DISK_ID: disk?.DISK_ID,
            SNAPSHOT_ID: snapshotId,
          }
        : selectedSnapshot,
      formContext: selectedSnapshot,
      viewConfig: selectedSnapshot?.config,
      showModal: selectedSnapshot?.showModal,
      onSuccess: (message) => {
        selectedSnapshot?.onSuccess?.(message)
        if (
          actionKey === VM_ACTION_ENUM.SNAPSHOT_DELETE ||
          actionKey === VM_ACTION_ENUM.SNAPSHOT_DISK_DELETE
        )
          popResourceSingleView()
      },
    })
  )
  const [restoreAction = {}, deleteAction = {}] = options ?? []
  const renameAction = options.find(
    (option) => option.eACTION === VM_ACTION_ENUM.SNAPSHOT_DISK_RENAME
  )
  const handleRename = async (name) => {
    if (!renameAction || renameAction.isDisabled || renameInProgress.current)
      return

    const action =
      selectedSnapshot?.actions?.[VM_ACTION_ENUM.SNAPSHOT_DISK_RENAME]
    renameInProgress.current = true
    try {
      const result = await action?.mutate?.({
        DISK_ID: disk?.DISK_ID,
        SNAPSHOT_ID: snapshotId,
        NAME: name,
      })
      if (!result || result.error) return

      setRenamedSnapshots((current) => ({
        ...current,
        [String(snapshotId)]: name,
      }))
      if (action?.success) selectedSnapshot?.onSuccess?.(action.success)
    } finally {
      renameInProgress.current = false
    }
  }
  const additionalActions = (options ?? [])
    .slice(2)
    .filter((option) => option.eACTION !== VM_ACTION_ENUM.SNAPSHOT_DISK_RENAME)
    .map((option) => ({
      ...option,
      ...(option.eACTION === VM_ACTION_ENUM.DISK_SAVEAS && {
        title: T.SaveAsImage,
      }),
    }))
  const restoreIsUnavailable =
    isDisk && vm && !isVmAvailableAction(VM_ACTIONS.SNAPSHOT_DISK_REVERT, vm)
  const diskName = `${translate(T.Disk)} ${disk?.DISK_ID ?? '-'}`
  const snapshotTypeTag = (
    <Tag
      title={isDisk ? T.SingleDisk : T.VmSnapshotPanelTitle}
      startIcon={isDisk ? <HardDrive /> : <ModernTv />}
      status={isDisk ? 'default' : 'information'}
      isInteractive={false}
    />
  )
  const restoreDescription = isDisk
    ? translate(T.RestoreDiskSnapshotDescription, [
        diskName,
        timeToString(selectedSnapshot?.DATE),
      ])
    : translate(T.RestoreVmSnapshotDescription, [
        timeToString(selectedSnapshot?.TIME),
      ])

  return (
    <DetailsDrawer
      isOpen={Boolean(snapshotId !== undefined)}
      slots={[
        [
          InfoSlot,
          {
            title: (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  minWidth: 0,
                  maxWidth: '100%',
                }}
              >
                <Box
                  sx={{
                    minWidth: 0,
                    '& > div': { width: 'auto' },
                    '& .info-header': { width: 'auto' },
                  }}
                >
                  <InfoSlot
                    title={selectedSnapshot?.NAME ?? T.Snapshot}
                    id={String(snapshotId)}
                    isTitleEditable={isDisk && Boolean(renameAction)}
                    isTitleEditDisabled={renameAction?.isDisabled}
                    onTitleChange={handleRename}
                    dataCy="snapshot-info"
                  />
                </Box>
                <Box
                  component="span"
                  sx={{ display: 'inline-flex', flexShrink: 0 }}
                >
                  {snapshotTypeTag}
                </Box>
              </Box>
            ),
            labels: [
              [
                isDisk ? T.DiskSnapshot : T.Snapshot,
                isDisk
                  ? translate(T.DiskSnapshotOf, [
                      vm?.NAME ?? translate(T.VM),
                      diskName,
                    ])
                  : translate(T.VmSnapshotOf, [vm?.NAME ?? translate(T.VM)]),
              ],
            ],
            Toolbar: () => (
              <Box sx={{ display: 'flex', gap: '8px' }}>
                <Button
                  {...restoreAction}
                  title={T.Restore}
                  startIcon={<Undo width="16px" height="16px" />}
                  type={STYLE_BUTTONS.TYPE.TRANSPARENT}
                  compactable
                />
                <Button
                  {...deleteAction}
                  title={T.Delete}
                  startIcon={<Trash width="16px" height="16px" />}
                  type={STYLE_BUTTONS.TYPE.TRANSPARENT}
                  compactable
                />
                {isDisk && additionalActions.length > 0 && (
                  <MenuButton
                    dataCy="disk-snapshot-detail-actions"
                    iconOnly={<MoreVert />}
                    placeholder={T.More}
                    compactable
                    options={[additionalActions]}
                  />
                )}
                <CompactToolbarOverflow />
                <Button
                  title={T.Close}
                  iconOnly={<Cancel width="16px" height="16px" />}
                  type={STYLE_BUTTONS.TYPE.TRANSPARENT}
                  onClick={handleClose}
                />
              </Box>
            ),
          },
          {
            '& .info-header': { width: 'auto', flex: '1 1 0' },
            '& .info-title-wrapper, & .info-title': {
              width: '100%',
              maxWidth: '100%',
            },
          },
        ],
        [
          () => (
            <Box
              sx={(theme) => ({
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                '& .snapshot-restore-alert': { width: '100%' },
                '& .snapshot-restore-alert > *': { width: '100%' },
              })}
            >
              {restoreIsUnavailable && (
                <Box className="snapshot-restore-alert">
                  <AlertNotification
                    type="primary"
                    status="warning"
                    title={T.RestoreUnavailable}
                    description={T.DiskSnapshotRestoreUnavailable}
                    isDismissible={false}
                  />
                </Box>
              )}
              <Section title={T.Details}>
                <DetailsRows
                  rows={[
                    [T.ID, snapshotId],
                    [
                      T.Created,
                      timeToString(
                        selectedSnapshot?.DATE ?? selectedSnapshot?.TIME
                      ),
                    ],
                    ...(isDisk
                      ? [
                          [
                            T.Disk,
                            `${diskName} · ${
                              disk?.IMAGE_ID !== undefined
                                ? T.ImageDisk
                                : T.VolatileDisk
                            }`,
                          ],
                          [
                            T.DiskSize,
                            +selectedSnapshot?.SIZE
                              ? prettyBytes(selectedSnapshot.SIZE, UNITS.MB)
                              : '-',
                          ],
                          [
                            T.Active,
                            stringToBoolean(selectedSnapshot?.ACTIVE) ? (
                              T.Yes
                            ) : activeSnapshot ? (
                              <>
                                {translate(T.No)} —{' '}
                                {translate(T.ActiveSnapshotIs)}{' '}
                                <Box
                                  component="button"
                                  type="button"
                                  onClick={() =>
                                    setSelectedId(
                                      String(getSnapshotId(activeSnapshot))
                                    )
                                  }
                                  sx={{
                                    border: 0,
                                    padding: 0,
                                    background: 'none',
                                    color: 'text.action',
                                    textDecoration: 'underline',
                                    cursor: 'pointer',
                                    font: 'inherit',
                                  }}
                                >
                                  {activeSnapshot.NAME ?? T.Snapshot}
                                </Box>{' '}
                                #{getSnapshotId(activeSnapshot)}
                              </>
                            ) : (
                              T.No
                            ),
                          ],
                        ]
                      : [
                          [
                            T.SystemDiskSize,
                            +selectedSnapshot?.SYSTEM_DISK_SIZE
                              ? prettyBytes(
                                  selectedSnapshot.SYSTEM_DISK_SIZE,
                                  UNITS.MB
                                )
                              : '-',
                          ],
                        ]),
                  ]}
                />
              </Section>
              {isDisk && (
                <Section
                  title={T.Relationships}
                  action={
                    <Text value={diskName} variant={TEXT_VARIANTS.BODY_SMALL} />
                  }
                >
                  <Box
                    sx={{
                      '& > ul': { maxWidth: 'none' },
                      '& .tree-item.selected, & .tree-item.selected:hover': {
                        backgroundColor: 'surface.focus2',
                      },
                    }}
                  >
                    <Tree
                      items={treeItems}
                      defaultExpandedIds={relationships.map((snapshot) =>
                        String(getSnapshotId(snapshot))
                      )}
                      selectedId={String(snapshotId)}
                      onSelectedChange={(_, id) => setSelectedId(id)}
                      renderLabel={(item, { isSelected }) => (
                        <Box
                          component="span"
                          sx={{
                            display: 'inline-flex',
                            flexDirection: 'column',
                          }}
                        >
                          <Box
                            component="span"
                            sx={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '8px',
                            }}
                          >
                            <Text
                              component="span"
                              value={item.label}
                              variant={TEXT_VARIANTS.BODY_SMALL}
                              weight={TEXT_WEIGHTS.BOLD}
                            />
                            {isSelected && (
                              <Tag
                                title={T.SnapshotSelected}
                                status="information"
                              />
                            )}
                            {stringToBoolean(item.snapshot?.ACTIVE) && (
                              <Tag title={T.Active} status="success" />
                            )}
                          </Box>
                          <Text
                            component="span"
                            value={`#${item.id} · ${timeToString(
                              item.snapshot?.DATE
                            )}`}
                            variant={TEXT_VARIANTS.CAPTION}
                          />
                        </Box>
                      )}
                    />
                  </Box>
                  <Text
                    value={T.SnapshotRelationshipsConcept}
                    variant={TEXT_VARIANTS.CAPTION}
                    sx={{ display: 'block', marginTop: '12px' }}
                  />
                </Section>
              )}
              <Section title={T.IfYouRestoreThisSnapshot}>
                <Text
                  value={restoreDescription}
                  variant={TEXT_VARIANTS.BODY_SMALL}
                />
              </Section>
            </Box>
          ),
          {},
        ],
      ]}
    />
  )
}

SnapshotDetails.propTypes = {
  selectedSnapshot: PropTypes.object,
  handleClose: PropTypes.func,
}
