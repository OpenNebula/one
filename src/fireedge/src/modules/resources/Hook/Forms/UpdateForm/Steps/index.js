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
import { getHookFormValues } from '@ModelsModule'
import {
  STEPS,
  transformBeforeSubmit,
} from '@modules/resources/Hook/Forms/CreateForm/Steps'
import { STEP_ID as TRIGGER_ID } from '@modules/resources/Hook/Forms/CreateForm/Steps/Trigger'
import { STEP_ID as EXECUTION_ID } from '@modules/resources/Hook/Forms/CreateForm/Steps/Execution'

const Steps = createSteps(STEPS, {
  transformInitialValue: (hook, schema) => {
    const values = getHookFormValues(hook)

    return schema.cast(
      { [TRIGGER_ID]: values, [EXECUTION_ID]: values },
      { stripUnknown: true }
    )
  },
  transformBeforeSubmit,
})

export default Steps
