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

import { get } from 'lodash'
import { createSteps, getObjectSchemaFromFields } from '@UtilsModule'
import General from '@modules/resources/OneLlmModel/Forms/CreateForm/Steps/General'
import UserInputs from '@modules/resources/OneLlmModel/Forms/CreateForm/Steps/UserInputs'
import { FIELDS as inputFields } from '@modules/resources/OneLlmModel/Forms/CreateForm/Steps/UserInputs/schema'

/**
 * Builds a model registration from the selected source definition and typed inputs.
 *
 * @param {object} form - Form values
 * @returns {object} Model registration attributes
 */
export const toModelTemplate = (form) => {
  const { name, description, publisher } = form.general
  const { TYPE: type, DEFINITION: definition } = form.general
  const values = getObjectSchemaFromFields(
    inputFields(definition.inputs)
  ).validateSync(form.user_inputs?.values ?? {}, {
    stripUnknown: true,
  })
  const source = { type }

  for (const input of definition.inputs) {
    const value = get(values, input.name)
    if (value === undefined || value === null || value === '') continue
    if (input.sensitive) {
      source.credentials ??= {}
      source.credentials[input.name] = value
    } else {
      source[input.name] = value
    }
  }

  return {
    name,
    ...(description && { description }),
    ...(publisher && { publisher }),
    source,
  }
}

export default createSteps([General, UserInputs], {
  transformBeforeSubmit: toModelTemplate,
})
