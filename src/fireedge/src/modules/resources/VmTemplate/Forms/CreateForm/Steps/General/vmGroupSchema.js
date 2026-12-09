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
import { string } from 'yup'

import { VmGroupAPI } from '@FeaturesModule'
import { OPTION_SORTERS, Field, arrayToOptions } from '@UtilsModule'
import { T, INPUT_TYPES } from '@ConstantsModule'

/** @type {Field} VM Group field */
export const VM_GROUP_FIELD = {
  name: 'VMGROUP.VMGROUP_ID',
  label: T.AssociateToVMGroup,
  type: INPUT_TYPES.AUTOCOMPLETE,
  optionsOnly: true,
  values: () => {
    const { data: vmGroups = [] } = VmGroupAPI.useGetVMGroupsQuery()

    return arrayToOptions(vmGroups, {
      addEmpty: false,
      getText: ({ ID, NAME }) => `#${ID} ${NAME}`,
      getValue: ({ ID }) => ID,
      sorter: OPTION_SORTERS.numeric,
    })
  },
  grid: { md: 12 },
  validation: string()
    .trim()
    .nullable()
    .notRequired()
    .afterSubmit((value) => value ?? undefined)
    .default(() => undefined),
}

const hasVmGroup = (vmGroup) =>
  vmGroup !== undefined && vmGroup !== null && vmGroup !== ''

let previousVmGroup

/** Reset the VM Group watcher when creating a new form. */
export const resetVmGroupWatcher = () => {
  previousVmGroup = undefined
}

/** @type {Field} Role field */
export const ROLE_FIELD = {
  name: 'VMGROUP.ROLE',
  label: T.Role,
  type: INPUT_TYPES.AUTOCOMPLETE,
  optionsOnly: true,
  clearInvalid: (vmGroup) => !hasVmGroup(vmGroup),
  dependOf: VM_GROUP_FIELD.name,
  fieldProps: (vmGroup) => ({ isRequired: hasVmGroup(vmGroup) }),
  watcher: (vmGroup, { name, formContext }) => {
    const vmGroupChanged =
      previousVmGroup !== undefined &&
      String(previousVmGroup) !== String(vmGroup)

    previousVmGroup = vmGroup

    if (!vmGroupChanged) return undefined

    formContext.clearErrors(name)

    return ''
  },
  htmlType: (vmGroup) => (hasVmGroup(vmGroup) ? undefined : INPUT_TYPES.HIDDEN),
  values: (vmGroupSelected) => {
    const { data: vmGroups = [] } = VmGroupAPI.useGetVMGroupsQuery()

    const roles = vmGroups
      ?.filter(({ ID }) => ID === vmGroupSelected)
      ?.map(({ ROLES }) =>
        [ROLES?.ROLE ?? []].flat().map(({ NAME: ROLE_NAME }) => ROLE_NAME)
      )
      ?.flat()

    return arrayToOptions(roles, { addEmpty: false })
  },
  grid: { md: 12 },
  validation: string()
    .trim()
    .nullable()
    .default(() => undefined)
    .when('VMGROUP_ID', (vmGroup, schema) =>
      hasVmGroup(vmGroup) ? schema.required() : schema
    ),
}

/** @type {Field[]} List of VM Group fields */
export const FIELDS = [VM_GROUP_FIELD, ROLE_FIELD]
