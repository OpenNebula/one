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

import {
  Button,
  DetailsDrawer,
  InfoSlot,
  ResourceActionConfirmation,
  TabSlot,
} from '@ComponentsModule'
import { STYLE_BUTTONS, T } from '@ConstantsModule'
import { HOOK_ACTIONS, isHookManageLocked } from '@ModelsModule'
import {
  HookAPI,
  useFunctionalityApi,
  useGeneral,
  useGeneralApi,
  useModalsApi,
} from '@FeaturesModule'
import { Hook } from '@ResourcesModule'
import { useTranslation } from '@ProvidersModule'
import { Stack } from '@mui/material'
import { Cancel, Trash } from 'iconoir-react'
import PropTypes from 'prop-types'
import { Component } from 'react'

/**
 * @param {object} root0 - Params
 * @param {boolean} root0.isOpen - Is open
 * @param {Array} root0.selectedHooks - Selected hooks
 * @param {Array} root0.actions - Available actions from the hook view
 * @param {Function} root0.handleSelect - Open one hook
 * @param {Function} root0.handleDeselect - Deselect one hook
 * @param {Function} root0.handleClose - Handle close
 * @returns {Component} - Aggregated view details drawer
 */
export const AggregatedView = ({
  isOpen = false,
  selectedHooks = [],
  actions = [],
  handleSelect,
  handleDeselect,
  handleClose,
}) => {
  const { translate } = useTranslation()
  const { zone } = useGeneral()
  const { enqueueError } = useGeneralApi()
  const { setSelectedItems } = useFunctionalityApi()
  const { showModal } = useModalsApi()
  const [remove, { isLoading: isRemoving }] = HookAPI.useRemoveHookMutation()

  const handleOpenDeleteForm = () =>
    showModal({
      isConfirmDialog: true,
      dialogProps: {
        title: translate(T.HookDeleteSelectedHooks),
        dataCy: 'modal-delete-hooks',
        description: (
          <ResourceActionConfirmation
            description={T.HookBulkDeleteDescription}
            resources={selectedHooks}
            resourceType={T.Hooks}
          />
        ),
        confirmLabel: T.Delete,
        confirmButtonProps: {
          isDestructive: true,
        },
      },
      onSubmit: async () => {
        const results = await Promise.all(
          selectedHooks.map(async ({ ID }) => {
            const { error } = await remove({ id: ID, zone })
            if (
              error &&
              Number(error.status) !== 404 &&
              Number(error.data?.id) !== 404
            ) {
              return String(ID)
            }
          })
        )
        const failedIds = results.filter(Boolean)
        if (failedIds.length) {
          setSelectedItems(failedIds)
          enqueueError(T.HookBulkDeletePartialFailure)
        } else {
          handleClose()
        }
      },
    })

  const isActionsDisabled = isRemoving || selectedHooks.some(isHookManageLocked)

  return (
    <DetailsDrawer
      isOpen={isOpen}
      slots={[
        [
          InfoSlot,
          {
            title: translate(T.HooksSelected, [selectedHooks.length]),
            Toolbar: () => (
              <Stack direction="row" spacing={2}>
                {actions.includes(HOOK_ACTIONS.DELETE) && (
                  <Button
                    type={STYLE_BUTTONS.TYPE.PRIMARY}
                    size="small"
                    startIcon={<Trash width={'16px'} height={'16px'} />}
                    onClick={handleOpenDeleteForm}
                    isDestructive
                    isDisabled={isActionsDisabled}
                    data-cy="action-hook-delete-selected"
                  >
                    {T.DeleteSelected}
                  </Button>
                )}
                <Button
                  type={STYLE_BUTTONS.TYPE.TRANSPARENT}
                  size="small"
                  iconOnly={<Cancel width="16px" height="16px" />}
                  onClick={handleClose}
                />
              </Stack>
            ),
          },
        ],
        [
          TabSlot,
          {
            tabs: Hook.Tabs.Aggregated,
            resourceId: Hook.RID,
            tabProps: {
              selected: selectedHooks,
              handleSelect,
              handleDeselect,
            },
          },
          { flex: '1 1 0', minHeight: 0 },
        ],
      ]}
    />
  )
}

AggregatedView.displayName = 'AggregatedView'

AggregatedView.propTypes = {
  isOpen: PropTypes.bool,
  selectedHooks: PropTypes.array,
  actions: PropTypes.array,
  handleSelect: PropTypes.func,
  handleDeselect: PropTypes.func,
  handleClose: PropTypes.func,
}
