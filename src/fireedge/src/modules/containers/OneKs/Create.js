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
import { generatePath, useHistory, useLocation } from 'react-router-dom'
import { OneKsAPI, useGeneralApi, useSystemData } from '@FeaturesModule'

import { DefaultFormStepper, SkeletonStepsForm } from '@ComponentsModule'
import { OneKs } from '@ResourcesModule'

import { createFieldsFromOneKsOdsUserInputs } from '@UtilsModule'
import { T, ONEKS_OPERATIONS, PATH } from '@ConstantsModule'

/**
 * Displays the creation form for a kubernetes cluster.
 *
 * @returns {ReactElement} - The kubernetes cluster form component
 */
export function CreateOneKsCluster() {
  const history = useHistory()
  const { state } = useLocation()
  const { adminGroup } = useSystemData()
  const clusterId = adminGroup ? state?.ID : undefined

  const { enqueueSuccess, enqueueError } = useGeneralApi()
  const [createOneKsCluster] = OneKsAPI.useCreateOneKsClusterMutation()

  const { data: families } = OneKsAPI.useGetOneKsFamiliesQuery()

  const familiesUserInputs = createFieldsFromOneKsOdsUserInputs(families)

  const initialValues = clusterId
    ? { cluster: { cluster: `${clusterId}` } }
    : undefined

  const onSubmit = async (template) => {
    try {
      // Create cluster
      const newCluster = await createOneKsCluster({ template }).unwrap()

      const newClusterId = newCluster?.DOCUMENT?.ID
      // Go to clusters list
      history.push(
        generatePath(PATH.ONEKS.CREATE_CLOUD_LOGS, {
          id: newClusterId,
        }),
        {
          operation: ONEKS_OPERATIONS.CREATE.name,
        }
      )

      enqueueSuccess(T.SuccessK8sClusterCreated, newClusterId)
    } catch (error) {
      enqueueError(T.ErrorK8sClusterOperation)
    }
  }

  return (
    <>
      {families ? (
        <OneKs.Forms.CreateOneKsClusterForm
          initialValues={initialValues}
          onSubmit={onSubmit}
          stepProps={{
            families: familiesUserInputs,
            clusterId,
            adminGroup,
          }}
          fallback={<SkeletonStepsForm />}
        >
          {(config) => <DefaultFormStepper {...config} />}
        </OneKs.Forms.CreateOneKsClusterForm>
      ) : (
        <SkeletonStepsForm />
      )}
    </>
  )
}
