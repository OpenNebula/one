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

import { ReactElement, useMemo } from 'react'
import { useResourceSingleViewContext, useTranslation } from '@ProvidersModule'
import { AlertNotification, EmptyContent, Table, Text } from '@ComponentsModule'
import {
  RESOURCE_NAMES,
  T,
  TEXT_VARIANTS,
  TEXT_WEIGHTS,
} from '@ConstantsModule'
import { hasHookId, hookExecutionsTable } from '@ModelsModule'
import PropTypes from 'prop-types'
import { Stack } from '@mui/material'

/**
 * Displays the executions tab for a hook.
 *
 * @param {object} props - Tab properties.
 * @param {object} props.data - Selected hook and drawer context.
 * @returns {ReactElement} Execution history.
 */
export const Executions = ({ data }) => {
  const { translate } = useTranslation()

  const id = data.selected?.ID
  const { currentData, isFetching, isError, isSuccess, refetch } =
    hookExecutionsTable.useData(
      { id, zone: data.zone },
      { skip: !hasHookId(id), refetchOnMountOrArgChange: true }
    )
  const { openResourceSingleView, popResourceSingleView } =
    useResourceSingleViewContext()
  const records = useMemo(
    () =>
      [...(currentData ?? [])].sort(
        (a, b) =>
          Number(b.TIMESTAMP) - Number(a.TIMESTAMP) ||
          Number(b.EXECUTION_ID) - Number(a.EXECUTION_ID)
      ),
    [currentData]
  )
  const columns = useMemo(() => hookExecutionsTable.columns(), [])
  const openExecution = (record) => {
    const title = `${translate(T.Execution)} #${record.EXECUTION_ID}`
    openResourceSingleView(
      RESOURCE_NAMES.HOOK_EXECUTION,
      {
        ID: `${id}-${record.EXECUTION_ID}`,
        NAME: title,
        record,
        hook: data.selected,
      },
      {
        breadcrumbs: [
          {
            label: translate(T.HookExecutions),
            onClick: popResourceSingleView,
          },
          { label: title },
        ],
      }
    )
  }

  if (isSuccess && !isFetching && !records.length) {
    return (
      <Stack alignItems="center" justifyContent="center">
        <EmptyContent title={T.HookNoExecutions} subtitle={null} />
      </Stack>
    )
  }

  return (
    <Stack spacing={2}>
      <Text
        value={T.HookExecutionHistory}
        variant={TEXT_VARIANTS.H6}
        weight={TEXT_WEIGHTS.SEMIBOLD}
      />
      {isError ? (
        <AlertNotification
          type="secondary"
          status="error"
          isDismissible={false}
          description={T.HookHistoryLoadError}
        />
      ) : (
        <Stack
          spacing={1.5}
          sx={{ '& > [data-cy] > .selection-hint': { display: 'none' } }}
        >
          <Text
            value={T.HookExecutionSelectionHint}
            variant={TEXT_VARIANTS.CAPTION}
          />
          <Table
            columns={columns}
            data={records}
            getRowId={(row) => String(row.EXECUTION_ID)}
            isRowsSelectable
            onRowClick={openExecution}
            isLoading={isFetching && !currentData}
            onRefresh={refetch}
            isRefreshing={isFetching}
            isEnableSearchBar
            isEnableFilters
            isEnableSort
            autoResetPageIndex
            size="medium"
            defaultPageSize={10}
            dataCy={hookExecutionsTable.dataCy}
          />
        </Stack>
      )}
      <Text
        value={T.HookHistoryRetentionDescription}
        variant={TEXT_VARIANTS.CAPTION}
      />
    </Stack>
  )
}
Executions.propTypes = { data: PropTypes.object.isRequired }
Executions.id = 'executions'
Executions.title = T.HookExecutions
