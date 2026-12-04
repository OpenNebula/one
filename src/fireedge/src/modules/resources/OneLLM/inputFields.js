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
import { boolean } from 'yup'
import { INPUT_TYPES } from '@ConstantsModule'
import { schemaOdsUserInputField } from '@UtilsModule'

/**
 * Builds typed fields from OneLLM catalogue inputs.
 *
 * @param {object[]} inputs - Selected input definitions
 * @returns {object[]} Fields with defaults, sensitivity and requirement indicators
 */
export const inputFields = (inputs = []) =>
  inputs.map((input) => {
    const field = schemaOdsUserInputField(input)
    if (input.type === 'bool') {
      field.validation = input.mandatory
        ? boolean().required()
        : boolean().notRequired()
    }
    if (input.default !== undefined) {
      field.validation = field.validation.default(input.default)
      field.defaultValue = input.default
    }

    return {
      ...field,
      type: input.sensitive ? INPUT_TYPES.PASSWORD : field.type,
      fieldProps: {
        placeholder: input.description,
        ...field.fieldProps,
        isRequired: !!input.mandatory,
        isOptional: !input.mandatory,
      },
      grid: { md: 12 },
    }
  })
