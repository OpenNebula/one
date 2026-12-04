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

import { mixed, object, string } from 'yup'
import { INPUT_TYPES, T } from '@ConstantsModule'
import {
  arrayToOptions,
  getValidationFromFields,
  isValidRFC1123,
  sentenceCase,
} from '@UtilsModule'

/**
 * @param {object} params - Source selector state
 * @param {string[]} params.sources - Available source types
 * @param {boolean} params.isFetching - Whether source types are loading
 * @returns {object[]} General model fields
 */
export const FIELDS = ({ sources = [], isFetching = false } = {}) => [
  {
    name: 'name',
    label: T.Name,
    type: INPUT_TYPES.TEXT,
    tooltip: T.RFC1123Tooltip,
    grid: { md: 6 },
    validation: string()
      .trim()
      .required()
      .max(63, T.RFC1123MaxLength)
      .test('rfc1123', T.RFC1123, isValidRFC1123)
      .default(''),
    fieldProps: { isRequired: true },
  },
  {
    name: 'publisher',
    label: T.Publisher,
    type: INPUT_TYPES.TEXT,
    grid: { md: 6 },
    fieldProps: { isOptional: true },
    validation: string().trim().default(''),
  },
  {
    name: 'description',
    label: T.Description,
    tooltip: T.ModelDescriptionTooltip,
    type: INPUT_TYPES.TEXT,
    fieldProps: { multiline: true, rows: 3, isOptional: true },
    grid: { md: 12 },
    validation: string().trim().default(''),
  },
  {
    name: 'TYPE',
    label: T.Source,
    tooltip: T.ModelSourceTooltip,
    type: INPUT_TYPES.AUTOCOMPLETE,
    optionsOnly: true,
    values: arrayToOptions(sources, { addEmpty: false, getText: sentenceCase }),
    fieldProps: { isDisabled: isFetching || !sources.length, isRequired: true },
    validation: string().required().default(''),
    grid: { md: 12 },
  },
]

export const SCHEMA = object({
  ...getValidationFromFields(FIELDS()),
  DEFINITION: mixed()
    .required(T.ModelSourceInputsUnavailable)
    .test(
      'selected-source-loaded',
      T.ModelSourceInputsUnavailable,
      function (definition) {
        return (
          definition?.type === this.parent.TYPE &&
          Array.isArray(definition?.inputs)
        )
      }
    ),
})
