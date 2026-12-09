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

/**
 *
 * Utils file for common function to use with ODS (OpenNebula Document Server) that is the Framework to build services like oneflow, oneform or oneks.
 *
 */

import { upperFirst, find, findKey, includes, isPlainObject } from 'lodash'
import { useFormContext } from 'react-hook-form'
import { boolean, number, string, object, array } from 'yup'

import {
  T,
  INPUT_TYPES,
  ODS_USER_INPUT_TYPES,
  ODSUserInput,
} from '@ConstantsModule'

import { applyInputSelector, arrayToOptions } from '@modules/utils/schema'
import { sentenceCase } from '@modules/utils/string'
import {
  formatDateByPattern,
  timeFromMilliseconds,
} from '@modules/utils/modeling'

/**
 * Formats a persisted ODS error with its timestamp in year-month-day order.
 *
 * @param {object} error - Persisted error with message and epoch-seconds timestamp
 * @returns {string} Error message prefixed with its date and time, when available
 */
export const formatOdsError = (error) => {
  if (!error?.message) return ''

  const timestamp = Number(error.timestamp)
  const time =
    Number.isFinite(timestamp) && timestamp > 0
      ? formatDateByPattern(
          timeFromMilliseconds(timestamp),
          'yyyy-MM-dd HH:mm:ss',
          ''
        )
      : ''

  return time ? `[${time}] ${error.message}` : String(error.message)
}

/**
 * Groups the user inputs in a tab using the fireedge configuration from the driver configuration.
 * The return value will be an array (instead of an object) to preseve order of the user inputs.
 *
 * @param {Array} userInputs - List of user inputs
 * @param {Array} odsFireedgeGroups - List of groups for the user inputs
 * @param {string} providerName - Name of the provider
 * @returns {Array} List of user inputs group by app and group.
 */
export const groupUserInputs = (
  userInputs,
  odsFireedgeGroups,
  providerName
) => {
  // Groups using the data from the driver conf
  const groups = Object.entries(odsFireedgeGroups?.layout).map(([key]) => ({
    name: upperFirst(key),
    userInputs: [],
  }))

  // Array to store the user inputs that don't match the convention ONEAPP_<APP_NAME>_<GROUP_NAME>_<FIELD_NAME>
  const others = []

  // Iterate over each user input
  userInputs.forEach((userInput) => {
    // Get the parent key in odsFireedgeGroups
    const parentKey = findKey(odsFireedgeGroups?.layout, (values) =>
      includes(values, userInput.name)
    )

    // Check if the key matches the name of an user input
    if (parentKey) {
      // Add to corresponding group
      const group = find(groups, { name: upperFirst(parentKey) })
      group.userInputs.push(userInput)
    } else {
      // Assign value to others
      others.push(userInput)
    }
  })

  // Add others in last position if there is any attribute in others
  if (others && others?.length > 0) {
    groups.push({
      name: 'Others',
      userInputs: others,
    })
  }

  // Return array to have the same structure that user inputs in vm templates
  return [
    {
      name: upperFirst(providerName),
      groups: groups,
    },
  ]
}

// Functions or constants to use in schemaODSUserInputField

const requiredSchema = (mandatory, schema) =>
  mandatory ? schema.required() : schema.notRequired()

/**
 * Determine the type of the ODS User Input itself.
 *
 * @param {ODSUserInput} odsUserInput - ODS User Input
 * @returns {string} ODS User Input type
 */
const odsUserInputType = (odsUserInput) => {
  if (odsUserInput.match && odsUserInput.match.grouped_by) {
    return odsUserInput.type
  } else if (odsUserInput.match) {
    return odsUserInput.match.type
  } else {
    return odsUserInput.type
  }
}

/**
 * Builder to get the proper yup validator according to the field.
 *
 * @param {string} type - inferred ODS User Input type
 * @param {ODSUserInput} odsUserInput - ODS User Input
 * @returns {object} yup validator for ODS User Input and type of INPUT_VALUE
 */
const odsUserInputValidation = (type, odsUserInput) => {
  /**
   * Different types of objects (match property determines which kind of object it's dealt)
   * Strings
   * Numbers
   * Booleans
   * Lists
   * Depending Lists ==> match
   * Ranges ==> match
   * Map aka Objects
   */
  const { mandatory, disable } = odsUserInput

  const {
    string: tstring,
    number: tnumber,
    bool: tbool,
    list: tlist,
    listString: tListString,
    map: tmap,
  } = ODS_USER_INPUT_TYPES

  let yupType, yupValidator, inputTypeValue

  switch (type) {
    case tstring: {
      yupType = string()
      inputTypeValue = INPUT_TYPES.TEXT
      break
    }
    case tnumber: {
      yupType = number()
      inputTypeValue = INPUT_TYPES.TEXT
      break
    }
    case tbool: {
      yupType = boolean()
      inputTypeValue = INPUT_TYPES.SWITCH
      break
    }
    case tlist: {
      yupType = string()
      inputTypeValue = INPUT_TYPES.AUTOCOMPLETE
      break
    }
    case tListString: {
      yupType = array(string())
      inputTypeValue = INPUT_TYPES.AUTOCOMPLETE
      break
    }
    case tmap: {
      // On first stage, map would be treated as INPUT_TYPES.AUTOCOMPLETE
      yupType = object()
      inputTypeValue = INPUT_TYPES.AUTOCOMPLETE
      break
    }
    default: {
      yupType = string()
      inputTypeValue = INPUT_TYPES.TEXT
      break
    }
  }

  yupValidator = requiredSchema(mandatory, yupType)

  if (odsUserInput.match && Array.isArray(odsUserInput.match.values)) {
    inputTypeValue = INPUT_TYPES.AUTOCOMPLETE
  } else if (odsUserInput.match && odsUserInput.match.grouped_by) {
    inputTypeValue = INPUT_TYPES.AUTOCOMPLETE
  } else if (
    odsUserInput.match &&
    odsUserInput.match.values &&
    'min' in odsUserInput.match.values
  ) {
    const min = odsUserInput.match.values.min
    yupValidator = yupValidator.min(min)
    inputTypeValue = INPUT_TYPES.TEXT
    if ('max' in odsUserInput.match.values) {
      const max = odsUserInput.match.values.max
      yupValidator = yupValidator.max(max)
      inputTypeValue = INPUT_TYPES.SLIDER
    }
  }

  let defaultValue

  if (
    type === tListString &&
    Array.isArray(odsUserInput.default) &&
    odsUserInput.default.length === 0
  ) {
    yupValidator = yupValidator.default(() => '')
    defaultValue = ''
  } else if (
    odsUserInput.default &&
    inputTypeValue === INPUT_TYPES.AUTOCOMPLETE
  ) {
    const option = odsUserInput.default
    yupValidator = yupValidator.default(() => option)
    defaultValue = odsUserInput.default
  } else if (odsUserInput.default != null) {
    yupValidator = yupValidator.default(() => odsUserInput.default)
    defaultValue = odsUserInput.default
  }

  return {
    validation: yupValidator,
    inputType: inputTypeValue,
    defaultValue: defaultValue,
    disable,
  }
}

