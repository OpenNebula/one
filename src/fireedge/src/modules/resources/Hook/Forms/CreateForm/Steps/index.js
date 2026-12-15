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

import { createSteps } from '@UtilsModule'
import Trigger, { STEP_ID as TRIGGER_ID } from './Trigger'
import Execution, { STEP_ID as EXECUTION_ID } from './Execution'
import Review from './Review'
import { SCHEMA as triggerSchema } from './Trigger/schema'
import { SCHEMA as executionSchema } from './Execution/schema'

export const STEPS = [Trigger, Execution, Review]

/**
 * Validate both sections when the stepper submits, including quick save during editing.
 *
 * @param {object} formData - Values grouped by step.
 * @param {object} original - Initial hook.
 * @param {object} stepProps - Step configuration.
 * @param {Function} stepProps.translate - Active translator.
 * @returns {object} Validated hook attributes.
 */
export const transformBeforeSubmit = (formData, original, { translate }) => ({
  ...triggerSchema(translate).validateSync(formData[TRIGGER_ID]),
  ...executionSchema(translate).validateSync(formData[EXECUTION_ID]),
})

const Steps = createSteps(STEPS, { transformBeforeSubmit })

export default Steps
