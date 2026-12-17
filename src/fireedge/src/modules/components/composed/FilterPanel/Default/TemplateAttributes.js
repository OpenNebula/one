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

import { forwardRef, useMemo, useState } from 'react'
import PropTypes from 'prop-types'
import { Box, Divider, Typography } from '@mui/material'
import { Plus, Search, Trash } from 'iconoir-react'

import { T } from '@ConstantsModule'
import { useTranslation } from '@ProvidersModule'
import { Button } from '@modules/components/primitives/Buttons/Default'
import { Dropdown } from '@modules/components/primitives/Dropdown'
import { InputField } from '@modules/components/primitives/Fields/Default'
import {
  getOptionValue,
  getTemplateFilterFieldErrors,
  getTemplateFilterOperator,
} from '@UtilsModule'

const getAttributeOption = (filter) => ({
  text: filter.label,
  description: filter.path,
  value: filter.id,
})

const getOperatorOption = (operator, translate) => ({
  text: translate(operator.label),
  value: operator.id,
})

const getEmptyRule = (filter) => {
  const operator = filter?.operators?.[0]
  const rule = { id: filter.id, operator: operator?.id }

  return filter.type === 'number' && operator?.kind === 'between'
    ? { ...rule, minimum: '', maximum: '' }
    : { ...rule, value: '' }
}

