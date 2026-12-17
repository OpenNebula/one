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
  AlertNotification,
  Button,
  List,
  ResourceContainer,
  Table,
} from '@ComponentsModule'

import {
  T,
  DEFAULT_TEMPLATE_LOGO,
  TABLE_VIEW_MODE,
  RESOURCE_NAMES,
} from '@ConstantsModule'
import { useFunctionality, useGeneral, useViews } from '@FeaturesModule'
import { ReactElement, useMemo, useCallback } from 'react'
import { RefreshDouble } from 'iconoir-react'
import {
  filterByTemplateAttributes,
  getActionsAvailable,
  normalizeTemplateFilters,
  TEMPLATE_FILTERS_KEY,
  timeFromMilliseconds,
} from '@UtilsModule'
import { DetailsDrawer } from '@modules/containers/VmTemplates/Details'
import { useLinkedResourceDetails } from '@modules/containers/ResourceSingleView/useLinkedResourceDetails'
import { vmtemplateTable } from '@ModelsModule'
import { VmTemplate } from '@ResourcesModule'

/**
 * Displays a list of VM Templates with a split pane between the list and selected row(s).
 *
 * @returns {ReactElement} VM Templates list and selected row(s)
 */
export function VmTemplates() {
  const {
    listPath,
    highlightedId,
    linkedResources,
    drawerProps,
    selectItems: setSelectedItems,
  } = useLinkedResourceDetails(RESOURCE_NAMES.VM_TEMPLATE)
  const {
    searchExpression,
    sortExpression,
    filterExpression,
    selectedItems,
    containerView,
  } = useFunctionality(listPath)
  const { getResourceView } = useViews()
  const { zone } = useGeneral()
  const queryZone = Number(zone)
  const resourceView = getResourceView(RESOURCE_NAMES.VM_TEMPLATE)
  const advancedFilters = resourceView?.filters?.advanced
  const templateFilters = useMemo(
    () =>
      normalizeTemplateFilters(
        Array.isArray(advancedFilters) ? advancedFilters : []
      ),
    [advancedFilters]
  )

  const availableActions = useMemo(
    () => getActionsAvailable(resourceView),
    [resourceView]
  )

  const {
    currentData: data = [],
    isError: listLoadFailed,
    isFetching: isRefreshing,
    refetch: refresh,
  } = vmtemplateTable.useData({ zone: queryZone, showNotification: false })

  const vmTemplateData = useMemo(
    () => data?.filter(({ TEMPLATE = {} }) => TEMPLATE?.VROUTER !== 'YES'),
    [data]
  )

  const filterOptions = useMemo(
    () =>
      vmtemplateTable.filterOptions(
        vmTemplateData,
        resourceView?.filters,
        undefined,
        [
          {
            id: 'locked',
            header: T.Locked,
            accessorFn: (template) => (template?.LOCK ? T.Locked : T.Unlocked),
          },
          {
            id: 'vrouter',
            header: T.VirtualRouter,
            accessorFn: (template) =>
              template?.TEMPLATE?.VROUTER === 'YES' ? T.Yes : T.No,
          },
        ]
      ),
    [vmTemplateData, resourceView?.filters]
  )

  const items = useMemo(() => {
    const search = String(searchExpression ?? '').toLowerCase()

    const filteredData = vmTemplateData?.filter((template) => {
      const { ID, NAME, REGTIME, UNAME, GNAME } = template
      if (!search) return true

      return [
        ID,
        NAME,
        REGTIME && timeFromMilliseconds(+REGTIME).toRelative(),
        UNAME,
        GNAME,
      ]
        .filter((value) => value || value === 0)
        .some((value) => String(value).toLowerCase().includes(search))
    })

    const filteredByFilters = vmtemplateTable.filterData(
      filteredData,
      filterExpression,
      filterOptions
    )
    const filteredByTemplate = filterByTemplateAttributes(
      filteredByFilters,
      filterExpression?.[TEMPLATE_FILTERS_KEY],
      templateFilters
    )

    return vmtemplateTable.sortData(filteredByTemplate, sortExpression)
  }, [
    vmTemplateData,
    searchExpression,
    sortExpression,
    filterExpression,
    filterOptions,
    templateFilters,
  ])

  const selectedTemplates = useMemo(
    () => items?.filter(({ ID }) => selectedItems?.includes(ID)) ?? [],
    [items, selectedItems]
  )

  const rowSelection = useMemo(
    () => Object.fromEntries(selectedItems.map((id) => [id, true])),
    [selectedItems]
  )

  const handleClose = () => setSelectedItems([])
  const handleSelect = (ID) =>
    setSelectedItems(
      selectedItems?.length === 1 && selectedItems?.[0] === ID ? [] : [ID]
    )
  const handleDeselect = (ID) =>
    setSelectedItems(selectedItems.filter((id) => id !== ID))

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
      details={
        <DetailsDrawer
          selectedTemplates={linkedResources ?? selectedTemplates}
          {...drawerProps}
          handleClose={handleClose}
          handleSelect={handleSelect}
          handleDeselect={handleDeselect}
          actions={availableActions}
        />
      }
      listPath={listPath}
      dataCy={vmtemplateTable.dataCy}
      resourceName={T.Templates}
      onRefresh={refresh}
      isRefreshing={isRefreshing}
      loadError={
        listLoadFailed && (
          <AlertNotification
            type="primary"
            status="error"
            title={T.VmTemplateListLoadFailed}
            description={T.ResourceListLoadFailedDescription}
            isDismissible={false}
            style={{ width: '100%', boxSizing: 'border-box' }}
            action={
              <Button
                type="secondary"
                title={T.Retry}
                startIcon={<RefreshDouble />}
                onClick={() => refresh()}
              />
            }
          />
        )
      }
      sortOptions={vmtemplateTable.sortOptions()}
      filterOptions={filterOptions}
      templateFilters={templateFilters}
      searchPlaceholder={T.SearchTemplates}
      count={items?.length}
      selectedCount={selectedItems?.length}
      onSelectAll={(checked) =>
        setSelectedItems(checked ? items?.map(({ ID }) => ID) : [])
      }
    >
      {(() => {
        switch (containerView) {
          case TABLE_VIEW_MODE.LIST:
            return (
              <Table
                dataCy={vmtemplateTable.dataCy}
                columns={vmtemplateTable.columns()}
                data={items}
                isLoading={isRefreshing}
                isRowsSelectable
                isMultiRowSelection
                isCopyColumn
                rowSelection={rowSelection}
                highlightedRowId={highlightedId}
                onRowSelectionChange={handleRowSelectionChange}
                getRowId={(row) => row.ID}
                onRowClick={(row) => handleSelect(row.ID)}
                size="medium"
                defaultPageSize={25}
                isFullHeight
              />
            )
          case TABLE_VIEW_MODE.CARD:
          default:
            return (
              <List
                isRowIndicatorDisabled={true}
                isLoading={isRefreshing}
                getItemId={(item) => item?.props?.ID}
                highlightedItemId={highlightedId}
              >
                {items?.map(
                  ({
                    NAME,
                    ID,
                    GNAME,
                    UNAME,
                    REGTIME,
                    LOCK = false,
                    LABELS,
                    TEMPLATE = {},
                  }) => (
                    <VmTemplate.Card
                      key={ID}
                      NAME={NAME}
                      ID={ID}
                      GNAME={GNAME}
                      UNAME={UNAME}
                      REGTIME={REGTIME}
                      LOCK={LOCK}
                      LOGO={TEMPLATE.LOGO ?? DEFAULT_TEMPLATE_LOGO}
                      LABELS={LABELS}
                      TEMPLATE={TEMPLATE}
                      isSelected={selectedItems?.includes(ID)}
                      onCheck={() =>
                        setSelectedItems(
                          selectedItems?.includes(ID)
                            ? selectedItems.filter((id) => id !== ID)
                            : [...(selectedItems ?? []), ID]
                        )
                      }
                      onClick={() => handleSelect(ID)}
                    />
                  )
                )}
              </List>
            )
        }
      })()}
    </ResourceContainer>
  )
}
