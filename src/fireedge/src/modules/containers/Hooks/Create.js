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

import { Stack } from '@mui/material'
import PropTypes from 'prop-types'
import { useEffect, useRef, useState } from 'react'
import { Redirect, useLocation, useRouteMatch } from 'react-router'
import {
  AlertNotification,
  Button,
  DefaultFormStepper,
  SkeletonStepsForm,
} from '@ComponentsModule'
import { PATH, RESOURCE_NAMES, T } from '@ConstantsModule'
import { HookAPI, useGeneral, useGeneralApi, useViews } from '@FeaturesModule'
import {
  buildHookTemplate,
  getHookFormValues,
  hasHookId,
  HOOK_ACTIONS,
  HOOK_TYPES,
  isHookManageLocked,
} from '@ModelsModule'
import { useTranslation } from '@ProvidersModule'
import { Hook } from '@ResourcesModule'
import { getActionsAvailable, jsonToXml } from '@UtilsModule'
import { useHookFormNavigation } from '@modules/containers/Hooks/useHookFormNavigation'

const formNotice = (status, description, title) => (
  <AlertNotification
    type="secondary"
    status={status}
    description={description}
    title={title}
    isDismissible={false}
  />
)

/**
 * Loads the selected hook before mounting the shared form.
 *
 * @returns {object} Hook creation or update form.
 */
export function CreateHook() {
  const { zone } = useGeneral()
  const { getResourceView } = useViews()
  const { state, search } = useLocation()
  const editing = Boolean(
    useRouteMatch({ path: PATH.SYSTEM.HOOKS.UPDATE, exact: true })
  )
  const id = state?.ID ?? new URLSearchParams(search).get('id')
  const hasEditId = hasHookId(id) && /^\d+$/.test(String(id))
  const actions = getActionsAvailable(
    getResourceView(RESOURCE_NAMES.HOOK)?.actions ?? {}
  )
  const permitted = actions.includes(
    editing ? HOOK_ACTIONS.UPDATE_DIALOG : HOOK_ACTIONS.CREATE_DIALOG
  )
  const { currentData: hook, isError } = HookAPI.useGetHookQuery(
    { id, zone },
    {
      skip: !editing || !hasEditId || !permitted,
      refetchOnMountOrArgChange: true,
    }
  )

  if (!permitted) return formNotice('warning', T.HookActionNotPermitted)
  if (editing) {
    if (!hasEditId) return <Redirect to={PATH.SYSTEM.HOOKS.LIST} />
    if ((isError && !hook) || (hook && String(hook.ID) !== String(id)))
      return formNotice('error', T.HookLoadForEditError)
    if (!hook) return <SkeletonStepsForm maxContentWidth={675} />
    if (!HOOK_TYPES.includes(String(hook.TYPE).toLowerCase()))
      return formNotice(
        'information',
        T.HookUnknownTypeEditHint,
        T.HookUnknownType
      )
    if (isHookManageLocked(hook))
      return formNotice('information', T.HookLockRestriction, T.Locked)
  }

  return (
    <HookEditor
      key={`${zone}/${editing ? id : 'create'}`}
      zone={zone}
      original={editing ? hook : undefined}
    />
  )
}

// The API updates the template and the name in separate requests.
const getEditChanges = (form, original) => {
  const name = form.NAME.trim()
  const template = buildHookTemplate(form, original)
  const previous = buildHookTemplate(getHookFormValues(original), original)
  const xml = jsonToXml(template)

  return {
    name: name === original.NAME ? undefined : name,
    template:
      xml === jsonToXml(previous) ? undefined : { xml, value: template },
  }
}