const InlinePickerPopper = forwardRef(({ children, className, open }, ref) =>
  open ? (
    <Box
      ref={ref}
      className={[className, 'filterpanel-inline-popper']
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </Box>
  ) : null
)

InlinePickerPopper.propTypes = {
  children: PropTypes.node,
  className: PropTypes.string,
  open: PropTypes.bool,
}
InlinePickerPopper.displayName = 'InlinePickerPopper'

/**
 * Configured VM template attribute rules rendered inside the filters drawer.
 *
 * @param {object} root0 - Props
 * @param {Array} root0.filters - Administrator-configured filters
 * @param {Array} root0.rules - Draft rules
 * @param {Function} root0.onChange - Draft rules change handler
 * @param {object} root0.PopperComponent - Drawer-aware dropdown popper
 * @returns {Element} Template filters section
 */
export const TemplateAttributes = ({
  filters = [],
  rules = [],
  onChange,
  PopperComponent,
}) => {
  const { translate } = useTranslation()
  const [isPickerOpen, setPickerOpen] = useState(false)
  const [touchedFields, setTouchedFields] = useState({})
  const filtersById = useMemo(
    () => new Map(filters.map((filter) => [filter.id, filter])),
    [filters]
  )
  const usedIds = useMemo(() => new Set(rules.map(({ id }) => id)), [rules])
  const availableFilters = filters.filter(({ id }) => !usedIds.has(id))
  const allAttributesUsed = filters.length > 0 && !availableFilters.length
  const hasInvalidRules = rules.some(
    (rule) =>
      Object.keys(getTemplateFilterFieldErrors(rule, filtersById.get(rule?.id)))
        .length > 0
  )

  const getFieldKey = (ruleId, field) => `${ruleId}:${field}`

  const touchField = (ruleId, field) => {
    setTouchedFields((currentFields) => ({
      ...currentFields,
      [getFieldKey(ruleId, field)]: true,
    }))
  }

  const clearTouchedRule = (...ruleIds) => {
    setTouchedFields((currentFields) =>
      Object.fromEntries(
        Object.entries(currentFields).filter(
          ([key]) => !ruleIds.some((ruleId) => key.startsWith(`${ruleId}:`))
        )
      )
    )
  }

  const getVisibleError = (ruleId, field, error) =>
    touchedFields[getFieldKey(ruleId, field)] && error
      ? translate(error)
      : undefined

  const touchExistingRuleFields = () => {
    setTouchedFields((currentFields) => {
      const nextFields = { ...currentFields }

      rules.forEach((rule) => {
        const filter = filtersById.get(rule.id)
        const operator = getTemplateFilterOperator(rule, filter)
        const fields =
          filter?.type === 'number' && operator?.kind === 'between'
            ? ['minimum', 'maximum']
            : ['value']

        fields.forEach((field) => {
          nextFields[getFieldKey(rule.id, field)] = true
        })
      })

      return nextFields
    })
  }

  const updateRule = (index, values) => {
    const nextRules = rules.map((rule, ruleIndex) =>
      ruleIndex === index ? { ...rule, ...values } : rule
    )

    onChange?.(nextRules)
  }

  const removeRule = (index) => {
    clearTouchedRule(rules[index]?.id)
    onChange?.(rules.filter((_, ruleIndex) => ruleIndex !== index))
  }

  const addRule = (option) => {
    const id = getOptionValue(option)
    const filter = filtersById.get(id)
    if (!filter) return

    clearTouchedRule(id)
    onChange?.([...rules, getEmptyRule(filter)])
    setPickerOpen(false)
  }

  return (
    <Box className="filterpanel-template-section">
      <Divider />
      <Box className="filterpanel-section-heading">
        <Typography className="filterpanel-section-title">
          {translate(T.TemplateAttributes)}
        </Typography>
        <Typography className="filterpanel-section-description">
          {translate(T.SearchableAttributesConfiguredByAdministrator)}
        </Typography>
      </Box>

      {rules.map((rule, index) => {
        const filter = filtersById.get(rule.id)
        if (!filter) return null

        const attributeOptions = filters
          .filter(({ id }) => id === rule.id || !usedIds.has(id))
          .map(getAttributeOption)
        const operator = getTemplateFilterOperator(rule, filter)
        const operatorOptions = filter.operators.map((item) =>
          getOperatorOption(item, translate)
        )
        const fieldErrors = getTemplateFilterFieldErrors(rule, filter)
        const isRange = filter.type === 'number' && operator?.kind === 'between'
        const minimumTouched = touchedFields[getFieldKey(rule.id, 'minimum')]
        const maximumTouched = touchedFields[getFieldKey(rule.id, 'maximum')]
        const hasRangeOrderError =
          fieldErrors.minimum === T.MinimumMustNotExceedMaximum &&
          fieldErrors.maximum === T.MaximumMustNotBeBelowMinimum
        const showRangeOrderError =
          hasRangeOrderError && (minimumTouched || maximumTouched)
        const operatorError = fieldErrors.operator
          ? translate(fieldErrors.operator)
          : undefined
        const minimumError = showRangeOrderError
          ? translate(fieldErrors.minimum)
          : getVisibleError(rule.id, 'minimum', fieldErrors.minimum)
        const maximumError = showRangeOrderError
          ? translate(fieldErrors.maximum)
          : getVisibleError(rule.id, 'maximum', fieldErrors.maximum)
        const valueError = getVisibleError(rule.id, 'value', fieldErrors.value)
        const ruleError =
          operatorError ?? minimumError ?? maximumError ?? valueError

        return (
          <Box key={rule.id} className="filterpanel-template-rule">
            <Box className="filterpanel-attribute-field">
              <Typography className="filterpanel-control-label">
                {translate(T.Attribute)}
              </Typography>
              <Box className="filterpanel-attribute-row">
                <Box className="filterpanel-attribute-control">
                  <Dropdown
                    dataCy={`template-filter-${rule.id}-attribute`}
                    options={attributeOptions}
                    initialValue={getAttributeOption(filter)}
                    isSearchable
                    isClearable={false}
                    onChange={(option) => {
                      const nextId = getOptionValue(option)
                      const nextFilter = filtersById.get(nextId)

                      if (!nextFilter) {
                        removeRule(index)

                        return
                      }

                      clearTouchedRule(rule.id, nextId)
                      updateRule(index, getEmptyRule(nextFilter))
                    }}
                    PopperComponent={PopperComponent}
                  />
                </Box>
                <Button
                  type="transparent"
                  size="small"
                  iconOnly={<Trash />}
                  title={translate(T.RemoveAttributeFilter)}
                  dataCy={`template-filter-${rule.id}-remove`}
                  onClick={() => removeRule(index)}
                />
              </Box>
            </Box>

            <Box className="filterpanel-rule-inputs">
              <Box
                className={
                  isRange
                    ? 'filterpanel-rule-values filterpanel-rule-values-range'
                    : 'filterpanel-rule-values'
                }
              >
                <Box
                  className={
                    operatorError
                      ? 'filterpanel-operator-control filterpanel-operator-control-error'
                      : 'filterpanel-operator-control'
                  }
                >
                  <Dropdown
                    label={translate(T.Operator)}
                    dataCy={`template-filter-${rule.id}-operator`}
                    options={operatorOptions}
                    initialValue={
                      operator && getOperatorOption(operator, translate)
                    }
                    isClearable={false}
                    onChange={(option) => {
                      const operatorId = getOptionValue(option)
                      const nextOperator = filter.operators.find(
                        ({ id }) => id === operatorId
                      )

                      clearTouchedRule(rule.id)
                      updateRule(
                        index,
                        filter.type === 'number' &&
                          nextOperator?.kind === 'between'
                          ? {
                              operator: operatorId,
                              minimum: '',
                              maximum: '',
                              value: undefined,
                            }
                          : {
                              operator: operatorId,
                              value: '',
                              minimum: undefined,
                              maximum: undefined,
                            }
                      )
                    }}
                    PopperComponent={PopperComponent}
                  />
                </Box>
                {isRange ? (
                  <>
                    <InputField
                      label={translate(T.Minimum)}
                      value={rule.minimum ?? ''}
                      type="number"
                      status={minimumError ? 'error' : 'default'}
                      inputProps={{
                        'data-cy': `template-filter-${rule.id}-minimum`,
                        'aria-invalid': !!minimumError,
                      }}
                      onChange={(minimum) => updateRule(index, { minimum })}
                      onBlur={() => touchField(rule.id, 'minimum')}
                    />
                    <InputField
                      label={translate(T.Maximum)}
                      value={rule.maximum ?? ''}
                      type="number"
                      status={maximumError ? 'error' : 'default'}
                      inputProps={{
                        'data-cy': `template-filter-${rule.id}-maximum`,
                        'aria-invalid': !!maximumError,
                      }}
                      onChange={(maximum) => updateRule(index, { maximum })}
                      onBlur={() => touchField(rule.id, 'maximum')}
                    />
                  </>
                ) : (
                  <InputField
                    label={translate(T.Value)}
                    value={rule.value ?? ''}
                    type={filter.type === 'number' ? 'number' : 'text'}
                    status={valueError ? 'error' : 'default'}
                    inputProps={{
                      'data-cy': `template-filter-${rule.id}-value`,
                      'aria-invalid': !!valueError,
                    }}
                    onChange={(value) => updateRule(index, { value })}
                    onBlur={() => touchField(rule.id, 'value')}
                  />
                )}
              </Box>
              {ruleError && (
                <Typography
                  className="filterpanel-rule-error"
                  role="alert"
                  data-cy={`template-filter-${rule.id}-error`}
                >
                  {ruleError}
                </Typography>
              )}
            </Box>
            <Divider />
          </Box>
        )
      })}

      <Button
        type="secondary"
        size="medium"
        startIcon={Plus}
        isDisabled={
          !filters.length ||
          allAttributesUsed ||
          hasInvalidRules ||
          isPickerOpen
        }
        className="filterpanel-add-attribute"
        dataCy="add-template-filter"
        onClick={() => {
          touchExistingRuleFields()
          setPickerOpen(true)
        }}
      >
        {translate(T.AddAttributeFilter)}
      </Button>

      {isPickerOpen && (
        <Box className="filterpanel-attribute-picker">
          <Typography className="filterpanel-picker-title">
            {translate(T.ChooseAnAttribute)}
          </Typography>
          <Dropdown
            placeholder={translate(T.SearchConfiguredAttributes)}
            dataCy="template-filter-picker"
            options={availableFilters.map(getAttributeOption)}
            isSearchable
            isDefaultOpen
            startIcon={Search}
            onChange={addRule}
            PopperComponent={InlinePickerPopper}
          />
          <Button type="transparent" onClick={() => setPickerOpen(false)}>
            {translate(T.Cancel)}
          </Button>
        </Box>
      )}

      {!filters.length && (
        <Typography className="filterpanel-empty-message">
          {translate(T.NoTemplateAttributesConfigured)}
        </Typography>
      )}
      {allAttributesUsed && (
        <Typography className="filterpanel-empty-message">
          {translate(T.AllConfiguredAttributesAdded)}
        </Typography>
      )}
      <Typography className="filterpanel-match-message">
        {translate(T.AllFiltersMustMatch)}
      </Typography>
    </Box>
  )
}

TemplateAttributes.propTypes = {
  filters: PropTypes.array,
  rules: PropTypes.array,
  onChange: PropTypes.func,
  PopperComponent: PropTypes.elementType,
}
