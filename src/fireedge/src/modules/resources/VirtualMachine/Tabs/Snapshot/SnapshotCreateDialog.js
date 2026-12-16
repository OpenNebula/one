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
  FS_FREEZE_OPTIONS,
  INPUT_TYPES,
  T,
  TEXT_VARIANTS,
  VM_ACTION_ENUM,
  VM_ACTIONS,
} from '@ConstantsModule'
import { SimpleFormDialog, Text } from '@ComponentsModule'
import {
  getHypervisor,
  getVmActionAvailableStates,
  isVmAvailableAction,
  vmdisksTable,
} from '@ModelsModule'
import { useTranslation } from '@ProvidersModule'
import { stringToBoolean } from '@UtilsModule'
import { object, string } from 'yup'
import { Computer, HardDrive } from 'iconoir-react'
import PropTypes from 'prop-types'

const SNAPSHOT_TYPE = { VM: 'vm', DISK: 'disk' }
const isImageDisk = (disk) => disk?.IMAGE_ID !== undefined
const isContextDisk = (disk) => stringToBoolean(disk?.IS_CONTEXT)
const isDiskSnapshot = (type) => type === SNAPSHOT_TYPE.DISK
const QUIESCE_LABELS = {
  AGENT: T.GuestAgent,
  AGENT_TRY: T.QuiesceAgentTry,
  SUSPEND: T.QuiesceSuspend,
}
const QUIESCE_OPTIONS = Object.entries(FS_FREEZE_OPTIONS).map(
  ([text, value]) => ({ text: QUIESCE_LABELS[value] ?? text, value })
)

/**
 * @param {object} props - Component properties
 * @param {object} props.actions - Resolved VM actions
 * @param {object} props.config - Snapshot tab view configuration
 * @param {number|string} props.initialDiskId - Initial selected disk
 * @param {string} props.initialType - Initial snapshot type
 * @param {Function} props.onCancel - Dialog close handler
 * @param {Function} props.onSuccess - Action success callback
 * @param {object} props.selectedVm - Selected virtual machine
 * @returns {object} Snapshot creation dialog
 */
