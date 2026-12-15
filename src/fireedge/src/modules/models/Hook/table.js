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

import { ReactNode } from 'react'
import PropTypes from 'prop-types'
import { T } from '@ConstantsModule'
import { Stack } from '@mui/material'
import { Tag } from '@ComponentsModule'
import { HookAPI } from '@FeaturesModule'
import { Translate, useTranslation } from '@ProvidersModule'
import { createTable, timeToString } from '@UtilsModule'
import {
  formatHookLastExecution,
  getHookExecutionState,
} from '@modules/models/Hook/executions'
import {
  getHookCategoryTags,
  getHookTriggerLabel,
} from '@modules/models/Hook/general'

/**
 * Returns the configured event for searching and sorting.
 *
 * @param {object} hook - Hook returned by the API
 * @returns {string} Configured trigger
 */
export const getHookTrigger = (hook) => {
  const template = hook?.TEMPLATE ?? {}
  const type = String(hook?.TYPE ?? '').toLowerCase()

  if (type === 'api') {
    return template.CALL ?? ''
  }

  if (type === 'state') {
    return [template.RESOURCE, template.STATE, template.LCM_STATE]
      .filter((value) => value !== undefined && value !== null && value !== '')
      .join(' / ')
  }

  return ''
}

/**
 * Renders the configured trigger using translated descriptions.
 *
 * @param {object} props - Cell properties
 * @param {object} props.hook - Hook returned by the API
 * @returns {ReactNode} Trigger description
 */
const TriggerCell = ({ hook }) => {
  const { translate } = useTranslation()

  return getHookTriggerLabel(hook, translate)
}

/**
 * Displays the category tags in the type column.
 *
 * @param {object} props - Cell properties
 * @param {object} props.row - Table row containing the stored Hook
 * @returns {ReactNode} Type and resource tags
 */
const HookTypeCell = ({ row }) => {
  const { translate } = useTranslation()

  return (
    <Stack direction="row" gap={0.5} flexWrap="wrap">
      {getHookCategoryTags(row.original, translate).map(
        ({ label, status }, index) => (
          <Tag key={index} status={status}>
            {label}
          </Tag>
        )
      )}
    </Stack>
  )
}
HookTypeCell.propTypes = {
  row: PropTypes.shape({ original: PropTypes.object.isRequired }).isRequired,
}

/**
 * Renders the trigger cell.
 *
 * @param {object} context - Table cell context
 * @param {object} context.row - Table row containing the original hook
 * @returns {ReactNode} Trigger description
 */
const renderHookTriggerCell = ({ row }) => <TriggerCell hook={row.original} />

/**
 * @param {object} props - Tag properties.
 * @param {object} [props.record] - Retained execution record.
 * @param {string} [props.title] - Tooltip shown for the latest execution.
 * @returns {ReactNode} Execution result tag.
 */
const HookExecutionTag = ({ record, title }) => {
  const { status, text } = getHookExecutionState(record)

  return (
    <Tag status={status} title={title}>
      <Translate word={text} />
    </Tag>
  )
}
HookExecutionTag.propTypes = {
  record: PropTypes.object,
  title: PropTypes.string,
}

/**
 * Renders the last retained execution result.
 *
 * @param {object} context - Table cell context
 * @param {object} context.row - Original hook row
 * @returns {ReactNode} Execution result
 */
const renderLastExecution = ({ row }) => {
  const hook = row.original
  if (hook._historyError) return <Translate word={T.HookUnavailable} />
  if (hook._historyLoading) return <Translate word={T.Loading} />

  return (
    <HookExecutionTag
      record={hook._lastExecution}
      title={formatHookLastExecution(hook._lastExecution?.TIMESTAMP)}
    />
  )
}

export const HOOK_COLUMNS = [
  {
    header: T.ID,
    accessorKey: 'ID',
    id: 'id',
    sortType: 'number',
    grow: false,
  },
  {
    header: T.Name,
    accessorKey: 'NAME',
    id: 'name',
    truncate: true,
  },
  {
    header: T.Type,
    accessorKey: 'TYPE',
    id: 'type',
    grow: false,
    cell: HookTypeCell,
  },
  {
    header: T.HookTrigger,
    id: 'trigger',
    accessorFn: getHookTrigger,
    cell: renderHookTriggerCell,
    truncate: true,
  },
  {
    header: T.HookLastExecution,
    id: 'lastExecution',
    /**
     * @param {object} hook - Hook with its last execution
     * @returns {string|undefined} Execution timestamp
     */
    accessorFn: (hook) => hook._lastExecution?.TIMESTAMP,
    enableSorting: false,
    meta: { disableCellTooltip: true },
    cell: renderLastExecution,
  },
]

export const HOOK_EXECUTION_COLUMNS = [
  {
    header: T.ID,
    accessorKey: 'EXECUTION_ID',
    id: 'execution',
    enableColumnFilter: false,
    sortingFn: 'alphanumeric',
  },
  {
    header: T.Timestamp,
    /**
     * @param {object} record - Retained execution record.
     * @returns {string} Formatted timestamp for the cell and its tooltip.
     */
    accessorFn: (record) => timeToString(record.TIMESTAMP),
    id: 'time',
    enableColumnFilter: false,
    enableSorting: false,
  },
  {
    header: T.HookResult,
    id: 'result',
    /**
     * @param {object} row - Execution record
     * @returns {string} Execution result label
     */
    accessorFn: (row) => getHookExecutionState(row).text,
    /**
     * @param {object} context - Result cell context
     * @param {object} context.row - Table row containing the execution
     * @returns {ReactNode} Execution result tag
     */
    cell: ({ row }) => <HookExecutionTag record={row.original} />,
  },
  {
    header: T.HookExitCode,
    id: 'code',
    enableColumnFilter: false,
    enableSorting: false,
    /**
     * @param {object} row - Execution record
     * @returns {string|number} Recorded exit code
     */
    accessorFn: (row) => row.EXECUTION_RESULT?.CODE ?? '—',
  },
]

export const hookTable = createTable(HOOK_COLUMNS, HookAPI.useGetHooksQuery, {
  dataCy: 'hooks',
})

export const hookExecutionsTable = createTable(
  HOOK_EXECUTION_COLUMNS,
  HookAPI.useGetHookLogsQuery,
  { dataCy: 'hook-executions' }
)
