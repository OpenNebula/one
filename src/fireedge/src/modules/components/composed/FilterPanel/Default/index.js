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

import PropTypes from 'prop-types'
import { forwardRef, useEffect, useState } from 'react'
import {
  Box,
  Divider,
  Drawer,
  Link,
  Popper,
  Typography,
  useTheme,
} from '@mui/material'
import { Cancel, FilterList } from 'iconoir-react'

import { T } from '@ConstantsModule'
import { Button } from '@modules/components/primitives/Buttons/Default'
import { AlertNotification } from '@modules/components/primitives/AlertNotification'
import { Dropdown } from '@modules/components/primitives/Dropdown'
import { InputField } from '@modules/components/primitives/Fields/Default'
import {
  getPopperStyles,
  getStyles,
} from '@modules/components/composed/FilterPanel/Default/styles'
import {
  cleanFilterValues,
  getAllFilterOption,
  getFilterValue,
  getOptionValue,
  getTemplateFilterError,
  TEMPLATE_FILTERS_KEY,
} from '@UtilsModule'
import { useTranslation } from '@ProvidersModule'
import { TemplateAttributes } from '@modules/components/composed/FilterPanel/Default/TemplateAttributes'

const FilterPopper = forwardRef(({ style, ...props }, ref) => {
  const theme = useTheme()

  return (
    <Popper
      {...props}
      ref={ref}
      placement="bottom-start"
      style={{ ...style, ...getPopperStyles({ theme }) }}
    />
  )
})

FilterPopper.propTypes = { style: PropTypes.object }
FilterPopper.displayName = 'FilterPopper'

/**
 * @param {object} root0 - Props
 * @param {boolean} root0.open - Whether the panel is open
 * @param {Function} root0.onClose - Close handler
 * @param {Array} root0.filters - Filter definitions
 * @param {Array} root0.templateFilters - Configured VM template filters
 * @param {boolean} root0.templateFiltersSupported - Whether deep VM filtering is supported
 * @param {string} root0.templateFiltersDocLink - Link to the VM filtering documentation
 * @param {object} root0.values - Applied filter values
 * @param {Function} root0.onApply - Apply handler
 * @returns {Element} Filter panel
 */
