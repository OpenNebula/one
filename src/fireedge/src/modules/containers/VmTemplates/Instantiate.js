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
import { debounce } from 'lodash'
import { ReactElement, useEffect } from 'react'
import { useStore } from 'react-redux'
import { Redirect, useHistory, useLocation } from 'react-router'

import {
  GroupAPI,
  oneApi,
  useGeneralApi,
  UserAPI,
  useSystemData,
  useViews,
  VmTemplateAPI,
  getGroupProfileLabels,
  getProfileGroups,
  getUserProfileLabels,
} from '@FeaturesModule'

import {
  DefaultFormStepper,
  SkeletonStepsForm,
  applyLabelChanges,
  getLabelRows,
} from '@ComponentsModule'
import { VmTemplate } from '@ResourcesModule'

import {
  jsonToXml,
  filterTemplateData,
  transformActionsInstantiate,
  encodeLabels,
} from '@UtilsModule'

import {
  ONEADMIN_ID,
  RESOURCE_NAMES,
  T,
  TAB_FORM_MAP,
  PATH,
} from '@ConstantsModule'

const _ = require('lodash')

const hasVmGroup = (vmGroup) =>
  ![undefined, null, ''].includes(vmGroup?.VMGROUP_ID)

const normalizeVmGroup = (vmGroup) => ({
  VMGROUP_ID: hasVmGroup(vmGroup) ? String(vmGroup.VMGROUP_ID) : undefined,
  ROLE: vmGroup?.ROLE || undefined,
})

const isVmGroupModified = (formVmGroup, originalVmGroup, modifications) =>
  Boolean(modifications) ||
  !_.isEqual(normalizeVmGroup(formVmGroup), normalizeVmGroup(originalVmGroup))

/**
 * Displays the instantiation form for a VM Template.
 *
 * @returns {ReactElement} Instantiation form
 */
