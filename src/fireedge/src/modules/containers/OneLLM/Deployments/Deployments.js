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
  OneKsAPI,
  OneLlmAPI,
  useFunctionality,
  useFunctionalityApi,
  useViews,
} from '@FeaturesModule'
import {
  llmDeploymentsTable,
  getOneLlmDeploymentSearchValue,
} from '@ModelsModule'
import { useHistory } from 'react-router-dom'
import { OneLlmDeployment } from '@ResourcesModule'
import { DetailsDrawer } from '@modules/containers/OneLLM/Deployments/Details'
import { ReactElement, useCallback, useMemo } from 'react'

/**
 * Displays a list of LLM deployments.
 *
 * @returns {ReactElement} Deployments list
 */
export function LlmDeployments() {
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
    RESOURCE_NAMES.ONELLM_DEPLOYMENT
  )?.filters
  const availableActions =
    getResourceView(RESOURCE_NAMES.ONELLM_DEPLOYMENT)?.actions ?? {}
  const handleCreate = useCallback(
    () => history.push(PATH.ONELLM.DEPLOYMENTS.CREATE),
    [history]
  )
  const canCreate = availableActions.create_dialog === true

  const {
    data: deployments = [],
    isError: listLoadFailed,
    isFetching: isFetchingDeployments,
    refetch: refreshDeployments,
    error,
  } = llmDeploymentsTable.useData()
  const {
    data: models = [],
    isFetching: isFetchingModels,
    refetch: refreshModels,
  } = OneLlmAPI.useGetOneLlmModelsQuery()
  const {
    data: clusters = [],
    isFetching: isFetchingClusters,
    refetch: refreshClusters,
  } = OneKsAPI.useGetOneKsClustersQuery()
  const isRefreshing =
    isFetchingDeployments || isFetchingModels || isFetchingClusters
  const refresh = () =>
    Promise.all([refreshDeployments(), refreshModels(), refreshClusters()])
  const data = useMemo(() => {
    const modelNames = new Map(models.map(({ id, name }) => [String(id), name]))
    const clusterNames = new Map(
      clusters.map((resource) => {
        const cluster = resource.DOCUMENT ?? resource

        return [String(cluster.ID), cluster.NAME]
      })
    )

    return deployments.map((deployment) => ({
      ...deployment,
      model_name: modelNames.get(String(deployment.model_id)),
      cluster_name: clusterNames.get(String(deployment.cluster_id)),
    }))
  }, [deployments, models, clusters])
  const filterOptions = useMemo(
    () => llmDeploymentsTable.filterOptions(data, resourceViewFilters),
    [data, resourceViewFilters]
  )

  const items = useMemo(() => {
    const search = String(searchExpression ?? '').toLowerCase()
    const filteredData = search
      ? data?.filter((deployment) =>
          getOneLlmDeploymentSearchValue(deployment).includes(search)
        )
      : data

    const filteredByFilters = llmDeploymentsTable.filterData(
      filteredData,
      filterExpression,
      filterOptions
    )

    return llmDeploymentsTable.sortData(filteredByFilters, sortExpression)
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
      dataCy={llmDeploymentsTable.dataCy}
      hasLoadError={listLoadFailed}
      resourceName={T.Deployments}
      onRefresh={refresh}
      isRefreshing={isRefreshing}
      sortOptions={llmDeploymentsTable.sortOptions()}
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
        title: data.length === 0 ? T.NoDeploymentsYet : T.NoDeploymentsFound,
        subtitle:
          data.length === 0 ? T.AddDeploymentDescription : T.TryDifferentSearch,
        action: canCreate && data.length === 0 ? handleCreate : undefined,
        actionTitle: T.CreateDeployment,
        actionProps: { dataCy: 'empty-add-deployment' },
      }}
    >
      {containerView === TABLE_VIEW_MODE.LIST ? (
        <Table
          dataCy={llmDeploymentsTable.dataCy}
          columns={llmDeploymentsTable.columns()}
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
          {items.map((deployment) => {
            const id = String(deployment.id)

            return (
              <OneLlmDeployment.Card
                key={id}
                dataCy={`${llmDeploymentsTable.dataCy}-${id}`}
                data={deployment}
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