export const SnapshotCreateDialog = ({
  actions,
  config,
  initialDiskId,
  initialType,
  onCancel,
  onSuccess,
  selectedVm,
}) => {
  const { translate } = useTranslation()
  const isDiskSpecific =
    initialType === SNAPSHOT_TYPE.DISK && initialDiskId != null
  const actionForType = {
    [SNAPSHOT_TYPE.VM]: VM_ACTION_ENUM.SNAPSHOT_CREATE,
    [SNAPSHOT_TYPE.DISK]: VM_ACTION_ENUM.SNAPSHOT_DISK_CREATE,
  }
  const isAllowedType = (type) => {
    const key = actionForType[type]
    const action = actions?.[key]

    return Boolean(
      key &&
        selectedVm &&
        config?.actions?.[VM_ACTIONS[key]] &&
        !action?.isDisabled &&
        typeof action?.mutate === 'function' &&
        isVmAvailableAction(VM_ACTIONS[key], selectedVm)
    )
  }
  const unavailableTypeTooltip = (type) => {
    if (isAllowedType(type)) return ''

    const key = actionForType[type]
    if (!config?.actions?.[VM_ACTIONS[key]])
      return T.ActionNotAllowedInCurrentView
    if (selectedVm && !isVmAvailableAction(VM_ACTIONS[key], selectedVm)) {
      const states = getVmActionAvailableStates(VM_ACTIONS[key], selectedVm)

      return states.length
        ? translate(T.SnapshotTypeUnavailableState, [
            states.map((state) => translate(T[state] ?? state)).join(', '),
          ])
        : T.ResourceUnavailable
    }

    return T.ResourceUnavailable
  }
  const selectedInitialType = isAllowedType(initialType)
    ? initialType
    : Object.values(SNAPSHOT_TYPE).find(isAllowedType)
  const supportsQuiesce =
    String(getHypervisor(selectedVm) ?? '').toLowerCase() === 'kvm'
  const { data: allDisks = [] } = vmdisksTable.useData(
    { id: selectedVm?.ID },
    { skip: !selectedVm?.ID }
  )
  const disks = allDisks.filter(
    (disk) => !isContextDisk(disk) && isImageDisk(disk)
  )
  const diskOptions = disks.map((disk) => ({
    text: `${T.Disk} ${disk?.DISK_ID} — ID ${disk?.IMAGE_ID}${
      disk?.IMAGE ? ` · ${disk.IMAGE}` : ''
    }`,
    value: String(disk?.DISK_ID),
  }))
  const snapshotTypeDescription = (data) =>
    data?.type === SNAPSHOT_TYPE.DISK
      ? T.SingleDiskSnapshotCreateConcept
      : T.VmSnapshotMemoryConcept
  const fields = [
    {
      name: 'type',
      label: T.SnapshotType,
      type: INPUT_TYPES.TOGGLE,
      notNull: true,
      startIconSize: 'big',
      values: [
        {
          text: T.VmSnapshotPanelTitle,
          value: SNAPSHOT_TYPE.VM,
          startIcon: Computer,
          isDisabled: !isAllowedType(SNAPSHOT_TYPE.VM),
          description: unavailableTypeTooltip(SNAPSHOT_TYPE.VM),
        },
        {
          text: T.SingleDisk,
          value: SNAPSHOT_TYPE.DISK,
          startIcon: HardDrive,
          isDisabled: !isAllowedType(SNAPSHOT_TYPE.DISK),
          description: unavailableTypeTooltip(SNAPSHOT_TYPE.DISK),
        },
      ],
      validation: string().required(),
      grid: { md: 12 },
    },
    {
      name: 'snapshot-type-description',
      type: INPUT_TYPES.TYPOGRAPHY,
      dependencies: 'type',
      text: (data) => (
        <Text
          className="snapshot-create-description"
          component="span"
          value={snapshotTypeDescription(data)}
          variant={TEXT_VARIANTS.CAPTION}
        />
      ),
      grid: { md: 12 },
    },
    {
      name: 'DISK_ID',
      label: T.Disk,
      type: INPUT_TYPES.AUTOCOMPLETE,
      optionsOnly: true,
      notNull: true,
      readOnly: isDiskSpecific,
      dependOf: 'type',
      htmlType: (type) => (isDiskSnapshot(type) ? false : INPUT_TYPES.HIDDEN),
      values: diskOptions,
      validation: string().when('type', {
        is: SNAPSHOT_TYPE.DISK,
        then: (schema) => schema.required(),
      }),
      grid: { md: 12 },
    },
    {
      name: 'name',
      label: `${T.Name} (${T.Optional.toLowerCase()})`,
      type: INPUT_TYPES.TEXT,
      placeholder: T.SnapshotNameGeneratedConcept,
      validation: string().trim().notRequired(),
      grid: { md: 12 },
    },
    {
      name: 'QUIESCE',
      label: T.QuiesceGuestFilesystems,
      tooltip: T.QuiesceGuestFilesystemsConcept,
      type: INPUT_TYPES.AUTOCOMPLETE,
      optionsOnly: true,
      notNull: true,
      values: QUIESCE_OPTIONS,
      dependOf: 'type',
      htmlType: (type) =>
        isDiskSnapshot(type) && supportsQuiesce ? false : INPUT_TYPES.HIDDEN,
      validation: string().oneOf(QUIESCE_OPTIONS.map(({ value }) => value)),
      grid: { md: 12 },
    },
  ]

  const onSubmit = async ({ type, name, DISK_ID, QUIESCE }) => {
    if (!isAllowedType(type)) return

    if (
      isDiskSnapshot(type) &&
      (!disks.some((disk) => String(disk?.DISK_ID) === String(DISK_ID)) ||
        (isDiskSpecific && String(DISK_ID) !== String(initialDiskId)))
    )
      return

    const action = actions[actionForType[type]]
    const result = await action.mutate(
      type === SNAPSHOT_TYPE.DISK
        ? { DISK_ID, NAME: name, ...(supportsQuiesce && { QUIESCE }) }
        : { name }
    )

    if (result && !result.error) {
      onSuccess?.(action?.success)
      onCancel?.()
    }
  }

  return (
    <SimpleFormDialog
      open
      title={T.CreateSnapshot}
      fields={fields}
      resolver={() =>
        object({
          type: string()
            .oneOf(Object.values(SNAPSHOT_TYPE).filter(isAllowedType))
            .required(),
          DISK_ID: string().when('type', {
            is: SNAPSHOT_TYPE.DISK,
            then: (schema) =>
              schema
                .oneOf(
                  isDiskSpecific
                    ? [String(initialDiskId)]
                    : disks.map((disk) => String(disk.DISK_ID))
                )
                .required(),
          }),
          name: string().trim().notRequired(),
          QUIESCE: string()
            .oneOf(QUIESCE_OPTIONS.map(({ value }) => value))
            .default('NONE'),
        })
      }
      defaultValues={{
        type: selectedInitialType,
        DISK_ID: String(initialDiskId ?? disks[0]?.DISK_ID ?? ''),
        name: '',
        QUIESCE: 'NONE',
      }}
      onSubmit={onSubmit}
      onCancel={onCancel}
      confirmLabel={T.CreateSnapshot}
      dataCy="snapshot-create-dialog"
      sx={{
        width: '560px',
        padding: '24px',
        maxHeight: 'calc(100vh - 32px)',
        '& .snapshot-create-description': {
          display: 'block',
        },
      }}
    />
  )
}

SnapshotCreateDialog.propTypes = {
  actions: PropTypes.object,
  config: PropTypes.object,
  initialDiskId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  initialType: PropTypes.oneOf(Object.values(SNAPSHOT_TYPE)),
  onCancel: PropTypes.func,
  onSuccess: PropTypes.func,
  selectedVm: PropTypes.object,
}

export { SNAPSHOT_TYPE }
