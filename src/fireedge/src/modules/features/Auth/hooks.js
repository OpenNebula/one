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
/* eslint-disable jsdoc/require-jsdoc */
import { useCallback, useMemo } from 'react'
import { createSelector } from '@reduxjs/toolkit'
import { shallowEqual, useDispatch, useSelector } from 'react-redux'
import { GeneralSlice } from '@modules/features/General/slice'
import { AuthSlice } from '@modules/features/Auth/slice'
import { SystemAPI, oneApi } from '@modules/features/OneApi'
import { parseLabels } from '@UtilsModule'
import { merge } from 'lodash'
import {
  _APPS,
  RESOURCE_NAMES,
  ONEADMIN_ID,
  DEFAULT_SCHEME,
  DEFAULT_LANGUAGE,
} from '@ConstantsModule'

const { name: generalSlice } = GeneralSlice

const { name: authSlice, actions } = AuthSlice

const APPS_WITH_VIEWS = [_APPS.sunstone].map((app) => app.toLowerCase())

const appNeedViews = () => {
  const { appTitle } = useSelector((state) => state[generalSlice], shallowEqual)

  return useMemo(() => APPS_WITH_VIEWS.includes(appTitle), [appTitle])
}

// --------------------------------------------------------------
// Authenticate Hooks
// --------------------------------------------------------------

// Share the merged tree across all useAuth consumers.
const selectGroupLabels = createSelector(
  [(groups) => groups, (_, defaults) => defaults],
  (groups, defaults) =>
    groups?.reduce((acc, group) => {
      acc[group.NAME] = merge(
        {},
        defaults?.[group.NAME] ?? {},
        defaults?.[`$${group.NAME}`] ?? {},
        parseLabels(group?.TEMPLATE?.FIREEDGE?.LABELS ?? {})
      )

      return acc
    }, {})
)

export const useAuth = () => {
  const auth = useSelector((state) => state[authSlice], shallowEqual)
  const { user, view, isLoginInProgress, sessionVerified } = auth

  const waitViewToLogin = appNeedViews() ? !!view : true

  const { data: defaultLabelsResponse = {}, isLoading: isLabelsLoading } =
    oneApi.endpoints.getDefaultLabels.useQueryState(undefined, {
      skip: !user,
    })
  const defaultLabels = defaultLabelsResponse?.data ?? defaultLabelsResponse

  const { data: groups, isLoading: isGroupsLoading } =
    oneApi.endpoints.getGroups.useQueryState(undefined, {
      skip: !user?.GROUPS?.ID,
    })

  const isOneAdmin = user?.ID === ONEADMIN_ID

  const authGroups = useMemo(() => {
    if (!groups) return []

    return [user?.GROUPS?.ID]
      .flat()
      .map((id) => groups.find(({ ID }) => ID === id))
      .filter(Boolean)
  }, [groups, user?.GROUPS?.ID])

  const groupLabels = selectGroupLabels(groups, defaultLabels?.group)

  const userLabels = useMemo(() => {
    const labels = merge(
      {},
      defaultLabels?.user ?? {},
      parseLabels(
        user?.TEMPLATE?.FIREEDGE?.LABELS ?? user?.TEMPLATE?.LABELS ?? {}
      )
    )

    return labels
  }, [
    defaultLabels?.user,
    user?.TEMPLATE?.FIREEDGE?.LABELS,
    user?.TEMPLATE?.LABELS,
  ])

  return useMemo(
    () => ({
      ...auth,
      user,
      isOneAdmin: isOneAdmin,
      groups: authGroups,
      defaultLabels: defaultLabels,
      // Merge user settings with the defaults
      settings: {
        SCHEME: DEFAULT_SCHEME,
        LANG: DEFAULT_LANGUAGE,
        DISABLE_ANIMATIONS: 'NO',
        ...(user?.TEMPLATE ?? {}),
        ...(user?.TEMPLATE?.FIREEDGE ?? {}),
      },
      labels: { user: userLabels, group: groupLabels },
      isLogged:
        !!user && !!authGroups?.length && !isLoginInProgress && waitViewToLogin,
      isSessionVerified:
        sessionVerified && !isGroupsLoading && !isLabelsLoading,
    }),
    [
      groupLabels,
      userLabels,
      isGroupsLoading,
      isLabelsLoading,
      sessionVerified,
      user,
      isLoginInProgress,
      authGroups,
      auth,
      waitViewToLogin,
      defaultLabels,
    ]
  )
}

export const useSystemData = () => {
  const { data: oneConfig = {} } = SystemAPI.useGetOneConfigQuery()

  const { user } = useAuth()
  const userGroup = Array.isArray(user?.GROUPS?.ID)
    ? user?.GROUPS?.ID
    : [user?.GROUPS?.ID]
  const adminGroup = userGroup?.includes?.('0')

  return { oneConfig, adminGroup }
}

export const useDisableInputByUserAndConfig = (input = '') => {
  const { adminGroup, oneConfig } = useSystemData()

  return {
    disabled: !adminGroup && oneConfig.VM_RESTRICTED_ATTR?.includes?.(input),
  }
}

export const useAuthApi = () => {
  const dispatch = useDispatch()

  return {
    changeView: (view) => dispatch(actions.changeView(view)),
    changeAuthUser: (user) => dispatch(actions.changeAuthUser(user)),
    setErrorMessage: (message) => dispatch(actions.setErrorMessage(message)),
    changeExternalRedirect: (url) =>
      dispatch(actions.changeExternalRedirect(url)),
  }
}

// --------------------------------------------------------------
// View Hooks
// --------------------------------------------------------------

export const useViews = () => {
  const { user, view } = useSelector((state) => state[authSlice], shallowEqual)

  const { data: { views = {} } = {} } =
    oneApi.endpoints.getSunstoneViews.useQueryState(undefined, {
      skip: !user,
    })

  /**
   * Looking for resource view of user authenticated.
   *
   * @param {RESOURCE_NAMES} resourceName - Name of resource
   * @returns {object} Returns view of resource
   */
  const getResourceView = useCallback(
    (resourceName) =>
      views?.[view]?.find(
        ({ resource_name: name }) =>
          `${name}`.toLowerCase() === `${resourceName}`.toLowerCase()
      ),
    [view, views]
  )

  /**
   * Check if user has a view for a resource.
   *
   * @param {RESOURCE_NAMES} resourceName - Name of resource
   * @returns {boolean} Returns true if user has a view for a resource
   */
  const hasAccessToResource = useCallback(
    (resourceName) => !!getResourceView(resourceName),
    [getResourceView]
  )

  return useMemo(
    () => ({
      ...Object.values(RESOURCE_NAMES).reduce(
        (listOfResourceViews, resourceName) => ({
          ...listOfResourceViews,
          [resourceName]: getResourceView(resourceName),
        }),
        {}
      ),
      hasAccessToResource,
      getResourceView,
      views,
      view,
    }),
    [getResourceView, hasAccessToResource, view, views]
  )
}