/**
 * @param {ODSUserInput} odsUserInput - ODS User Input
 * @returns {import('./schema').Field} Field Properties
 */
export const schemaOdsUserInputField = (odsUserInput = {}) => {
  const type = odsUserInputType(odsUserInput)

  const { validation, inputType, defaultValue, disable } =
    odsUserInputValidation(type, odsUserInput)

  const odsUserInputLabel =
    odsUserInput.label ??
    T[odsUserInput.name] ??
    sentenceCase(odsUserInput.name)
  const config = {
    name: odsUserInput.name,
    label: odsUserInputLabel,
    tooltip: odsUserInput.description,
    grid: { md: 6 },
    sensitive: odsUserInput.sensitive,
  }

  const {
    string: tstring,
    number: tnumber,
    bool: tbool,
    list: tlist,
    listString: tListString,
    map: tmap,
  } = ODS_USER_INPUT_TYPES

  let values

  switch (type) {
    case tstring: {
      config.type = inputType

      config.validation = validation

      if (odsUserInput.match && Array.isArray(odsUserInput.match.values)) {
        const match = odsUserInput.match
        values = match.values.map((option) => ({
          text: option,
          value: option,
        }))
        config.values = values

        config.optionsOnly = true
      } else if (
        odsUserInput.match &&
        isPlainObject(odsUserInput.match.values) &&
        odsUserInput.match.grouped_by
      ) {
        const dependentValues = (dependencies = []) => {
          const [dependencyValue] = dependencies
          const matchValues = odsUserInput.match.values[dependencyValue] || []
          if (!matchValues.length) {
            const { setValue } = useFormContext()
            setValue(odsUserInput.name, '')
          }

          return arrayToOptions(matchValues, { addEmpty: true })
        }
        const dependency = odsUserInput.match.grouped_by
        config.values = dependentValues
        config.optionsOnly = true
        config.clearInvalid = true
        config.dependOf = [dependency]
      }

      break
    }

    case tnumber: {
      config.type = inputType
      config.validation = validation
      if (
        odsUserInput.match &&
        isPlainObject(odsUserInput.match.values) &&
        'min' in odsUserInput.match.values
      ) {
        config.grid = { xs: 12, md: 6 }
        config.htmlType = 'number'
        const fieldProps = {
          min: odsUserInput.match.values.min,
          step: 1,
        }
        if ('max' in odsUserInput.match.values) {
          fieldProps.max = odsUserInput.match.values.max
        }
        config.inputProps = fieldProps
        config.fieldProps = fieldProps
      }

      break
    }
    case tbool: {
      config.type = inputType
      config.validation = validation.yesOrNo()
      config.grid = { md: 12 }

      break
    }

    case tlist: {
      values = odsUserInput.match.values.map((option) => ({
        text: option,
        value: option,
      }))

      config.type = inputType

      config.validation = validation

      if (odsUserInput.match && odsUserInput.grouped_by) {
        const match = odsUserInput.match
        values = match.values.map((option) => ({
          text: option,
          value: option,
        }))
        config.values = values
        config.dependencies = odsUserInput.grouped_by
        config.optionsOnly = true
      } else if (odsUserInput.match) {
        const match = odsUserInput.match
        values = match.values.map((option) => ({
          text: option,
          value: option,
        }))
        config.values = values

        config.optionsOnly = true
      } else {
        config.values = values
        config.optionsOnly = true
      }

      break
    }

    case tListString: {
      config.type = inputType
      config.tooltip = [T.PressKeysToAddAHost, ['ENTER']]
      config.validation = validation
      config.multiple = true
      break
    }

    case tmap: {
      config.type = inputType
      config.validation = validation

      break
    }

    default: {
      config.type = inputType
      config.validation = validation

      break
    }
  }

  if (defaultValue !== undefined) {
    config.defaultValue = defaultValue
  }

  if (disable) {
    if (config.fieldProps) {
      config.fieldProps.disabled = true
    } else {
      config.fieldProps = { disabled: true }
    }
  }

  return applyInputSelector(config, odsUserInput.selector)
}
