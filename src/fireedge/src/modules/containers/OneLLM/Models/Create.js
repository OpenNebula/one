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

import { ReactElement } from 'react'
import { useHistory } from 'react-router-dom'
import { DefaultFormStepper, SkeletonStepsForm } from '@ComponentsModule'
import { PATH, T } from '@ConstantsModule'
import { OneLlmAPI, useGeneralApi } from '@FeaturesModule'
import { OneLlmModel } from '@ResourcesModule'

/**
 * Displays the model registration page with dynamic source inputs.
 *
 * @returns {ReactElement} Model registration form
 */
export function CreateOneLlmModel() {
  const history = useHistory()
  const { enqueueSuccess } = useGeneralApi()
  const [create] = OneLlmAPI.useCreateOneLlmModelMutation()

  const handleCancel = () => history.push(PATH.ONELLM.MODELS.LIST)
  const onSubmit = async (template) => {
    try {
      const model = await create({ template }).unwrap()
      enqueueSuccess(T.SuccessModelCreated, model?.id)
      history.push(PATH.ONELLM.MODELS.LIST)
    } catch {
      // The shared API handler reports errors; keep the form available to retry.
      return false
    }
  }

  return (
    <OneLlmModel.Forms.CreateForm
      onSubmit={onSubmit}
      fallback={<SkeletonStepsForm />}
    >
      {(config) => <DefaultFormStepper {...config} onCancel={handleCancel} />}
    </OneLlmModel.Forms.CreateForm>
  )
}