const HookEditor = ({ original, zone }) => {
  const { translate } = useTranslation()
  const { enqueueSuccess } = useGeneralApi()
  const [allocate] = HookAPI.useAllocateHookMutation()
  const [update] = HookAPI.useUpdateHookMutation()
  const [rename] = HookAPI.useRenameHookMutation()
  const [fetchHook] = HookAPI.useLazyGetHookQuery()

  const baseline = useRef(original)
  const pending = useRef(false)
  const mounted = useRef(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState()
  const blocked = useRef(false)
  const { leave, onDraftChange } = useHookFormNavigation(pending, translate)
  const editing = hasHookId(original?.ID)
  const Form = editing ? Hook.Forms.UpdateForm : Hook.Forms.CreateForm

  useEffect(() => {
    mounted.current = true

    return () => {
      mounted.current = false
    }
  }, [])

  const onCancel = () => {
    if (!pending.current)
      leave(
        PATH.SYSTEM.HOOKS.LIST,
        editing ? { selectedHookId: String(original.ID) } : undefined
      )
  }

  const onSubmit = async (form) => {
    if (!mounted.current || pending.current || blocked.current) return
    const initial = baseline.current
    const changes = editing ? getEditChanges(form, initial) : undefined

    let id = original?.ID
    let mutationStarted = false
    let templateSaved = false
    pending.current = true
    setBusy(true)
    setNotice(undefined)
    try {
      if (changes) {
        const current = await fetchHook({ id, zone }, false).unwrap()
        if (!mounted.current) return
        if (isHookManageLocked(current)) {
          blocked.current = true
          throw new Error(translate(T.HookLockedWhileEditing))
        }
        if (
          current.NAME !== initial.NAME ||
          JSON.stringify(current.TEMPLATE) !== JSON.stringify(initial.TEMPLATE)
        ) {
          blocked.current = true
          throw new Error(translate(T.HookChangedWhileEditing))
        }
        if (changes.template) {
          mutationStarted = true
          await update({
            id,
            zone,
            template: changes.template.xml,
            replace: 0,
          }).unwrap()
          // A separate rename may fail. Retry from the configuration already saved.
          baseline.current = { ...current, TEMPLATE: changes.template.value }
          templateSaved = true
        }
        if (changes.name !== undefined) {
          mutationStarted = true
          await rename({ id, zone, name: changes.name }).unwrap()
        }
      } else {
        mutationStarted = true
        id = await allocate({
          zone,
          template: jsonToXml(buildHookTemplate(form, undefined, true)),
        }).unwrap()
      }
    } catch (error) {
      if (!mounted.current) return
      const removed =
        editing &&
        (Number(error?.status) === 404 || Number(error?.data?.id) === 404)
      const uncertain =
        mutationStarted && (!error?.status || Number(error.status) >= 500)
      if (removed || uncertain) blocked.current = true
      const message =
        (removed && translate(T.HookRemovedWhileEditing)) ||
        error?.message ||
        error?.data ||
        translate(T.HookDraftPreserved)
      setNotice({
        status: 'error',
        description: [
          templateSaved && translate(T.HookConfigurationSavedButRenamingFailed),
          typeof message === 'string'
            ? message
            : translate(T.HookRequestFailed),
          uncertain && translate(T.HookSaveResultUncertain),
        ]
          .filter(Boolean)
          .join(' '),
      })

      return
    } finally {
      pending.current = false
      if (mounted.current) setBusy(false)
    }

    if (mounted.current) {
      enqueueSuccess(editing ? T.SuccessHookUpdated : T.SuccessHookCreated, id)
      leave(PATH.SYSTEM.HOOKS.LIST)
    }
  }

  return (
    <>
      {notice && formNotice(notice.status, notice.description)}
      {blocked.current && (
        <Button onClick={onCancel}>{T.HookReturnToHooks}</Button>
      )}
      <Stack
        width="100%"
        flex="1 0 auto"
        inert={busy || blocked.current ? '' : undefined}
      >
        <Form
          stepProps={{ translate, editing, onDraftChange }}
          initialValues={baseline.current}
          onSubmit={onSubmit}
          fallback={<SkeletonStepsForm maxContentWidth={675} />}
        >
          {(config) => (
            <Hook.Forms.ScriptNoticeProvider>
              <DefaultFormStepper
                {...config}
                onCancel={onCancel}
                update={editing}
              />
            </Hook.Forms.ScriptNoticeProvider>
          )}
        </Form>
      </Stack>
    </>
  )
}
HookEditor.propTypes = {
  original: PropTypes.object,
  zone: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
}
