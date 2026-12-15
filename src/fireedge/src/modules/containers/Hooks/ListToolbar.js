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

import { forwardRef, useState } from 'react'
import PropTypes from 'prop-types'
import { Box, Drawer, Popper, Stack } from '@mui/material'
import { Cancel, FilterList } from 'iconoir-react'
import { Button, Dropdown, SearchBar, Text } from '@ComponentsModule'
import {
  TABLE_VIEW_MODE,
  T,
  TEXT_VARIANTS,
  TEXT_WEIGHTS,
} from '@ConstantsModule'
import { useFunctionality, useFunctionalityApi } from '@FeaturesModule'
import { useTranslation } from '@ProvidersModule'
import {
  cleanFilterValues,
  getAllFilterOption,
  getOptionValue,
} from '@UtilsModule'

const FilterPopper = forwardRef((props, ref) => (
  <Popper
    {...props}
    ref={ref}
    sx={{ zIndex: (theme) => theme.zIndex.modal + 3 }}
  />
))
FilterPopper.displayName = 'FilterPopper'

/**
 * Renders the standard search controls and the Hooks-specific filter action.
 *
 * @param {object} props - Toolbar props.
 * @param {Array} props.filterOptions - Available filters.
 * @param {Array} props.sortOptions - Available sort options.
 * @param {Function} props.onRefresh - Refreshes the list.
 * @param {boolean} props.isRefreshing - Whether a refresh is in progress.
 * @returns {object} Toolbar and filter drawer.
 */
export const HookListToolbar = ({
  filterOptions,
  sortOptions,
  onRefresh,
  isRefreshing,
}) => {
  const { translate } = useTranslation()
  const {
    searchExpression,
    sortExpression,
    filterExpression,
    containerView,
    containerViewKey,
    defaultContainerView,
  } = useFunctionality()
  const {
    setSearchExpression,
    setSortExpression,
    setFilterExpression,
    setContainerView,
  } = useFunctionalityApi()
  const [draftFilters, setDraftFilters] = useState(null)
  const closeFilters = () => setDraftFilters(null)
  const setView = (view) =>
    setContainerView(view, {
      defaultView: defaultContainerView,
      key: containerViewKey,
    })

  return (
    <>
      <SearchBar
        onRefresh={onRefresh}
        isRefreshing={isRefreshing}
        refreshDataCy="refresh"
        searchPlaceholder={translate(T.HookSearchPlaceholder)}
        searchDataCy="search-hooks"
        searchValue={searchExpression}
        onSearchChange={setSearchExpression}
        sortOptions={sortOptions}
        sortValue={sortExpression}
        onSortChange={setSortExpression}
        isEnableFilters={filterOptions.length > 0}
        onFilterClick={() =>
          setDraftFilters(cleanFilterValues(filterExpression))
        }
        viewValue={containerView}
        onCardClick={() => setView(TABLE_VIEW_MODE.CARD)}
        onListClick={() => setView(TABLE_VIEW_MODE.LIST)}
      />
      <Drawer
        anchor="right"
        open={draftFilters !== null}
        onClose={closeFilters}
        sx={{ zIndex: (theme) => theme.zIndex.modal + 1 }}
        ModalProps={{
          BackdropProps: {
            sx: { bgcolor: 'transparent', backdropFilter: 'blur(6px)' },
          },
        }}
        PaperProps={{
          'aria-label': translate(T.Filters),
          role: 'dialog',
          className: 'filterpanel-paper',
          sx: {
            width: { xs: '100vw', sm: '420px', md: '25vw' },
            minWidth: { md: '360px' },
            maxWidth: '480px',
            boxShadow: 'none',
            bgcolor: 'surface.primary',
            border: 1,
            borderColor: 'border.primary',
            borderRadius: (theme) =>
              `${theme.borderRadius['2xl']}px 0 0 ${theme.borderRadius['2xl']}px`,
          },
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          px={3}
          pt={3}
          pb={1}
        >
          <Text
            value={T.Filters}
            variant={TEXT_VARIANTS.H6}
            weight={TEXT_WEIGHTS.SEMIBOLD}
          />
          <Button
            type="transparent"
            size="small"
            iconOnly={Cancel}
            title={T.Close}
            onClick={closeFilters}
          />
        </Stack>
        <Stack spacing={1} px={3} pb={3} flex={1} overflow="auto">
          {filterOptions.map((filter) => {
            const options = [getAllFilterOption(filter), ...filter.options]
            const selected =
              options.find(
                (option) =>
                  String(getOptionValue(option)) ===
                  String(draftFilters?.[filter.id])
              ) ?? options[0]

            return (
              <Stack key={filter.id} spacing={1}>
                <Text
                  value={filter.label}
                  variant={TEXT_VARIANTS.BODY_SMALL}
                  sx={{ color: 'text.headings' }}
                />
                <Dropdown
                  dataCy={`filter-${filter.id}`}
                  PopperComponent={FilterPopper}
                  options={options}
                  initialValue={selected}
                  onChange={(option) =>
                    setDraftFilters((current) => ({
                      ...current,
                      [filter.id]: getOptionValue(option),
                    }))
                  }
                />
              </Stack>
            )
          })}
        </Stack>
        <Box p={3}>
          <Button
            dataCy="filter-apply"
            startIcon={FilterList}
            size="medium"
            fullWidth
            onClick={() => {
              setFilterExpression(cleanFilterValues(draftFilters ?? {}))
              closeFilters()
            }}
          >
            {translate(T.HookApplyFilters)}
          </Button>
        </Box>
      </Drawer>
    </>
  )
}

HookListToolbar.propTypes = {
  filterOptions: PropTypes.array.isRequired,
  sortOptions: PropTypes.array.isRequired,
  onRefresh: PropTypes.func.isRequired,
  isRefreshing: PropTypes.bool.isRequired,
}
