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

import { Suspense } from 'react'
import { useHistory } from 'react-router-dom'
import PropTypes from 'prop-types'
import { Box, Stack } from '@mui/material'
import { Cancel, Lock, WarningTriangle } from 'iconoir-react'
import { RESOURCE_NAMES, STYLE_BUTTONS, T } from '@ConstantsModule'
import {
  Button,
  DetailsDrawer,
  ResourceLinkNotice,
  SkeletonLoading,
} from '@ComponentsModule'
import { useTranslation } from '@ProvidersModule'
import { getResourceSingleView } from '@modules/containers/ResourceSingleView/registry'
import { getResourceName } from '@modules/containers/ResourceSingleView/stack'

/**
 * @param {object} props - Loading content props
 * @param {Function} props.handleClose - Close callback
 * @returns {object} Resource details loading content
 */
const ResourceSingleViewLoading = ({ handleClose }) => (
  <Box
    role="status"
    aria-label="Loading resource details"
    aria-busy="true"
    sx={(theme) => ({
      display: 'flex',
      flex: '1 1 0',
      flexDirection: 'column',
      minHeight: 0,
      width: '100%',
      gap: `${theme.scale[550]}px`,
    })}
  >
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <SkeletonLoading loading width="40%" height={32} />
      <Button
        type={STYLE_BUTTONS.TYPE.TRANSPARENT}
        size="small"
        iconOnly={<Cancel width="16px" height="16px" />}
        tooltip={T.Close}
        onClick={handleClose}
      />
    </Box>
    <SkeletonLoading loading width="100%" height={96} />
    <Box
      sx={(theme) => ({
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
        gap: `${theme.scale[500]}px`,
      })}
    >
      <SkeletonLoading loading width="100%" height={160} />
      <SkeletonLoading loading width="100%" height={160} />
    </Box>
    <Box sx={{ flex: '1 1 0', minHeight: 0 }}>
      <SkeletonLoading loading width="100%" height="100%" />
    </Box>
  </Box>
)

ResourceSingleViewLoading.propTypes = {
  handleClose: PropTypes.func,
}

ResourceSingleViewLoading.displayName = 'ResourceSingleViewLoading'

/**
 * @param {object} props - Error content props
 * @param {string} props.resourceTitle - Type of resource named by the link
 * @param {string} props.resourceId - Valid ID from the URL
 * @param {string} props.listTitle - Resource collection title
 * @param {boolean} props.isUnavailable - Resource is missing or inaccessible
 * @param {Function} props.handleClose - Return to the resource list
 * @param {Function} props.handleRetry - Retry loading the linked resource
 * @returns {object} Resource link error content
 */
const ResourceSingleViewError = ({
  resourceTitle,
  resourceId,
  listTitle,
  isUnavailable,
  handleClose,
  handleRetry,
}) => {
  const history = useHistory()
  const { translateText } = useTranslation()
  const reference = `${translateText(resourceTitle)} #${resourceId}`
  const listAction = {
    title: translateText(T.GoToResourceList, [translateText(listTitle)]),
    onClick: handleClose,
  }
  const actions = isUnavailable
    ? [
        listAction,
        {
          title: T.Dashboard,
          onClick: () => history.replace(`/${RESOURCE_NAMES.DASHBOARD}`),
        },
      ]
    : [{ title: T.Retry, onClick: handleRetry }, listAction]

  const getDescription = () => {
    if (isUnavailable) return T.ResourceUnavailableDescription

    const [beforeReference, afterReference] = translateText(
      T.ResourceLoadFailedDescription,
      ['%s']
    ).split('%s')

    return (
      <>
        {beforeReference}
        <span className="ref">{reference}</span>
        {afterReference}
      </>
    )
  }

  return (
    <Stack alignItems="center" spacing={2} width="100%">
      <Box alignSelf="flex-end">
        <Button
          type={STYLE_BUTTONS.TYPE.SECONDARY}
          size="small"
          iconOnly={<Cancel width="16px" height="16px" />}
          tooltip={T.Close}
          aria-label={translateText(T.Close)}
          onClick={handleClose}
        />
      </Box>
      <ResourceLinkNotice
        icon={isUnavailable ? <Lock /> : <WarningTriangle />}
        title={isUnavailable ? T.ResourceUnavailable : T.ResourceLoadFailed}
        description={getDescription()}
        reference={isUnavailable ? reference : undefined}
        status={isUnavailable ? 'information' : 'error'}
        actions={actions}
      />
    </Stack>
  )
}

ResourceSingleViewError.propTypes = {
  resourceTitle: PropTypes.string.isRequired,
  resourceId: PropTypes.string.isRequired,
  listTitle: PropTypes.string.isRequired,
  isUnavailable: PropTypes.bool.isRequired,
  handleClose: PropTypes.func.isRequired,
  handleRetry: PropTypes.func.isRequired,
}

/**
 * @param {object} root0 - Drawer properties
 * @param {object} root0.view - Active resource entry
 * @param {Function} root0.getResourceView - View configuration lookup
 * @param {Function} root0.handleClose - Close callback
 * @returns {object} Hydrated resource drawer or its loading state
 */
const ResourceSingleViewDrawer = ({
  view,
  getResourceView,
  handleClose,
  ...props
}) => {
  const resource = getResourceName(view?.resource)
  const config = getResourceSingleView(resource)

  if (!config || !view) return null

  const { Component, selectedProp, getProps } = config
  const resourceView = getResourceView?.(resource)
  const baseProps =
    getProps?.({ getResourceView, resource, resourceView }) ?? {}
  const loading = (
    <DetailsDrawer
      isOpen
      slots={[[ResourceSingleViewLoading, { handleClose }]]}
    />
  )
  if (view.isHydrating) return loading

  return (
    <Suspense fallback={loading}>
      <Component
        {...baseProps}
        {...view.props}
        {...props}
        {...{ [selectedProp]: [view.data] }}
        handleClose={handleClose}
      />
    </Suspense>
  )
}

ResourceSingleViewDrawer.propTypes = {
  view: PropTypes.shape({
    resource: PropTypes.string,
    data: PropTypes.object,
    props: PropTypes.object,
    isHydrating: PropTypes.bool,
  }),
  getResourceView: PropTypes.func,
  handleClose: PropTypes.func,
}

export {
  ResourceSingleViewDrawer,
  ResourceSingleViewError,
  ResourceSingleViewLoading,
}
