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
import PropTypes from 'prop-types'
import { JSXElementConstructor, useEffect, useMemo } from 'react'
import { matchPath, useLocation, Redirect, Switch } from 'react-router-dom'
import { buildBreadcrumbMap, isSameId, isValidResourceId } from '@UtilsModule'
import { LinearProgress } from '@mui/material'
import { TransitionGroup } from 'react-transition-group'
import { PATH, RESOURCE_NAMES, T } from '@ConstantsModule'
import {
  useFunctionalityApi,
  useGeneral,
  useSupportAuth,
} from '@FeaturesModule'
import { ResourceSingleViewHost } from '@ContainersModule'
import { PATH as SUNSTONE_PATH } from 'client/apps/sunstone/routes'
import {
  ENDPOINTS as COMMON_ENDPOINTS,
  PATH as COMMON_PATH,
} from 'client/router/common'

import InternalLayout from 'client/router/InternalLayout'
import NoAuthRoute from 'client/router/NoAuthRoute'
import ProtectedRoute from 'client/router/ProtectedRoute'
import ResourceLinkPage from 'client/router/ResourceLinkPage'

const renderRoute = (
  endpoint,
  collections,
  resourceLinkRoutes,
  resourceLink,
  layoutVariant
) => {
  const { Component, listPath, path, ...route } = endpoint
  const collection = listPath && collections.get(listPath)
  const View = collection ?? Component

  if (!View || (listPath && !collection)) return null

  return (
    <ProtectedRoute key={listPath ?? path} exact path={path} {...route}>
      <ResourceSingleViewHost
        resourceLinkRoutes={resourceLinkRoutes}
        resourceLink={
          listPath && resourceLink?.path === path ? resourceLink : undefined
        }
      >
        <InternalLayout path={path} {...route} layoutVariant={layoutVariant}>
          <View fallback={<LinearProgress />} />
        </InternalLayout>
      </ResourceSingleViewHost>
    </ProtectedRoute>
  )
}

const getResourceFromLocationState = (state) => {
  if (!state) return null

  if (Array.isArray(state)) {
    return state.find(
      (item) => item && typeof item === 'object' && 'ID' in item
    )
  }

  return typeof state === 'object' ? state : null
}

const getResourceBreadcrumbLabel = (state) => {
  const resource = getResourceFromLocationState(state)
  const id = resource?.ID ?? resource?.DOCUMENT?.ID

  if (id === undefined || id === null || id === '') return null

  const name = resource?.NAME ?? resource?.DOCUMENT?.NAME

  return [`#${id}`, name].filter(Boolean).join(' ')
}

const appendResourceToLastBreadcrumb = (breadcrumbs, state) => {
  const resourceLabel = getResourceBreadcrumbLabel(state)

  if (!resourceLabel) return breadcrumbs

  return breadcrumbs?.map((breadcrumb, index) =>
    index === breadcrumbs.length - 1
      ? { ...breadcrumb, label: `${breadcrumb.label} - ${resourceLabel}` }
      : { ...breadcrumb }
  )
}

const normalizeRoutePath = (path = '') => {
  const normalized = `/${String(path).replace(/^\/+|\/+$/g, '')}`

  return normalized === '/' ? normalized : normalized.replace(/\/+$/g, '')
}

const getEndpointPaths = (endpoints = []) => {
  const paths = []
  const collect = (route) => {
    if (route.path) paths.push(route.path)
    route.routes?.forEach(collect)
  }

  endpoints.forEach(collect)

  return paths
}

const getExactResourceActionRoutePath = (paths = [], pathname = '') => {
  const basePath = normalizeRoutePath(pathname)
  const getActionPath = (action) =>
    `${basePath === '/' ? '' : basePath}/${action}`
  const actionPaths = ['create', 'instantiate'].map(getActionPath)

  return (
    actionPaths
      .map((actionPath) =>
        paths.find((path) => normalizeRoutePath(path) === actionPath)
      )
      .find(Boolean) ?? null
  )
}

const getResourceLink = (pathname, search, resourceLinkRoutes) => {
  if (!resourceLinkRoutes.length) return undefined

  const match = matchPath(pathname, {
    path: resourceLinkRoutes.map(({ path }) => path),
    exact: true,
  })

  if (match) {
    const route = resourceLinkRoutes.find(({ path }) => path === match.path)
    const { id } = match.params
    const zones = new URLSearchParams(search).getAll('zone')
    const [zone] = zones
    const invalidZone =
      zone !== undefined && (zones.length > 1 || !isValidResourceId(zone))

    return {
      ...route,
      id,
      zone,
      invalidLinkDescription: !isValidResourceId(id)
        ? T.InvalidResourceLinkDescription
        : invalidZone
        ? T.InvalidResourceLinkZoneDescription
        : undefined,
    }
  }

  const unknownMatch = matchPath(pathname, {
    path: '/:resource/:id',
    exact: true,
  })

  if (
    unknownMatch &&
    !Object.values(RESOURCE_NAMES).includes(
      unknownMatch.params.resource.toLowerCase()
    )
  ) {
    return {
      path: unknownMatch.path,
      invalidLinkDescription: T.InvalidResourceLinkTypeDescription,
    }
  }
}

