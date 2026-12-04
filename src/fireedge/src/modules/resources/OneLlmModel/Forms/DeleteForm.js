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

/**
 * Opens deletion confirmation for the selected models.
 *
 * @returns {object} Confirmation opener and mutation state
 */
export const useDeleteModelConfirmation = () => {
  const { showModal } = useModalsApi()
  const [remove, { isLoading }] = OneLlmAPI.useDeleteOneLlmModelMutation()

  const open = (models, onSuccess) =>
    showModal({
      isConfirmDialog: true,
      dialogProps: {
        title: T.Delete,
        dataCy: 'modal-delete-models',
        description: (
          <ResourceActionConfirmation
            description={T['resource.delete.confirmation']}
            resources={models.map(({ id, name }) => ({ ID: id, NAME: name }))}
            resourceType={T.Models}
          />
        ),
        confirmLabel: T.Delete,
        confirmButtonProps: { isDestructive: true },
      },
      onSubmit: async () => {
        try {
          await Promise.all(models.map(({ id }) => remove({ id }).unwrap()))
          onSuccess?.()
        } catch {
          return false
        }
      },
    })

  return { open, isLoading }
}