export function InstantiateVmTemplate() {
  // Reset modified fields + path on mount
  useEffect(() => {
    resetFieldPath()
    resetModifiedFields()
  }, [])

  // Get store
  const store = useStore()

  // Get history
  const history = useHistory()
  const { state: { ID: templateId, NAME: templateName } = {} } = useLocation()

  // Hooks
  const { enqueueInfo, resetFieldPath, resetModifiedFields } = useGeneralApi()
  const [instantiate] = VmTemplateAPI.useInstantiateTemplateMutation()

  const { adminGroup, oneConfig } = useSystemData()

  const { data: apiTemplateDataExtended, isError } =
    VmTemplateAPI.useGetTemplateQuery(
      { id: templateId, extended: true },
      { skip: templateId === undefined }
    )

  const { data: apiTemplateData } = VmTemplateAPI.useGetTemplateQuery(
    { id: templateId, extended: false },
    { skip: templateId === undefined }
  )

  // Clone template to be able to modify it
  const dataTemplateExtended = _.cloneDeep(apiTemplateDataExtended)

  // Get users and groups
  UserAPI.useGetUsersQuery(undefined, { refetchOnMountOrArgChange: false })
  GroupAPI.useGetGroupsQuery(undefined, { refetchOnMountOrArgChange: false })

  // Features of the view
  const { getResourceView } = useViews()
  const resource = RESOURCE_NAMES.VM_TEMPLATE
  const { features } = getResourceView(resource)

  const inheritLabels = async (vmIds, submissionState) => {
    const state = store.getState()
    const { user } = state.auth
    if (
      state.general?.zone !== submissionState.general?.zone ||
      user?.ID !== submissionState.auth?.user?.ID
    )
      return

    const groups = getProfileGroups(state)
    const labels = {
      user: getUserProfileLabels(user),
      group: Object.fromEntries(
        groups.map((group) => [group.NAME, getGroupProfileLabels(group)])
      ),
    }
    const { all } = getLabelRows(
      labels,
      { user, groups, isOneAdmin: String(user?.ID) === ONEADMIN_ID },
      resource,
      [String(templateId)]
    )
    const inherited = all.filter(
      ({ editable, selection }) => editable && selection
    )
    if (!inherited.length) return

    const changes = Object.fromEntries(inherited.map(({ id }) => [id, true]))
    const { labels: updated, affected } = applyLabelChanges(
      labels,
      inherited,
      changes,
      RESOURCE_NAMES.VM,
      vmIds
    )

    const saveLabels = (endpoint, profile, tree) => {
      const template = jsonToXml(
        {
          FIREEDGE: {
            ...profile.TEMPLATE?.FIREEDGE,
            LABELS: encodeLabels(tree),
          },
        },
        { addRoot: true, encode: false }
      )

      return store
        .dispatch(
          endpoint.initiate(
            { id: profile.ID, template, replace: 1 },
            { track: false }
          )
        )
        .unwrap()
    }

    const { updateGroup, updateUser } = oneApi.endpoints
    const requests = groups
      .filter(({ NAME }) => affected.groups.has(NAME))
      .map((group) => saveLabels(updateGroup, group, updated.group[group.NAME]))
    if (affected.user) requests.push(saveLabels(updateUser, user, updated.user))

    await Promise.allSettled(requests)
  }

  const onSubmit = async (templates) => {
    try {
      // Get current state and modified fields
      const currentState = store.getState()
      const modifiedFields = currentState.general?.modifiedFields

      // Iterate over all the templates
      const results = await Promise.allSettled(
        templates.map(async (rawTemplate) => {
          // Get the original template
          const existingTemplate = {
            ...apiTemplateData?.TEMPLATE,
          }

          // Filter template to delete attributes that the user has not interact with them
          const filteredTemplate = filterTemplateData(
            rawTemplate,
            modifiedFields,
            existingTemplate,
            TAB_FORM_MAP,
            {
              instantiate: true,
            }
          )

          const formVmGroup = rawTemplate?.general?.VMGROUP
          const originalVmGroup = existingTemplate?.VMGROUP
          const vmGroupModifications = modifiedFields?.general?.VMGROUP
          const vmGroupModified = isVmGroupModified(
            formVmGroup,
            originalVmGroup,
            vmGroupModifications
          )

          // Override the inherited VM Group only when the user changed its
          // fields. A cleared selection must remove the complete association.
          if (vmGroupModified) {
            if (hasVmGroup(formVmGroup)) {
              filteredTemplate.VMGROUP = formVmGroup
            } else {
              delete filteredTemplate.VMGROUP
            }
          }

          // Every action that is not an human action
          transformActionsInstantiate(
            filteredTemplate,
            apiTemplateData,
            features
          )

          // Convert template to xml
          const template = jsonToXml(filteredTemplate)

          // Instantiate virtual machine
          return instantiate({ ...rawTemplate, template }).unwrap()
        })
      )

      const instantiatedVmIds = results
        .filter(({ status }) => status === 'fulfilled')
        .map(({ value }) => value)
      if (!instantiatedVmIds.length) return

      resetFieldPath()
      resetModifiedFields()
      history.push(PATH.INSTANCE.VMS.LIST)

      await inheritLabels(instantiatedVmIds, currentState)

      const templateInfo = `#${templateId} ${templateName}`
      enqueueInfo(T.InfoVMTemplateInstantiated, [
        instantiatedVmIds.length,
        templateInfo,
      ])
    } catch (err) {
      console.error('Error instantiating template: ', err)
    }
  }

  if (!templateId || isError) {
    return <Redirect to={PATH.TEMPLATE.VMS.LIST} />
  }

  return (
    <>
      {!dataTemplateExtended || !apiTemplateData || _.isEmpty(oneConfig) ? (
        <SkeletonStepsForm />
      ) : (
        <VmTemplate.Forms.InstantiateForm
          initialValues={dataTemplateExtended}
          stepProps={{
            dataTemplateExtended,
            oneConfig,
            adminGroup,
          }}
          onSubmit={debounce(onSubmit, 500)}
          fallback={<SkeletonStepsForm />}
        >
          {(config) => <DefaultFormStepper {...config} />}
        </VmTemplate.Forms.InstantiateForm>
      )}
    </>
  )
}