/**
 * @param {object} props - Props
 * @param {string} props.redirectWhenAuth
 * - Pathname to redirect when user isn authenticated
 * @param {object[]} props.endpoints - App endpoints
 * @param {object[]} props.resourceLinkRoutes - Detail routes from the manifest
 * @param {string} props.layoutVariant - Layout variant
 * @returns {JSXElementConstructor} Router
 */
const Router = ({
  redirectWhenAuth,
  endpoints,
  resourceLinkRoutes,
  layoutVariant,
}) => {
  const { pathname, search, state } = useLocation()
  const { zone } = useGeneral()
  const { user: supportUser } = useSupportAuth()
  const getBreadcrumbs = useMemo(
    () => buildBreadcrumbMap(endpoints),
    [endpoints]
  )
  const endpointPaths = useMemo(() => getEndpointPaths(endpoints), [endpoints])
  const routes = useMemo(
    () =>
      endpoints.flatMap((endpoint) =>
        Array.isArray(endpoint.routes) ? endpoint.routes : [endpoint]
      ),
    [endpoints]
  )
  const collections = useMemo(
    () =>
      new Map(
        routes
          .filter(({ listPath, Component }) => !listPath && Component)
          .map(({ path, Component }) => [path, Component])
      ),
    [routes]
  )

  const { setBreadcrumbs, setResourceCreatePath } = useFunctionalityApi()

  useEffect(() => {
    const breadCrumbs = appendResourceToLastBreadcrumb(
      getBreadcrumbs(pathname),
      state
    )
    setBreadcrumbs(breadCrumbs)
    const actionPath = getExactResourceActionRoutePath(endpointPaths, pathname)
    const createPath = actionPath
      ? getBreadcrumbs(actionPath)?.at(-1) ?? null
      : null
    const isSupportPath = pathname === PATH.SUPPORT
    setResourceCreatePath(isSupportPath && !supportUser ? null : createPath)
  }, [endpointPaths, getBreadcrumbs, pathname, state, supportUser])

  const resourceLink = getResourceLink(pathname, search, resourceLinkRoutes)
  const requiresZoneSwitch =
    resourceLink?.zone !== undefined &&
    !resourceLink.invalidLinkDescription &&
    !isSameId(resourceLink.zone, zone)
  const blockedDetailPath =
    (resourceLink?.invalidLinkDescription || requiresZoneSwitch) &&
    resourceLink.listPath
      ? resourceLink.path
      : undefined

  return (
    <TransitionGroup>
      <Switch>
        {routes
          .filter(
            ({ path }) => !blockedDetailPath || path !== blockedDetailPath
          )
          .map((route) =>
            renderRoute(
              route,
              collections,
              resourceLinkRoutes,
              resourceLink,
              layoutVariant
            )
          )}
        {COMMON_ENDPOINTS?.map(({ Component, ...rest }, index) => (
          <NoAuthRoute
            key={index}
            exact
            redirectWhenAuth={redirectWhenAuth}
            {...rest}
          >
            <Component />
          </NoAuthRoute>
        ))}
        {resourceLink && (
          <ProtectedRoute exact path={resourceLink.path}>
            <InternalLayout>
              <ResourceLinkPage
                resourceLink={resourceLink}
                endpointPaths={endpointPaths}
                requiresZoneSwitch={requiresZoneSwitch}
                currentZone={zone}
              />
            </InternalLayout>
          </ProtectedRoute>
        )}
        <ProtectedRoute>
          <Redirect to={COMMON_PATH.LOGIN} />
        </ProtectedRoute>
      </Switch>
    </TransitionGroup>
  )
}

Router.propTypes = {
  redirectWhenAuth: PropTypes.string,
  resourceLinkRoutes: PropTypes.arrayOf(
    PropTypes.shape({
      path: PropTypes.string.isRequired,
      title: PropTypes.string,
      listPath: PropTypes.string,
      listTitle: PropTypes.string,
    })
  ),
  endpoints: PropTypes.arrayOf(
    PropTypes.shape({
      Component: PropTypes.object,
      icon: PropTypes.object,
      label: PropTypes.string,
      path: PropTypes.string,
      sidebar: PropTypes.bool,
      disableLayout: PropTypes.bool,
      routes: PropTypes.array,
    })
  ),
  layoutVariant: PropTypes.oneOf(['default', 'creation']),
}

Router.defaultProps = {
  redirectWhenAuth: SUNSTONE_PATH.DASHBOARD,
  endpoints: [],
  resourceLinkRoutes: [],
  layoutVariant: 'default',
}

Router.displayName = 'Router'

export default Router
