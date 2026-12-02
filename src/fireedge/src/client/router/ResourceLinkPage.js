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
import { useHistory } from 'react-router-dom'
import { LinearProgress } from '@mui/material'
import { Globe, Lock, Shuffle, WarningTriangle } from 'iconoir-react'
import { ResourceLinkNotice } from '@ComponentsModule'
import { PATH, T } from '@ConstantsModule'
import {
  SystemAPI,
  useAuthApi,
  useFunctionalityApi,
  useGeneralApi,
  useViews,
  ZoneAPI,
} from '@FeaturesModule'
import { useTranslation } from '@ProvidersModule'
import { isSameId } from '@UtilsModule'
import {
  getEndpointsByView,
  PATH as SUNSTONE_PATH,
} from 'client/apps/sunstone/routes'

/**
 * @param {object} root0 - Resource link page options
 * @param {object} root0.resourceLink - Matched resource link and its validation result
 * @param {string[]} root0.endpointPaths - Routes available in the current view
 * @param {boolean} root0.requiresZoneSwitch - Whether the link targets another zone
 * @param {string|number} root0.currentZone - Active zone ID
 * @returns {object} Resource link notice
 */
const ResourceLinkPage = ({
  resourceLink,
  endpointPaths,
  requiresZoneSwitch,
  currentZone,
}) => {
  const { path, id, title, listPath, listTitle, zone, invalidLinkDescription } =
    resourceLink
  const history = useHistory()
  const { translateText } = useTranslation()
  const { view, views } = useViews()
  const { changeView } = useAuthApi()
  const { changeZone } = useGeneralApi()
  const { setSelectedItems } = useFunctionalityApi()
  const { data: viewDefinitions = [] } =
    SystemAPI.useGetSunstoneAvailableViewsQuery(undefined, {
      skip: Boolean(invalidLinkDescription) || requiresZoneSwitch,
    })
  const {
    currentData: zones = [],
    isFetching: isFetchingZones,
    isError: hasZoneError,
    refetch: refetchZones,
  } = ZoneAPI.useGetZonesQuery(undefined, {
    skip: zone === undefined || Boolean(invalidLinkDescription),
    refetchOnMountOrArgChange: requiresZoneSwitch,
  })
  const targetZone = zones.find(({ ID }) => isSameId(ID, zone))

  const goToDashboard = () => history.replace(SUNSTONE_PATH.DASHBOARD)
  const vmListPath = endpointPaths.includes(PATH.INSTANCE.VMS.LIST)
    ? PATH.INSTANCE.VMS.LIST
    : undefined

  const getExitActions = (targetPath, targetTitle) => [
    ...(targetPath
      ? [
          {
            title: translateText(T.GoToResourceList, [
              translateText(targetTitle),
            ]),
            onClick: () => history.replace(targetPath),
          },
        ]
      : []),
    { title: T.GoToDashboard, onClick: goToDashboard },
  ]

  const getViewLabel = (viewId) => {
    const viewName = viewDefinitions.find(
      ({ name, type }) => (type ?? name) === viewId
    )?.name
    const defaultName = T[`groups.view.${viewId}.name`] ?? viewId
    const label = translateText(T[viewName] ?? viewName ?? defaultName)

    return label.replace(/ view$/, ' View')
  }

  const getZoneNoticeProps = (reference) => {
    if (hasZoneError) {
      return {
        icon: <Globe />,
        status: 'error',
        title: T.ResourceLinkZoneLoadFailed,
        description: T.ResourceLinkZoneLoadFailedDescription,
        actions: [
          { title: T.Retry, onClick: refetchZones },
          { title: T.GoToDashboard, onClick: goToDashboard },
        ],
      }
    }

    if (!targetZone) {
      return {
        icon: <Globe />,
        status: 'error',
        title: T.ResourceLinkZoneUnavailable,
        description: translateText(T.ResourceLinkZoneUnavailableDescription, [
          zone,
        ]),
        reference,
        actions: getExitActions(vmListPath, T.VMs),
      }
    }

    const current = zones.find(({ ID }) => isSameId(ID, currentZone))
    const currentName =
      current?.NAME ?? `${translateText(T.Zone)} ${currentZone}`

    return {
      icon: <Globe />,
      title: T.ResourceLinkZoneMismatch,
      description: translateText(T.ResourceLinkZoneMismatchDescription, [
        targetZone.NAME,
        currentName,
      ]),
      reference,
      actions: [
        {
          title: translateText(T.SwitchTo, [targetZone.NAME]),
          onClick: () => {
            setSelectedItems([])
            changeZone(Number(zone))
          },
        },
        {
          title: translateText(T.StayIn, [currentName]),
          onClick: goToDashboard,
        },
      ],
    }
  }

  const getNoticeProps = () => {
    if (invalidLinkDescription) {
      const canOpenList = endpointPaths.includes(listPath)

      return {
        icon: <WarningTriangle />,
        status: 'error',
        title: T.InvalidResourceLink,
        description: invalidLinkDescription,
        actions: getExitActions(
          canOpenList ? listPath : vmListPath,
          canOpenList ? listTitle : T.VMs
        ),
      }
    }

    const reference = [
      title && `${translateText(title)} #${id}`,
      zone !== undefined &&
        `${translateText(T.Zone)} ${targetZone?.NAME ?? zone}`,
    ]
      .filter(Boolean)
      .join(' · ')
    if (requiresZoneSwitch) return getZoneNoticeProps(reference)

    const viewLabel = getViewLabel(view)
    const alternativeView = Object.keys(views).find(
      (viewId) =>
        viewId !== view &&
        getEndpointsByView(views[viewId], [{ path }]).length > 0
    )

    if (alternativeView) {
      const alternativeViewLabel = getViewLabel(alternativeView)

      return {
        icon: <Shuffle />,
        title: translateText(T.ResourceAvailableInView, [alternativeViewLabel]),
        description: translateText(T.ResourceAvailableInViewDescription, [
          viewLabel,
          alternativeViewLabel,
        ]),
        reference,
        actions: [
          {
            title: translateText(T.SwitchTo, [alternativeViewLabel]),
            onClick: () => changeView(alternativeView),
          },
          {
            title: translateText(T.StayIn, [viewLabel]),
            onClick: goToDashboard,
          },
        ],
      }
    }

    return {
      icon: <Lock />,
      title: translateText(T.ResourceUnavailableInView, [viewLabel]),
      description: translateText(T.ResourceUnavailableInViewDescription, [
        translateText(listTitle ?? title),
      ]),
      reference,
      actions: getExitActions(vmListPath, T.VMs),
    }
  }

  if (requiresZoneSwitch && isFetchingZones) {
    return <LinearProgress aria-label={translateText(T.LoadingZones)} />
  }

  return (
    <ResourceLinkNotice
      {...getNoticeProps()}
      sx={{ mt: 4, mx: 'auto', maxWidth: 720 }}
    />
  )
}

ResourceLinkPage.propTypes = {
  resourceLink: PropTypes.shape({
    path: PropTypes.string.isRequired,
    id: PropTypes.string,
    title: PropTypes.string,
    listPath: PropTypes.string,
    listTitle: PropTypes.string,
    zone: PropTypes.string,
    invalidLinkDescription: PropTypes.string,
  }).isRequired,
  endpointPaths: PropTypes.arrayOf(PropTypes.string).isRequired,
  requiresZoneSwitch: PropTypes.bool.isRequired,
  currentZone: PropTypes.oneOfType([PropTypes.string, PropTypes.number])
    .isRequired,
}

export default ResourceLinkPage
