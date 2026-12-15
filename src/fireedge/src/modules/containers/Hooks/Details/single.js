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

import { Component } from 'react'
import { Translate, useTranslation } from '@ProvidersModule'
import PropTypes from 'prop-types'
import { useHistory } from 'react-router'
import { Stack, useTheme } from '@mui/material'
import {
  DetailsDrawer,
  InfoSlot,
  SummarySlot,
  Tag,
  TabSlot,
  ContentSlot,
  SkeletonLoading,
  ButtonGroup,
  ToggleGroup,
  ResourceActionConfirmation,
  AlertNotification,
} from '@ComponentsModule'
import { RefreshDouble, Edit, Trash, Cancel, Lock, NoLock } from 'iconoir-react'
import {
  HookAPI,
  useAuth,
  useGeneral,
  useGeneralApi,
  useModalsApi,
} from '@FeaturesModule'
import { T, PATH } from '@ConstantsModule'
import {
  HOOK_ACTIONS,
  HOOK_TYPES,
  getHookCategoryTags,
  getHookExecutionState,
  getHookTriggerLabel,
  getLatestHookExecutions,
  hasHookId,
  isHookLocked,
  isHookManageLocked,
  isValidHookName,
} from '@ModelsModule'
import { Hook } from '@ResourcesModule'

/**
 * @param {object} props - Drawer properties
 * @param {boolean} props.isOpen - Whether one hook is selected
 * @param {object} props.selectedHook - Hook selected in the list or by ID
 * @param {Array} props.actions - Available actions from the hook view
 * @param {Function} props.handleClose - Close the drawer
 * @returns {Component} Single hook details drawer
 */
