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

import { useTranslation } from '@ProvidersModule'
import { ReactElement, useCallback, useEffect, useMemo } from 'react'
import { useLocation } from 'react-router'
import { Box } from '@mui/material'
import {
  ResourceContainer,
  Table,
  List,
  AlertNotification,
} from '@ComponentsModule'
import { RESOURCE_NAMES, T, TABLE_VIEW_MODE } from '@ConstantsModule'
import {
  hookTable,
  getHookCategoryTag,
  getHookCategoryTags,
  getHookStateResource,
  getHookTriggerLabel,
  getHookTypeLabel,
  getLatestHookExecutions,
  hasHookId,
  isHookLocked,
} from '@ModelsModule'
import {
  HookAPI,
  useFunctionality,
  useFunctionalityApi,
  useViews,
  useGeneral,
} from '@FeaturesModule'
import { Hook } from '@ResourcesModule'
import { DetailsDrawer } from '@modules/containers/Hooks/Details'
import { HookListToolbar } from '@modules/containers/Hooks/ListToolbar'

const filterAllText = {
  type: T.HookAllTypes,
  resource: T.HookAllResources,
}

/**
 * Displays the list of Hooks.
 *
 * @returns {ReactElement} Hooks list
 */
export function Hooks() {
  const { translate } = useTranslation()

  const location = useLocation()
  const { zone } = useGeneral()
  const {
    searchExpression,
    sortExpression,
    filterExpression,
    selectedItems,
    containerView,
  } = useFunctionality()
  const { setSelectedItems } = useFunctionalityApi()
  const { getResourceView } = useViews()
  const view = getResourceView(RESOURCE_NAMES.HOOK)
  const query = hookTable.useData({ zone })
  const logs = HookAPI.useGetHookLogsQuery({ zone })
  useEffect(() => {
    const selected = location.state?.selectedHookId
    if (hasHookId(selected)) setSelectedItems([String(selected)])
  }, [location.state?.selectedHookId, zone])
  const data = useMemo(() => {
    const latest = getLatestHookExecutions(logs.currentData ?? [])

    return (query.currentData ?? []).map((hook) => ({
      ...hook,
      _lastExecution: latest[String(hook.ID)],
      _historyError: logs.isError,
      _historyLoading: logs.isFetching || !logs.currentData,
    }))
  }, [query.currentData, logs.currentData, logs.isError, logs.isFetching])
  const filterOptions = useMemo(
    () =>
      hookTable
        .filterOptions(data, view?.filters, undefined, [
          {
            id: 'resource',
            header: T.Resource,
            accessorFn: getHookStateResource,
          },
          {
            id: 'locked',
            header: T.Locked,
            accessorFn: (hook) => (isHookLocked(hook) ? T.Locked : T.Unlocked),
          },
        ])
        .map((filter) => {
          if (filter.id === 'locked') return { ...filter, allText: T.All }

          const allText = filterAllText[filter.id]
          if (!allText) return filter

          return {
            ...filter,
            allText,
            options: filter.options.map((option) => {
              const { label, status } = getHookCategoryTag(
                option.value,
                filter.id,
                translate
              )
              const paletteKey = status === 'default' ? 'primary' : status

              return {
                ...option,
                text: label,
                startIcon: (
                  <Box
                    component="span"
                    aria-hidden="true"
                    width={10}
                    height={10}
                    border={1}
                    borderRadius="50%"
                    borderColor={`border.${paletteKey}`}
                    bgcolor={`surface.${paletteKey}`}
                  />
                ),
              }
            }),
          }
        }),
    [data, view?.filters, translate]
  )
  const items = useMemo(() => {
    const search = String(searchExpression ?? '')
      .trim()
      .toLowerCase()
    const filteredData = search
      ? data.filter((hook) =>
          [
            hook.ID,
            hook.NAME,
            hook.UNAME ?? hook.UID,
            hook.GNAME ?? hook.GID,
            hook.TYPE,
            getHookTypeLabel(hook.TYPE, translate),
            ...getHookCategoryTags(hook, translate).map(({ label }) => label),
            getHookTriggerLabel(hook, translate),
            hook.TEMPLATE?.RESOURCE,
            hook.TEMPLATE?.COMMAND,
          ]
            .filter((value) => value || value === 0)
            .some((value) => String(value).toLowerCase().includes(search))
        )
      : data

    const filteredByFilters = hookTable.filterData(
      filteredData,
      filterExpression,
      filterOptions
    )

    return hookTable.sortData(filteredByFilters, sortExpression)
  }, [
    data,
    searchExpression,
    filterExpression,
    filterOptions,
    sortExpression,
    translate,
  ])
  const selectedItemIds = useMemo(
    () => new Set((selectedItems ?? []).map(String)),
    [selectedItems]
  )
  const rowSelection = useMemo(
    () => Object.fromEntries([...selectedItemIds].map((id) => [id, true])),
    [selectedItemIds]
  )
  const selectedHooks = useMemo(
    () => items.filter(({ ID }) => selectedItemIds.has(String(ID))),
    [items, selectedItemIds]
  )
  useEffect(() => {
    if (!query.isSuccess || query.isFetching || !selectedItems?.length) return

    const existing = new Set(data.map((hook) => String(hook.ID)))
    const valid = selectedItems.map(String).filter((id) => existing.has(id))
    if (valid.length === selectedItems.length) return

    setSelectedItems(valid)
  }, [query.isSuccess, query.isFetching, data, selectedItems])
  const handleRowSelectionChange = useCallback(
    (updater) => {
      const next =
        typeof updater === 'function' ? updater(rowSelection) : updater
      setSelectedItems(Object.keys(next).filter((id) => next[id]))
    },
    [rowSelection, setSelectedItems]
  )
  const handleSelect = (ID) => {
    const id = String(ID)
    setSelectedItems(
      selectedItemIds.size === 1 && selectedItemIds.has(id) ? [] : [id]
    )
  }
  const refresh = () => {
    query.refetch()
    logs.refetch()
  }
  const showingCachedList = query.isError && data.length > 0

  return (
    <ResourceContainer
      dataCy={hookTable.dataCy}
      resourceName={T.HookListName}
      isRefreshing={query.isFetching || logs.isFetching}
      filterOptions={filterOptions}
      slots={[
        [
          HookListToolbar,
          {
            filterOptions,
            sortOptions: hookTable.sortOptions(),
            onRefresh: refresh,
            isRefreshing: query.isFetching || logs.isFetching,
          },
        ],
      ]}
      count={items.length}
      selectedCount={selectedHooks.length}
      onSelectAll={(checked) =>
        setSelectedItems(checked ? items.map((hook) => String(hook.ID)) : [])
      }
      unavailableMessage={
        query.isError && !showingCachedList ? T.SomethingWrong : undefined
      }
    >
      {showingCachedList && (
        <AlertNotification
          type="secondary"
          status="warning"
          title={T.HookRefreshError}
          description={T.HookCachedListDescription}
          isDismissible={false}
        />
      )}
      {containerView === TABLE_VIEW_MODE.LIST ? (
        <Table
          columns={hookTable.columns()}
          data={items}
          dataCy={hookTable.dataCy}
          isLoading={query.isFetching}
          getRowId={(row) => String(row.ID)}
          onRowClick={(row) => handleSelect(row.ID)}
          isRowsSelectable
          isMultiRowSelection
          isCopyColumn
          onRowSelectionChange={handleRowSelectionChange}
          rowSelection={rowSelection}
          size="medium"
          defaultPageSize={25}
          isFullHeight
        />
      ) : (
        <List isRowIndicatorDisabled isLoading={query.isFetching}>
          {items.map((hook) => (
            <Hook.Card
              key={hook.ID}
              hook={hook}
              dataCy={`hook-card-${hook.ID}`}
              isSelected={selectedItemIds.has(String(hook.ID))}
              onClick={() => handleSelect(hook.ID)}
              onCheck={() =>
                setSelectedItems(
                  selectedItemIds.has(String(hook.ID))
                    ? [...selectedItemIds].filter(
                        (id) => id !== String(hook.ID)
                      )
                    : [...selectedItemIds, String(hook.ID)]
                )
              }
            />
          ))}
        </List>
      )}
      <DetailsDrawer
        key={zone}
        selectedHooks={selectedHooks}
        handleClose={() => setSelectedItems([])}
        handleSelect={handleSelect}
        handleDeselect={(id) =>
          setSelectedItems(
            [...selectedItemIds].filter((item) => item !== String(id))
          )
        }
      />
    </ResourceContainer>
  )
}
