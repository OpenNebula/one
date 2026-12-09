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

import { List, ResourceContainer, Table } from '@ComponentsModule'
import { PATH, RESOURCE_NAMES, T, TABLE_VIEW_MODE } from '@ConstantsModule'
import {
  useFunctionality,
  useFunctionalityApi,
  useViews,
} from '@FeaturesModule'
import { llmModelsTable, getOneLlmModelSearchValue } from '@ModelsModule'
import { useHistory } from 'react-router-dom'
import { OneLlmModel } from '@ResourcesModule'
import { DetailsDrawer } from '@modules/containers/OneLLM/Models/Details'
import { ReactElement, useCallback, useMemo } from 'react'

/**
 * Displays a list of registered LLM models.
 *
 * @returns {ReactElement} Models list
 */
export function LlmModels() {
  const history = useHistory()
  const {
    searchExpression,
    sortExpression,
    filterExpression,
    selectedItems,
    containerView,
  } = useFunctionality()
  const { setSelectedItems } = useFunctionalityApi()
  const { getResourceView } = useViews()
  const resourceViewFilters = getResourceView(
    RESOURCE_NAMES.ONELLM_MODEL
  )?.filters
  const availableActions =
    getResourceView(RESOURCE_NAMES.ONELLM_MODEL)?.actions ?? {}
  const handleCreate = useCallback(
    () => history.push(PATH.ONELLM.MODELS.CREATE),
    [history]
  )
  const canCreate = availableActions.create_dialog === true

  const {
    data = [],
    isError: listLoadFailed,
    isFetching: isRefreshing,
    refetch: refresh,
    error,
  } = llmModelsTable.useData()

  const filterOptions = useMemo(
    () => llmModelsTable.filterOptions(data, resourceViewFilters),
    [data, resourceViewFilters]
  )

  const items = useMemo(() => {
    const search = String(searchExpression ?? '').toLowerCase()
    const filteredData = search
      ? data?.filter((model) =>
          getOneLlmModelSearchValue(model).includes(search)
        )
      : data

    const filteredByFilters = llmModelsTable.filterData(
      filteredData,
      filterExpression,
      filterOptions
    )

    return llmModelsTable.sortData(filteredByFilters, sortExpression)
  }, [data, searchExpression, sortExpression, filterExpression, filterOptions])

  const rowSelection = useMemo(
    () =>
      Object.fromEntries((selectedItems ?? []).map((id) => [String(id), true])),
    [selectedItems]
  )

  const handleSelect = (ID) => {
    const id = String(ID)

    setSelectedItems(
      selectedItems?.length === 1 && selectedItems?.[0] === id ? [] : [id]
    )
  }

  const selectedData = useMemo(
    () => data.filter(({ id }) => (selectedItems ?? []).includes(String(id))),
    [data, selectedItems]
  )
  const handleClose = () => setSelectedItems([])
  const handleDeselect = (id) =>
    setSelectedItems(selectedItems.filter((value) => value !== String(id)))

  const handleRowSelectionChange = useCallback(
    (updater) => {
      const next =
        typeof updater === 'function' ? updater(rowSelection) : updater
      setSelectedItems(Object.keys(next).filter((id) => next[id]))
    },
    [rowSelection, setSelectedItems]
  )

  return (
    <ResourceContainer
      dataCy={llmModelsTable.dataCy}
      hasLoadError={listLoadFailed}
      resourceName={T.Models}
      onRefresh={refresh}
      isRefreshing={isRefreshing}
      sortOptions={llmModelsTable.sortOptions()}
      filterOptions={filterOptions}
      count={items?.length}
      selectedCount={selectedItems?.length}
      unavailableMessage={
        error?.status === 500 ? T.CannotConnectOneKS : undefined
      }
      onSelectAll={(checked) =>
        setSelectedItems(checked ? items.map(({ id }) => String(id)) : [])
      }
      emptyContentProps={{
        title: data.length === 0 ? T.NoModelsYet : T.NoModelsFound,
        subtitle:
          data.length === 0 ? T.AddModelForDeployment : T.TryDifferentSearch,
        action: canCreate && data.length === 0 ? handleCreate : undefined,
        actionTitle: T.CreateModel,
        actionProps: { dataCy: 'empty-add-model' },
      }}
    >
      {containerView === TABLE_VIEW_MODE.LIST ? (
        <Table
          dataCy={llmModelsTable.dataCy}
          columns={llmModelsTable.columns()}
          data={items}
          isLoading={isRefreshing}
          isRowsSelectable
          isMultiRowSelection
          isCopyColumn
          rowSelection={rowSelection}
          onRowSelectionChange={handleRowSelectionChange}
          getRowId={(row) => String(row.id)}
          onRowClick={(row) => handleSelect(row.id)}
          size="medium"
          defaultPageSize={25}
          isFullHeight
        />
      ) : (
        <List isRowIndicatorDisabled isLoading={isRefreshing}>
          {items.map((model) => {
            const id = String(model.id)

            return (
              <OneLlmModel.Card
                key={id}
                dataCy={`${llmModelsTable.dataCy}-${id}`}
                data={model}
                isSelected={selectedItems?.includes(id)}
                onCheck={() =>
                  setSelectedItems(
                    selectedItems?.includes(id)
                      ? selectedItems.filter((selectedId) => selectedId !== id)
                      : [...(selectedItems ?? []), id]
                  )
                }
                onClick={() => handleSelect(id)}
              />
            )
          })}
        </List>
      )}
      <DetailsDrawer
        selectedData={selectedData}
        availableActions={availableActions}
        handleClose={handleClose}
        handleSelect={handleSelect}
        handleDeselect={handleDeselect}
      />
    </ResourceContainer>
  )
}
