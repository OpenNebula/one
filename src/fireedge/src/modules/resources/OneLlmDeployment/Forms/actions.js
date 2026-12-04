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
import { ResourceActionConfirmation } from '@ComponentsModule'
import { OneLlmAPI, useModalsApi } from '@FeaturesModule'
import { T } from '@ConstantsModule'
import { createAsyncForm } from '@UtilsModule'
import { RecoverDialog } from './RecoverForm'

export const RecoverForm = createAsyncForm(() =>
  import('@modules/resources/OneLlmDeployment/Forms/RecoverForm')
)

/**
 * Confirms lifecycle operations and waits for all bulk requests, preserving failed selections.
 *
 * @returns {object} Confirmation opener and mutation state
 */
export const useDeploymentConfirmation = () => {
  const { showModal } = useModalsApi()
  const [remove, removing] = OneLlmAPI.useDeleteOneLlmDeploymentMutation()
  const [recover, recovering] = OneLlmAPI.useRecoverOneLlmDeploymentMutation()
  const open = (deployments, action, onDeleteFromDb) => {
    if (!deployments.length) return
    let pending = deployments
    const submit = async ({ action: recoveryAction = 'retry' } = {}) => {
      const results = await Promise.allSettled(
        pending.map(({ id }) =>
          (action === 'delete'
            ? remove({ id })
            : recover({ id, action: recoveryAction })
          ).unwrap()
        )
      )
      pending = pending.filter(
        (_, index) => results[index].status === 'rejected'
      )
      if (pending.length) return false
      if (action === 'recover' && recoveryAction === 'delete-db')
        onDeleteFromDb?.()
      // Accepted operations remain visible until refreshed API data removes them.
    }

    if (action === 'recover') {
      return showModal({
        isCustomDialog: true,
        form: RecoverDialog,
        customDialogProps: { resources: deployments },
        dialogProps: {
          title: T.Recover,
          dataCy: 'modal-recover-deployments',
          sx: {
            width: { xs: 'calc(100vw - 32px)', md: '520px' },
            maxWidth: 'calc(100vw - 32px)',
          },
        },
        onSubmit: submit,
      })
    }

    return showModal({
      isConfirmDialog: true,
      dialogProps: {
        title: T.Delete,
        dataCy: 'modal-delete-deployments',
        description: (
          <ResourceActionConfirmation
            description={T.DeploymentDeleteConfirmation}
            resources={deployments}
            resourceType={T.Deployments}
          />
        ),
        confirmLabel: T.Delete,
        confirmButtonProps: { isDestructive: true },
      },
      onSubmit: submit,
    })
  }

  return { open, isLoading: removing.isLoading || recovering.isLoading }
}