export const SingleView = ({
  isOpen = false,
  selectedHook = {},
  actions = [],
  handleClose,
}) => {
  const { palette } = useTheme()
  const { translate } = useTranslation()

  const { isOneAdmin } = useAuth()
  const { zone } = useGeneral()
  const { enqueueError } = useGeneralApi()
  const history = useHistory()
  const { showModal } = useModalsApi()
  const id = selectedHook.ID
  const skip = !isOpen || !hasHookId(id)
  const {
    currentData: refreshedHook,
    isFetching,
    isError,
    isSuccess,
    refetch: refreshHook,
  } = HookAPI.useGetHookQuery(
    { id, zone },
    { skip, refetchOnMountOrArgChange: true }
  )
  const [remove, { isLoading: isRemoving }] = HookAPI.useRemoveHookMutation()
  const [rename, { isLoading: isRenaming }] = HookAPI.useRenameHookMutation()
  const [lock, { isLoading: isLocking }] = HookAPI.useLockHookMutation()
  const [unlock, { isLoading: isUnlocking }] = HookAPI.useUnlockHookMutation()
  const logs = HookAPI.useGetHookLogsQuery({ id, zone }, { skip })

  const hasDetails = hasHookId(id) && String(refreshedHook?.ID) === String(id)
  const hook = hasDetails ? refreshedHook : selectedHook
  const loadFailed = isError || (isSuccess && !hasDetails)
  const owner = hook.UNAME ?? hook.UID ?? selectedHook.UNAME ?? selectedHook.UID
  const group = hook.GNAME ?? hook.GID ?? selectedHook.GNAME ?? selectedHook.GID
  const supportedType = HOOK_TYPES.includes(
    String(hook.TYPE ?? '').toLowerCase()
  )
  const record = getLatestHookExecutions(logs.currentData ?? [])[String(id)]
  const result = getHookExecutionState(record)
  const isLocked = isHookLocked(hook)
  const isBusy =
    isFetching || isRemoving || isRenaming || isLocking || isUnlocking
  const isLockDisabled = !hasDetails || isBusy || loadFailed
  const isActionsDisabled = isLockDisabled || isHookManageLocked(hook)
  const canEdit = actions.includes(HOOK_ACTIONS.UPDATE_DIALOG)

  const handleRefresh = () => {
    refreshHook()
    logs.refetch()
  }
  const handleUpdate = () => history.push(PATH.SYSTEM.HOOKS.UPDATE, hook)
  const handleRename = async (name) => {
    if (!canEdit || isActionsDisabled) return

    if (!isValidHookName(name)) {
      enqueueError(T.HookInvalidName)

      return
    }

    await rename({ id, zone, name })
  }
  const handleLockChange = (isLockAction) => {
    const title = isLockAction ? T.Lock : T.Unlock
    const action = isLockAction ? lock : unlock
    const description = isLockAction
      ? T['resource.lock.confirmation']
      : T['resource.unlock.confirmation']

    return showModal({
      isConfirmDialog: true,
      dialogProps: {
        title,
        dataCy: isLockAction ? 'modal-lock' : 'modal-unlock',
        description: (
          <ResourceActionConfirmation
            description={description}
            resources={hook}
            resourceType={T.Hooks}
          />
        ),
        confirmLabel: title,
      },
      onSubmit: async () => {
        const { error } = await action({ id, zone })
        if (!error) await refreshHook()
      },
    })
  }
  const handleOpenDeleteForm = (failure) =>
    showModal({
      isConfirmDialog: true,
      dialogProps: {
        title: translate(T.HookDeleteNamed, [hook?.NAME ?? id]),
        dataCy: 'hook-delete-confirmation',
        confirmLabel: failure
          ? translate(T.HookRetryDelete)
          : translate(T.HookDeleteHook),
        confirmButtonProps: { isDestructive: true },
        description: (
          <Stack spacing={2}>
            <ResourceActionConfirmation
              description={
                <Translate
                  word={T.HookDeleteCommand}
                  values={[hook.TEMPLATE?.COMMAND ?? '—']}
                />
              }
              resources={hook}
              resourceType={T.Hooks}
            />
            {failure && (
              <AlertNotification
                type="secondary"
                status="error"
                title={T.HookDeleteError}
                description={T.HookDeleteErrorDescription}
                isDismissible={false}
              />
            )}
          </Stack>
        ),
      },
      onSubmit: async () => {
        const { error } = await remove({ id, zone })
        if (
          error &&
          Number(error.status) !== 404 &&
          Number(error.data?.id) !== 404
        ) {
          handleOpenDeleteForm(error)
        } else {
          handleClose()
        }
      },
    })
  const lockOptions = isOneAdmin
    ? [
        actions.includes(HOOK_ACTIONS.LOCK) && {
          startIcon: <Lock width="16px" height="16px" />,
          onClick: () => handleLockChange(true),
          value: HOOK_ACTIONS.LOCK,
          dataCy: 'action-hook-lock',
          tooltip: T.Lock,
          isDisabled: isLockDisabled,
        },
        actions.includes(HOOK_ACTIONS.UNLOCK) && {
          startIcon: <NoLock width="16px" height="16px" />,
          onClick: () => handleLockChange(false),
          value: HOOK_ACTIONS.UNLOCK,
          dataCy: 'action-hook-unlock',
          tooltip: T.Unlock,
          isDisabled: isLockDisabled,
        },
      ].filter(Boolean)
    : []
  const toggleOptions = [
    [
      canEdit && {
        value: 'edit',
        startIcon: <Edit width="16px" height="16px" />,
        tooltip: translate(T.Edit),
        isDisabled: isActionsDisabled || !supportedType,
        onClick: handleUpdate,
        'data-cy': 'hook-edit',
      },
      {
        value: 'refresh',
        startIcon: <RefreshDouble width="16px" height="16px" />,
        tooltip: translate(T.Refresh),
        isDisabled: skip || isBusy,
        onClick: handleRefresh,
      },
    ].filter(Boolean),
    [
      actions.includes(HOOK_ACTIONS.DELETE) && {
        value: 'delete',
        startIcon: (
          <Trash
            width="16px"
            height="16px"
            style={{
              color: isActionsDisabled
                ? palette.text.disabled
                : palette.icon.error,
            }}
          />
        ),
        tooltip: translate(T.Delete),
        isDisabled: isActionsDisabled,
        isDestructive: true,
        onClick: () => handleOpenDeleteForm(),
        'data-cy': 'hook-delete',
      },
      {
        value: 'close',
        startIcon: <Cancel width="16px" height="16px" />,
        tooltip: translate(T.Close),
        onClick: handleClose,
      },
    ].filter(Boolean),
  ]

  return (
    <DetailsDrawer
      isOpen={isOpen && hasHookId(id)}
      isLoading={isFetching}
      slots={[
        [
          InfoSlot,
          {
            id: hasHookId(id) ? String(id) : undefined,
            title: hook.NAME ?? translate(T.Hook),
            isTitleEditable: canEdit,
            onTitleChange: handleRename,
            isTitleEditDisabled: isActionsDisabled,
            labels: [
              [T.Owner, owner],
              [T.Group, group],
            ].filter(([, value]) => value != null),
            Toolbar: () => (
              <Stack direction="row" alignItems="center" spacing={2}>
                {lockOptions.length > 0 ? (
                  <ButtonGroup
                    selected={[
                      isLocked ? HOOK_ACTIONS.LOCK : HOOK_ACTIONS.UNLOCK,
                    ]}
                    buttons={lockOptions}
                  />
                ) : (
                  isLocked && <Tag>{translate(T.Locked)}</Tag>
                )}
                <ToggleGroup size="medium" options={toggleOptions} />
              </Stack>
            ),
            dataCy: 'hook-detail',
          },
        ],
        hasDetails &&
          !loadFailed && [
            SummarySlot,
            {
              labels: [
                [
                  <Stack
                    key="hook-categories"
                    direction="row"
                    gap={0.5}
                    flexWrap="wrap"
                  >
                    {getHookCategoryTags(hook, translate).map(
                      ({ label, status }, index) => (
                        <Tag key={index} status={status}>
                          {label}
                        </Tag>
                      )
                    )}
                  </Stack>,
                  translate(T.Type),
                ],
                [
                  hook.TYPE === 'api'
                    ? hook.TEMPLATE?.CALL
                    : getHookTriggerLabel(hook, translate),
                  hook.TYPE === 'api'
                    ? translate(T.HookApiMethod)
                    : translate(T.HookTrigger),
                ],
                [
                  !supportedType
                    ? '—'
                    : hook.TYPE === 'api'
                    ? translate(T.HookEveryCall)
                    : translate(T.HookEveryMatchingResource),
                  translate(T.AppliesTo),
                ],
                [
                  logs.isError ? (
                    translate(T.HookUnavailable)
                  ) : logs.isFetching ? (
                    translate(T.Loading)
                  ) : (
                    <Tag status={result.status}>{translate(result.text)}</Tag>
                  ),
                  translate(T.HookLastExecution),
                ],
              ],
            },
          ],
        !hasDetails &&
          !loadFailed && [
            ContentSlot,
            { children: <SkeletonLoading loading width="100%" height={96} /> },
          ],
        loadFailed && [
          ContentSlot,
          {
            children: (
              <AlertNotification
                type="secondary"
                status="error"
                isDismissible={false}
                description={T.HookLoadDetailsError}
              />
            ),
          },
        ],
        hasDetails &&
          !loadFailed && [
            TabSlot,
            {
              tabs: Hook.Tabs.Single,
              resourceId: Hook.RID,
              tabProps: { selected: hook, zone },
            },
            { flex: '1 1 0', minHeight: 0 },
          ],
      ].filter(Boolean)}
    />
  )
}

SingleView.displayName = 'SingleView'

SingleView.propTypes = {
  isOpen: PropTypes.bool,
  selectedHook: PropTypes.object,
  actions: PropTypes.array,
  handleClose: PropTypes.func.isRequired,
}
