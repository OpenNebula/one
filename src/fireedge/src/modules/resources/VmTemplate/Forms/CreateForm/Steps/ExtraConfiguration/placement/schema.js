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
import { Server, HardDrive } from 'iconoir-react'
import { string, array, boolean } from 'yup'

import {
  OPTION_SORTERS,
  Field,
  Section,
  arrayToOptions,
  disableFields,
} from '@UtilsModule'
import {
  clusterTable as clTable,
  hostSelectionTable as hsTable,
  datastoreTable as dsTable,
} from '@ModelsModule'
import { T, INPUT_TYPES } from '@ConstantsModule'

const DS_POLICY_DESCRIPTIONS = {
  '-FREE_MB': T.DatastorePolicyPackingConcept,
  FREE_MB: T.DatastorePolicyStripingConcept,
}

const HOST_POLICY_DESCRIPTIONS = {
  RUNNING_VMS: T.HostPolicyPackingConcept,
  '-RUNNING_VMS': T.HostPolicyStripingConcept,
  FREE_CPU: T.HostPolicyLoadAwareConcept,
}

const PLACEMENT_TYPE_ICONS = {
  [T.SelectCluster]: Server,
  [T.SelectHost]: HardDrive,
}

const datastoreSelectionTable = {
  ...dsTable,
  columns: () =>
    dsTable
      .columns()
      .filter(({ id }) => !['owner', 'group', 'labels'].includes(id)),
}

/** @type {Field} OneDRS migration field */
const ONEDRS_BLOCKED_FIELD = {
  name: 'ONEDRS_BLOCKED',
  label: T.PreventDrsMigrations,
  tooltip: T.PreventDrsMigrationsConcept,
  type: INPUT_TYPES.SWITCH,
  validation: boolean().yesOrNo().notRequired(),
  grid: { xs: 12, md: 12 },
}

/**
 * Add or replace the hypervisor type in SCHED_REQUIREMENTS attribute.
 *
 * @param {string} schedRequirements - Actual value
 * @param {string} hypervisor - Value of the hypervisor
 * @returns {string} - The result after replace or add the new hypervsior
 */
const addHypervisorRequirement = (schedRequirements, hypervisor) => {
  // Regular expression pattern to match (HYPERVISOR=VALUE)

  const regexPattern = /HYPERVISOR=(kvm|dummy|lxc|qemu)/

  // If exists a condition with hypervisor, replace the type. If not, add the hypervisor type.
  if (regexPattern.test(schedRequirements)) {
    // Replace the matched pattern with the new hypervisor
    return schedRequirements.replace(regexPattern, 'HYPERVISOR=' + hypervisor)
  } else {
    // Add the condition only
    if (!hypervisor) {
      return `${schedRequirements}`
    }

    return schedRequirements
      ? `HYPERVISOR=${hypervisor} & ${schedRequirements}`
      : `HYPERVISOR=${hypervisor}`
  }
}

