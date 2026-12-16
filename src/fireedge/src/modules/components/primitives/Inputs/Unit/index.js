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

import { Component, forwardRef } from 'react'
import PropTypes from 'prop-types'

import { Box } from '@mui/material'
import { NavArrowDown } from 'iconoir-react'

import { Dropdown } from '@modules/components/primitives/Dropdown'
import { InputField } from '@modules/components/primitives/Fields'
import { getStyles } from '@modules/components/primitives/Inputs/Unit/styles'
import { T } from '@ConstantsModule'
import { useTranslation } from '@ProvidersModule'

/**
 * Dropdown with a numeric input and a unit selector at the end.
 *
 * @param {object} props - Props
 * @param {string} props.cy - Cypress selector prefix
 * @param {boolean} props.isDisabled - Disable input and unit selector
 * @param {Function} props.onUnitChange - Unit selector change callback
 * @param {string} props.unit - Current unit
 * @param {string[]} props.units - Unit options
 * @param {string|number} props.value - Current input value
 * @returns {Component} Unit input
 */
export const UnitInput = forwardRef(
  (
    {
      cy = 'unit-input',
      InputProps = {},
      inputProps = {},
      isDisabled = false,
      onUnitChange,
      unit = '',
      unitLabel = T.MemoryUnit,
      units = [],
      ...props
    },
    ref
  ) => {
    const { translate } = useTranslation()

    const isReadOnly = isDisabled || InputProps.readOnly

    return (
      <Dropdown
        ref={ref}
        dataCy={`${cy}-unit`}
        getOptionDataCy={(prefix, option) => `${prefix}-${option}`}
        initialValue={unit}
        onChange={onUnitChange}
        options={units}
        filterOptions={(options) => options}
        isDisabled={isReadOnly}
        renderInput={(params, { inputRef, isOpen, onToggle }) => {
          const { ref: anchorRef, ...dropdownInputProps } = params.InputProps
          const { value, onChange, ...fieldInputProps } = params.inputProps

          return (
            <InputField
              {...props}
              ref={inputRef}
              isDisabled={isReadOnly}
              inputProps={{
                ...fieldInputProps,
                'data-cy': cy,
                ...inputProps,
                readOnly: isReadOnly,
                onKeyDown: (event) => {
                  inputProps.onKeyDown?.(event)

                  if (!isOpen) event.defaultMuiPrevented = true
                },
              }}
              sx={(theme) => getStyles({ theme })}
              InputProps={{
                ...dropdownInputProps,
                ...InputProps,
                readOnly: isReadOnly,
              }}
              endIcon={
                <>
                  {InputProps.endAdornment}
                  <Box
                    ref={anchorRef}
                    component="button"
                    type="button"
                    className="unit-selector"
                    data-cy={`${cy}-unit`}
                    aria-label={translate(unitLabel)}
                    aria-expanded={isOpen}
                    disabled={isReadOnly}
                    onClick={onToggle}
                  >
                    <span>{unit}</span>
                    <NavArrowDown
                      width="16px"
                      height="16px"
                      strokeWidth={1.6}
                    />
                  </Box>
                </>
              }
            />
          )
        }}
      />
    )
  }
)

UnitInput.propTypes = {
  cy: PropTypes.string,
  InputProps: PropTypes.object,
  inputProps: PropTypes.object,
  isDisabled: PropTypes.bool,
  onUnitChange: PropTypes.func,
  unit: PropTypes.string,
  unitLabel: PropTypes.string,
  units: PropTypes.arrayOf(PropTypes.string),
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
}

UnitInput.displayName = 'UnitInput'
