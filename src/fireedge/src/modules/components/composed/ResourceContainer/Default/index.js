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
  forwardRef,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'
import PropTypes from 'prop-types'
import { Box, Chip } from '@mui/material'
import { Cancel, RefreshDouble } from 'iconoir-react'
import { getStyles } from '@modules/components/composed/ResourceContainer/Default/styles'
import { T, TABLE_VIEW_MODE } from '@ConstantsModule'
import { useFunctionality, useFunctionalityApi } from '@FeaturesModule'
import { SearchBar } from '@modules/components/composed/SearchBar/Default'
import { FilterPanel } from '@modules/components/composed/FilterPanel'
import { EmptyContent } from '@modules/components/composed/EmptyContent'
import { AlertNotification } from '@modules/components/primitives/AlertNotification'
import { Button } from '@modules/components/primitives/Buttons/Default'
import { Checkbox } from '@modules/components/primitives/Buttons/Checkbox'
import {
  cleanFilterValues,
  getActiveFilters,
  getActiveTemplateFilters,
  TEMPLATE_FILTERS_KEY,
} from '@UtilsModule'
import { useTranslation } from '@ProvidersModule'

export const ResourceContainer = forwardRef(
  (
    {
      onRefresh,
      isRefreshing,
      resourceName,
      listPath,
      count,
      selectedCount,
      onSelectAll,
      sortOptions,
      filterOptions,
      templateFilters,
      templateFiltersSupported,
      templateFiltersDocLink,
      slots,
      extraSlots,
      viewMode,
      dataCy,
      emptyContentProps,
      unavailableMessage,
      loadError,
      hasLoadError,
      details,
      children,
    },
    ref
  ) => {
    const { translate, translateText } = useTranslation()
    const {
      searchExpression,
      sortExpression,
      filterExpression,
      containerView,
      containerViewKey,
      defaultContainerView,
      createPath,
    } = useFunctionality(listPath)
    const {
      setSearchExpression,
      setSortExpression,
      setFilterExpression,
      setContainerView,
      setSelectedItems,
      setResourceCreatePath,
    } = useFunctionalityApi()
    const [isFilterPanelOpen, setFilterPanelOpen] = useState(false)
    const translatedResourceName = translate(resourceName)
    const listError =
      loadError ||
      (hasLoadError && (
        <AlertNotification
          type="primary"
          status="error"
          title={translateText(T.ResourceListLoadFailed, [
            translateText(resourceName),
          ])}
          description={T.ResourceListLoadFailedDescription}
          isDismissible={false}
          style={{ width: '100%', boxSizing: 'border-box' }}
          action={
            <Button
              type="secondary"
              title={T.Retry}
              startIcon={<RefreshDouble />}
              onClick={() => onRefresh()}
            />
          }
        />
      ))
    const viewKey = containerViewKey || resourceName

    useLayoutEffect(() => {
      setSearchExpression('')
      setFilterExpression({})
      setSelectedItems([])
    }, [viewKey])

    const currentView = viewMode ?? containerView
    const isEmpty = count === 0 && !isRefreshing
    const showEmptyContent = isEmpty || Boolean(unavailableMessage)
    const hasFilters =
      filterOptions?.length > 0 || Array.isArray(templateFilters)
    const filterValues = useMemo(
      () => cleanFilterValues(filterExpression),
      [filterExpression]
    )
    const activeFilters = useMemo(
      () => [
        ...getActiveFilters(filterOptions, filterValues),
        ...getActiveTemplateFilters(
          filterValues?.[TEMPLATE_FILTERS_KEY],
          templateFilters
        ),
      ],
      [filterOptions, filterValues, templateFilters]
    )

    useEffect(() => {
      if (
        createPath?.path &&
        Boolean(createPath.isDisabled) !== Boolean(unavailableMessage)
      ) {
        setResourceCreatePath({
          ...createPath,
          isDisabled: Boolean(unavailableMessage),
        })
      }
    }, [createPath?.isDisabled, createPath?.path, unavailableMessage])

    /**
     * Remove one active filter.
     *
     * @param {string} filterId - Filter identifier
     */
    const handleRemoveFilter = (filterId) => {
      const nextValues = { ...filterValues }

      if (filterId.startsWith(`${TEMPLATE_FILTERS_KEY}:`)) {
        const templateFilterId = filterId.slice(TEMPLATE_FILTERS_KEY.length + 1)
        const nextTemplateFilters = []
          .concat(nextValues?.[TEMPLATE_FILTERS_KEY] ?? [])
          .filter(({ id }) => id !== templateFilterId)

        if (nextTemplateFilters.length) {
          nextValues[TEMPLATE_FILTERS_KEY] = nextTemplateFilters
        } else {
          delete nextValues[TEMPLATE_FILTERS_KEY]
        }
      } else {
        delete nextValues[filterId]
      }

      setFilterExpression(nextValues)
    }

    const list = (
      <Box ref={ref} data-cy={dataCy} sx={(theme) => getStyles({ theme })}>
        <SearchBar
          onRefresh={onRefresh}
          isRefreshing={isRefreshing}
          refreshDataCy={dataCy ? 'refresh' : undefined}
          searchPlaceholder={`${translate(
            T.Search
          )} ${translatedResourceName}...`}
          searchDataCy={dataCy ? `search-${dataCy}` : undefined}
          searchValue={searchExpression}
          sortOptions={sortOptions}
          sortValue={sortExpression}
          viewValue={currentView}
          onSearchChange={setSearchExpression}
          onSortChange={setSortExpression}
          isEnableFilters={hasFilters}
          onFilterClick={() => setFilterPanelOpen(true)}
          filterTitle={
            activeFilters.length
              ? `${translate(T.Filters)} (${activeFilters.length})`
              : translate(T.Filters)
          }
          onCardClick={() =>
            setContainerView(TABLE_VIEW_MODE.CARD, {
              defaultView: defaultContainerView,
              key: viewKey,
            })
          }
          onListClick={() =>
            setContainerView(TABLE_VIEW_MODE.LIST, {
              defaultView: defaultContainerView,
              key: viewKey,
            })
          }
          viewMode={viewMode}
          slots={slots}
          extraSlots={extraSlots}
        />
        {hasFilters && (
          <FilterPanel
            open={isFilterPanelOpen}
            filters={isFilterPanelOpen ? filterOptions : []}
            templateFilters={templateFilters}
            templateFiltersSupported={templateFiltersSupported}
            templateFiltersDocLink={templateFiltersDocLink}
            values={filterValues}
            onClose={() => setFilterPanelOpen(false)}
            onApply={setFilterExpression}
          />
        )}
        {activeFilters.length > 0 && (
          <Box className="active-filters-container">
            {activeFilters.map(({ id, label }) => (
              <Chip
                key={id}
                className="active-filter-chip"
                label={translateText(label)}
                size="small"
                deleteIcon={<Cancel width="16px" height="16px" />}
                onDelete={() => handleRemoveFilter(id)}
              />
            ))}
            <Button
              type="transparent"
              size="small"
              startIcon={<Cancel width="16px" height="16px" />}
              onClick={() => setFilterExpression({})}
            >
              {`${translate(T.Clear)} ${translate(T.All)}`.trim()}
            </Button>
          </Box>
        )}
        {!unavailableMessage && listError}
        {!showEmptyContent && currentView !== TABLE_VIEW_MODE.LIST && (
          <Box className="select-all-container">
            <Checkbox
              text={`${translate(T.SelectAll)} \u2022 ${
                count ?? 0
              } ${translatedResourceName}`}
              onChange={onSelectAll}
              checked={count > 0 && !isRefreshing && selectedCount === count}
              isDisabled={count <= 0 || isRefreshing}
            />
          </Box>
        )}
        {showEmptyContent && (!listError || unavailableMessage) && (
          <Box className="empty-content-container">
            <EmptyContent
              {...emptyContentProps}
              {...(unavailableMessage && {
                action: undefined,
                status: 'error',
                title: unavailableMessage,
                subtitle: T.ContactYourAdmin,
              })}
            />
          </Box>
        )}
        {!showEmptyContent && children}
      </Box>
    )

    return (
      <>
        {list}
        {details}
      </>
    )
  }
)

ResourceContainer.propTypes = {
  slots: PropTypes.array,
  extraSlots: PropTypes.array,
  emptyContentProps: PropTypes.object,
  unavailableMessage: PropTypes.string,
  loadError: PropTypes.node,
  hasLoadError: PropTypes.bool,
  details: PropTypes.node,
  children: PropTypes.node,
  onRefresh: PropTypes.func,
  onSelectAll: PropTypes.func,
  sortOptions: PropTypes.array,
  filterOptions: PropTypes.array,
  templateFilters: PropTypes.array,
  templateFiltersSupported: PropTypes.bool,
  templateFiltersDocLink: PropTypes.string,
  viewMode: PropTypes.oneOf(Object.values(TABLE_VIEW_MODE)),
  isRefreshing: PropTypes.bool,
  searchPlaceholder: PropTypes.string,
  resourceName: PropTypes.string,
  listPath: PropTypes.string,
  dataCy: PropTypes.string,
  count: PropTypes.number,
  selectedCount: PropTypes.number,
}

ResourceContainer.displayName = 'ResourceContainer'