/** @type {Field} Host requirement field */
const HOST_REQ_FIELD = (isUpdate, modifiedFields, instantiate) => ({
  name: 'SCHED_REQUIREMENTS',
  label: T.HostReqExpression,
  tooltip: T.HostReqExpressionConcept,
  type: INPUT_TYPES.TEXT,
  dependOf: [
    '$general.HYPERVISOR',
    '$extra.PLACEMENT_CLUSTER_TABLE',
    '$extra.PLACEMENT_HOST_TABLE',
    '$extra.CLUSTER_HOST_TYPE',
  ],

  watcher: (dependencies, { formContext }) => {
    const [hypervisor, clusterTable, hostTable, clusterHostType] = dependencies

    const clusterHostTable = clusterHostType?.includes(T.Cluster)
      ? clusterTable
      : hostTable

    const tableType = clusterHostType?.includes(T.Cluster) ? 'CLUSTER' : 'HOST'
    const regexPattern =
      tableType === 'HOST'
        ? /\b(?:HOST_ID|ID)\s*=\s*(\d+)/
        : /\bCLUSTER_ID\s*=\s*(\d+)/

    const actualValue = formContext.getValues('extra.SCHED_REQUIREMENTS')

    const parts = actualValue
      ?.split('&')
      ?.flatMap((part) => part.split('|'))
      ?.map((part) => part?.trim())
      ?.filter(Boolean)

    const matchedParts = parts?.filter((part) => regexPattern.test(part))
    const nonMatchedParts = parts?.filter((part) => !regexPattern.test(part))

    const matchedIDs = matchedParts
      ?.map((part) => part.match(/\d+/)?.[0])
      ?.filter(Boolean)

    const remainingIDs =
      clusterHostTable?.filter((id) => matchedIDs?.includes(id)) ?? []

    const filteredMatchedParts = matchedParts
      ?.map((part) => part.match(/\d+/)?.[0])
      ?.filter((id) => id && remainingIDs?.includes(id))
      ?.map((id) => `(${tableType === 'HOST' ? 'ID' : 'CLUSTER_ID'} = ${id})`)

    const newExpressions = clusterHostTable
      ?.filter((id) => !remainingIDs.includes(id))
      .map((id) => `(${tableType === 'HOST' ? 'ID' : 'CLUSTER_ID'} = ${id})`)

    const updatedParts = [
      ...(nonMatchedParts ?? []),
      ...(filteredMatchedParts ?? []),
      ...(newExpressions ?? []),
    ]

    const updatedPartsWithoutHypervisor = updatedParts.filter(
      (part) => !part.includes('HYPERVISOR=')
    )

    const hypervisorCondition =
      updatedParts.find((part) => part.includes('HYPERVISOR=')) ??
      (hypervisor && `HYPERVISOR=${hypervisor}`)

    const updatedValue =
      updatedPartsWithoutHypervisor.length > 0
        ? hypervisorCondition
          ? `${hypervisorCondition} & ${updatedPartsWithoutHypervisor.join(
              ' | '
            )}`
          : `${updatedPartsWithoutHypervisor.join(' | ')}`
        : hypervisorCondition

    const hasHypervisorCondition = actualValue?.includes(
      `HYPERVISOR=${hypervisor}`
    )

    // Add the hypervisor condition only if it doesn't exist
    let finalValue = updatedValue
    if ((!hasHypervisorCondition || !isUpdate) && hypervisor) {
      finalValue = addHypervisorRequirement(updatedValue, hypervisor)
    }

    return finalValue
  },
  validation: string()
    .trim()
    .notRequired()
    .afterSubmit((value, { context }) => {
      // After submit case exists because if the user don't enter on Placement section, the watcher function will not be executed

      // Instantiate not use default values
      if (instantiate) return value

      // Check if SCHED_REQUIREMENTS was changed by the user
      const schedRequirementsHasChanged =
        modifiedFields?.extra?.Placement?.SCHED_REQUIREMENTS

      // Check if the hypervisor was change by the user
      const hypervisorHasChanged = modifiedFields?.general?.HYPERVISOR

      // Replace or add hyperviosr condition
      if (
        (!isUpdate && !schedRequirementsHasChanged) ||
        (isUpdate && hypervisorHasChanged && !schedRequirementsHasChanged)
      ) {
        return addHypervisorRequirement(value, context.general.HYPERVISOR)
      }

      return value
    }),
  grid: { xs: 12, md: 12 },
})

/** @type {Field} Host policy type field */
const HOST_POLICY_TYPE_FIELD = {
  name: 'HOST_POLICY_TYPE',
  label: T.HostPolicy,
  type: INPUT_TYPES.RADIO,
  defaultValueProp: '',
  values: () =>
    arrayToOptions([T.Packing, T.Stripping, T.LoadAware], {
      addEmpty: false,
      sorter: OPTION_SORTERS.unsort,
      getText: (opt) => opt,
      getValue: (_opt, idx) =>
        ['RUNNING_VMS', '-RUNNING_VMS', 'FREE_CPU']?.[idx] ?? '',
    }).map((option) => ({
      ...option,
      description: HOST_POLICY_DESCRIPTIONS[option.value],
    })),
  validation: string().trim().notRequired(),
  grid: { xs: 12, md: 12 },
}

/** @type {Field} DS policy type field */
const DS_POLICY_TYPE_FIELD = {
  name: 'DS_POLICY_TYPE',
  label: T.DatastorePolicy,
  type: INPUT_TYPES.RADIO,
  defaultValueProp: '',
  values: () =>
    arrayToOptions([T.Packing, T.Stripping], {
      addEmpty: false,
      sorter: OPTION_SORTERS.unsort,
      getText: (opt) => opt,
      getValue: (_opt, idx) => ['-FREE_MB', 'FREE_MB']?.[idx] ?? '',
    }).map((option) => ({
      ...option,
      description: DS_POLICY_DESCRIPTIONS[option.value],
    })),
  validation: string().trim().notRequired(),
  grid: { xs: 12, md: 12 },
}

/** @type {Field} Host rank requirement field */
const HOST_RANK_FIELD = {
  name: 'SCHED_RANK',
  label: T.HostPolicyExpression,
  dependOf: 'HOST_POLICY_TYPE',
  tooltip: T.HostPolicyExpressionConcept,
  type: INPUT_TYPES.TEXT,
  watcher: (hostPolicyType) => `${hostPolicyType} `,
  validation: string().trim().notRequired(),
  grid: { xs: 12, md: 12 },
}