export const FilterPanel = ({
  open = false,
  onClose,
  filters = [],
  templateFilters,
  templateFiltersSupported = true,
  templateFiltersDocLink,
  values = {},
  onApply,
}) => {
  const { translate } = useTranslation()
  const theme = useTheme()
  const [draftValues, setDraftValues] = useState(() =>
    cleanFilterValues(values)
  )
  const hasTemplateFiltersSection = Array.isArray(templateFilters)

  useEffect(() => {
    if (open) setDraftValues(cleanFilterValues(values))
  }, [open, values])

  const updateValue = (id, value) => {
    setDraftValues((currentValues) => {
      const nextValues = { ...currentValues }

      if (
        value === undefined ||
        value === null ||
        value === '' ||
        (Array.isArray(value) && value.length === 0)
      ) {
        delete nextValues[id]
      } else {
        nextValues[id] = value
      }

      return nextValues
    })
  }

  const handleApply = () => {
    onApply?.(cleanFilterValues(draftValues))
    onClose?.()
  }

  const templateRules = Array.isArray(draftValues?.[TEMPLATE_FILTERS_KEY])
    ? draftValues[TEMPLATE_FILTERS_KEY]
    : []
  const configuredTemplateFilters = templateFilters ?? []
  const configuredTemplateFiltersById = new Map(
    configuredTemplateFilters.map((filter) => [filter.id, filter])
  )
  const hasTemplateErrors = templateRules.some((rule) =>
    getTemplateFilterError(rule, configuredTemplateFiltersById.get(rule?.id))
  )
  const isUnchanged =
    JSON.stringify(cleanFilterValues(values)) ===
    JSON.stringify(cleanFilterValues(draftValues))

  const renderFilter = (filter) => {
    const value = getFilterValue(draftValues, filter.id)

    if (filter.type === 'number' || filter.type === 'text') {
      return (
        <InputField
          inputProps={{ 'data-cy': `filter-${filter.id}` }}
          value={value ?? ''}
          type={filter.type === 'number' ? 'number' : 'text'}
          placeholder={filter.placeholder}
          onChange={(nextValue) => updateValue(filter.id, nextValue)}
        />
      )
    }

    const options = [getAllFilterOption(filter), ...(filter.options ?? [])]
    const selectedOption =
      options.find(
        (option) => String(getOptionValue(option)) === String(value)
      ) ?? options[0]

    return (
      <Dropdown
        dataCy={`filter-${filter.id}`}
        options={options}
        initialValue={selectedOption}
        placeholder={filter.placeholder}
        onChange={(option) => updateValue(filter.id, getOptionValue(option))}
        PopperComponent={FilterPopper}
      />
    )
  }

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      sx={{ ...getStyles({ theme }) }}
      ModalProps={{
        BackdropProps: {
          className: 'filterpanel-backdrop',
        },
      }}
      PaperProps={{
        className: 'filterpanel-paper',
      }}
    >
      <Box className="filterpanel-root">
        <Box className="filterpanel-header">
          <Typography className="filterpanel-title">
            {translate(T.Filters)}
          </Typography>
          <Button
            type="transparent"
            size="small"
            iconOnly={Cancel}
            onClick={onClose}
            title={translate(T.Close)}
          />
        </Box>

        <Box className="filterpanel-content">
          {hasTemplateFiltersSection && (
            <Box className="filterpanel-section-heading">
              <Typography className="filterpanel-section-title">
                {translate(T.StandardVMFilters)}
              </Typography>
              <Typography className="filterpanel-section-description">
                {translate(T.FilterByVMFieldsSupportedInSunstone)}
              </Typography>
            </Box>
          )}
          {filters.map((filter) => (
            <Box key={filter.id} className="filterpanel-field">
              <Typography className="filterpanel-label">
                {translate(filter.label)}
              </Typography>
              {renderFilter(filter)}
            </Box>
          ))}
          {hasTemplateFiltersSection && templateFiltersSupported && (
            <TemplateAttributes
              key={open ? 'template-filters-open' : 'template-filters-closed'}
              filters={configuredTemplateFilters}
              rules={templateRules}
              onChange={(rules) => updateValue(TEMPLATE_FILTERS_KEY, rules)}
              PopperComponent={FilterPopper}
            />
          )}
          {hasTemplateFiltersSection && !templateFiltersSupported && (
            <Box className="filterpanel-template-section">
              <Divider />
              <Box className="filterpanel-section-heading">
                <Typography className="filterpanel-section-title">
                  {translate(T.AdvancedVMFilters)}
                </Typography>
                <Typography className="filterpanel-section-description">
                  {translate(T.AvailableWhenVMJSONFilteringSupported)}
                </Typography>
              </Box>
              <AlertNotification
                type="primary"
                status="information"
                title={translate(T.AdvancedVMFiltersUnavailable)}
                description={
                  <>
                    {translate(T.AdvancedVMFiltersUnavailableConcept)}{' '}
                    {templateFiltersDocLink && (
                      <Link
                        href={templateFiltersDocLink}
                        target="_blank"
                        rel="noreferrer"
                        underline="hover"
                      >
                        {translate(T.LearnMore)}
                      </Link>
                    )}
                  </>
                }
                isDismissible={false}
              />
            </Box>
          )}
        </Box>

        <Box className="filterpanel-footer">
          <Button
            dataCy="filter-apply"
            startIcon={FilterList}
            size="medium"
            className="filterpanel-apply-button"
            isDisabled={
              hasTemplateFiltersSection && (hasTemplateErrors || isUnchanged)
            }
            onClick={handleApply}
          >
            {`${translate(T.Apply)} ${translate(T.Filters)}`.trim()}
          </Button>
        </Box>
      </Box>
    </Drawer>
  )
}

FilterPanel.propTypes = {
  open: PropTypes.bool,
  onClose: PropTypes.func,
  filters: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      type: PropTypes.string,
      placeholder: PropTypes.string,
      allText: PropTypes.string,
      options: PropTypes.array,
    })
  ),
  templateFilters: PropTypes.array,
  templateFiltersSupported: PropTypes.bool,
  templateFiltersDocLink: PropTypes.string,
  values: PropTypes.object,
  onApply: PropTypes.func,
}

FilterPanel.displayName = 'FilterPanel'
