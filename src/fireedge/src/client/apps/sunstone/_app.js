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
import AuthLayout from 'client/apps/sunstone/components/AuthLayout'
import ModalHost from 'client/apps/sunstone/components/ModalHost'
import Notifier, {
  NotifierUpload,
} from 'client/apps/sunstone/components/Notifier'
import { isDevelopment, processTabManifest } from '@UtilsModule'
import { Loader, Sidebar } from '@ComponentsModule'
import { getPendingDestination } from 'client/router/pendingDestination'
import {
  ENDPOINTS,
  getEndpointsByView,
  PATH as SUNSTONE_PATH,
} from 'client/apps/sunstone/routes'
import Router from 'client/router'
import { ENDPOINTS as DEV_ENDPOINTS } from 'client/router/dev'
import { ReactElement, useEffect, useMemo } from 'react'
import { matchPath, useLocation } from 'react-router-dom'
import { _APPS, SERVER_CONFIG, PATH } from '@ConstantsModule'
import {
  oneApi,
  SupportAPI,
  SystemAPI,
  useAuth,
  useGeneralApi,
  useViews,
} from '@FeaturesModule'

export const APP_NAME = _APPS.sunstone

const showSupportTab = (routes = [], find = true) => {
  if (find === true) return routes

  return routes.filter(
    ({ path, listPath }) => path !== PATH.SUPPORT && listPath !== PATH.SUPPORT
  )
}

const isDisabledLayoutRoute = (pathname, routes = []) => {
  const matchDisabledRoute = ({ path, disableLayout } = {}) =>
    disableLayout && path && matchPath(pathname, { path, exact: true })

  return routes.some(({ routes: subRoutes, ...route }) =>
    Array.isArray(subRoutes)
      ? subRoutes.some((subRoute) =>
          matchDisabledRoute({
            ...subRoute,
            disableLayout: subRoute.disableLayout ?? route.disableLayout,
          })
        )
      : matchDisabledRoute(route)
  )
}

/**
 * Sunstone App component.
 *
 * @returns {ReactElement} App rendered.
 */
const SunstoneApp = () => {
  const [
    getSupport,
    {
      isSuccess: isSupportSuccess,
      isUninitialized: isSupportUnchecked,
      isFetching: isSupportChecking,
    },
  ] = SupportAPI.useLazyCheckOfficialSupportQuery()
  const { pathname } = useLocation()
  const { changeAppTitle } = useGeneralApi()
  const { isLogged, externalRedirect, user } = useAuth()
  const { views, view } = useViews()
  const selectedView = views?.[view]
  const isSupportLinkPending =
    selectedView &&
    SERVER_CONFIG?.token_remote_support &&
    pathname.startsWith(`${PATH.SUPPORT}/`) &&
    !isSupportSuccess &&
    (isSupportUnchecked || isSupportChecking)

  const { data: tabManifest = {}, isLoading: isManifestLoading } =
    SystemAPI.useGetTabManifestQuery()

  useEffect(() => {
    changeAppTitle(APP_NAME)
  }, [])

  useEffect(() => {
    if (view && SERVER_CONFIG?.token_remote_support) {
      getSupport()
    }
  }, [view, getSupport])

  const endpoints = useMemo(() => {
    const fixedEndpoints = [
      ...ENDPOINTS,
      ...(isDevelopment() ? DEV_ENDPOINTS : []),
    ]

    if (!selectedView) return fixedEndpoints

    const viewEndpoints = getEndpointsByView(
      selectedView,
      processTabManifest(tabManifest)
    )

    return showSupportTab(
      fixedEndpoints.concat(viewEndpoints),
      isSupportSuccess
    )
  }, [tabManifest, selectedView, isSupportSuccess])

  const resourceLinkRoutes = useMemo(() => {
    if (!selectedView || !Array.isArray(tabManifest)) {
      return []
    }

    const routes = tabManifest.flatMap((tab) => tab.routes ?? [tab])
    const titlesByPath = new Map(routes.map(({ path, title }) => [path, title]))

    return routes
      .filter(({ listPath, path }) => listPath && path)
      .map(({ path, title, listPath }) => ({
        path,
        title,
        listPath,
        listTitle: titlesByPath.get(listPath) ?? title,
      }))
  }, [tabManifest, selectedView])

  const isLayoutDisabled = useMemo(
    () => isDisabledLayoutRoute(pathname, endpoints),
    [endpoints, pathname]
  )
  const isCreationFormRoute = !!matchPath(pathname, {
    path: ['/:resource/create', '/:resource/instantiate'],
    exact: true,
  })

  return (
    <AuthLayout
      subscriptions={[
        oneApi.endpoints.getOneConfig,
        oneApi.endpoints.getSunstoneViews,
      ]}
    >
      {isLogged && (
        <>
          {!isLayoutDisabled && <Sidebar endpoints={endpoints} />}
          <Notifier key={user?.ID} />
          <NotifierUpload />
          <ModalHost />
        </>
      )}
      {isLogged && (isManifestLoading || isSupportLinkPending) ? (
        <Loader />
      ) : (
        <Router
          redirectWhenAuth={
            externalRedirect ||
            getPendingDestination() ||
            SUNSTONE_PATH.DASHBOARD
          }
          endpoints={endpoints}
          resourceLinkRoutes={resourceLinkRoutes}
          layoutVariant={isCreationFormRoute ? 'creation' : 'default'}
        />
      )}
    </AuthLayout>
  )
}

SunstoneApp.displayName = '_SunstoneApp'

export default SunstoneApp