/** @type {Field} Datastore requirement field */
const DS_REQ_FIELD = {
  dependOf: 'DS_TABLE',
  name: 'SCHED_DS_REQUIREMENTS',
  label: T.DatastoreReqExpression,
  tooltip: T.DatastoreReqExpressionConcept,
  watcher: (dsArray) => dsArray?.map((ds) => `ID="${ds}"`).join('|'),
  type: INPUT_TYPES.TEXT,
  validation: string().trim().notRequired(),
  grid: { xs: 12, md: 12 },
}

/** @type {Field} Datastore rank requirement field */
const DS_RANK_FIELD = {
  name: 'SCHED_DS_RANK',
  dependOf: 'DS_POLICY_TYPE',
  label: T.DatastorePolicyExpression,
  watcher: (dsPolicyType) => `${dsPolicyType} `,
  tooltip: T.DatastorePolicyExpressionConcept,
  type: INPUT_TYPES.TEXT,
  validation: string().trim().notRequired(),
  grid: { xs: 12, md: 12 },
}

/** @type {Field} Type field */
const TABLE_TYPE = {
  name: 'CLUSTER_HOST_TYPE',
  label: T.Scope,
  type: INPUT_TYPES.BUTTON_GROUP,
  values: arrayToOptions([T.SelectCluster, T.SelectHost], {
    addEmpty: false,
    sorter: OPTION_SORTERS.unsort,
  }).map((option) => ({
    ...option,
    startIcon: PLACEMENT_TYPE_ICONS[option.value],
  })),
  validation: string()
    .trim()
    .required()
    .default(() => T.SelectCluster),
  notNull: true,
  defaultValue: T.SelectCluster,
  grid: { xs: 12, md: 12 },
}

/** @type {Field} Cluster selection field */
const CLUSTER_TABLE = {
  name: 'PLACEMENT_CLUSTER_TABLE',
  dependOf: 'CLUSTER_HOST_TYPE',
  type: INPUT_TYPES.TABLE,
  model: clTable,
  htmlType: (tableType) =>
    !tableType?.includes(T.Cluster) && INPUT_TYPES.HIDDEN,
  singleSelect: false,
  fieldProps: {
    preserveState: true,
  },
  validation: array(string().trim())
    .required()
    .default(() => undefined),
  grid: { xs: 12, md: 12 },
}

/** @type {Field} Cluster selection field */
const HOST_TABLE = {
  name: 'PLACEMENT_HOST_TABLE',
  dependOf: 'CLUSTER_HOST_TYPE',
  type: INPUT_TYPES.TABLE,
  model: hsTable,
  htmlType: (tableType) => !tableType?.includes(T.Host) && INPUT_TYPES.HIDDEN,
  singleSelect: false,
  fieldProps: {
    preserveState: true,
  },
  validation: array(string().trim())
    .required()
    .default(() => undefined),
  grid: { xs: 12, md: 12 },
}

/** @type {Field} Cluster selection field */
const DS_TABLE = {
  name: 'DS_TABLE',
  type: INPUT_TYPES.TABLE,
  model: datastoreSelectionTable,
  singleSelect: false,
  fieldProps: {
    preserveState: true,
  },
  validation: array(string().trim())
    .required()
    .default(() => undefined),
  grid: { xs: 12, md: 12 },
}

/** @type {Section[]} Sections */
const SECTIONS = (oneConfig, adminGroup, isUpdate, modifiedFields) => [
  {
    id: 'placement-host',
    legend: T.HostRequirements,
    fields: disableFields(
      [
        ONEDRS_BLOCKED_FIELD,
        TABLE_TYPE,
        CLUSTER_TABLE,
        HOST_TABLE,
        HOST_REQ_FIELD(isUpdate, modifiedFields),
        HOST_POLICY_TYPE_FIELD,
        HOST_RANK_FIELD,
      ],
      '',
      oneConfig,
      adminGroup
    ),
  },
  {
    id: 'placement-ds',
    legend: T.DatastoreRequirements,
    fields: disableFields(
      [DS_TABLE, DS_REQ_FIELD, DS_POLICY_TYPE_FIELD, DS_RANK_FIELD],
      '',
      oneConfig,
      adminGroup
    ),
  },
]

/** @type {Field[]} List of Placement fields */
const FIELDS = ({ isUpdate, modifiedFields, instantiate }) => [
  ONEDRS_BLOCKED_FIELD,
  HOST_REQ_FIELD(isUpdate, modifiedFields, instantiate),
  HOST_RANK_FIELD,
  DS_REQ_FIELD,
  DS_RANK_FIELD,
]

export { ONEDRS_BLOCKED_FIELD, SECTIONS, FIELDS }
