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

import { useHistory } from 'react-router-dom'
import { RESOURCE_NAMES } from '@ConstantsModule'
import { oneApi, useFunctionalityApi, useGeneral } from '@FeaturesModule'
import { useResourceSingleViewContext } from '@ProvidersModule'
import { isSameId } from '@UtilsModule'
import { RESOURCE_SINGLE_VIEW } from '@modules/containers/ResourceSingleView/registry'
import {
  ResourceSingleViewError,
  ResourceSingleViewLoading,
} from '@modules/containers/ResourceSingleView/Drawer'

/**
 * Shows linked resource details in the drawer owned by the list.
 *
 * @param {string} resource - Collection resource name
 * @returns {object} Collection path, linked drawer data and selection handler
 */
export const useLinkedResourceDetails = (resource) => {
  const history = useHistory()
  const { resourceLink } = useResourceSingleViewContext()
  const { zone } = useGeneral()
  const { setSelectedItems } = useFunctionalityApi()
  const { detail } = RESOURCE_SINGLE_VIEW[resource]
  const listPath = `/${resource}`
  const link = resourceLink?.listPath === listPath ? resourceLink : undefined
  const id = link?.id
  const args =
    resource === RESOURCE_NAMES.SUPPORT
      ? { showNotification: false }
      : {
          ...detail.getArgs(id),
          zone: Number(zone),
          showNotification: false,
          syncPool: false,
        }
  const endpoint = detail.linkedEndpoint ?? detail.endpoint
  const { currentData, error, isError, isFetching, isSuccess, refetch } =
    oneApi.endpoints[endpoint].useQuery(args, {
      skip: id === undefined,
      refetchOnMountOrArgChange: true,
    })

  if (id === undefined) {
    return { listPath, selectItems: setSelectedItems }
  }

  const selectItems = (items) => {
    setSelectedItems(items)
    history.replace(listPath)
  }
  const handleClose = () => selectItems([])
  const data = detail.select ? detail.select(currentData, id) : currentData
  const hasDetail = isSameId(data?.ID ?? data?.DOCUMENT?.ID ?? data?.id, id)
  const isUnavailable =
    (hasDetail && detail.belongsToCollection?.(data) === false) ||
    (Boolean(detail.select) && isSuccess && !isFetching && !hasDetail)
  const placeholderSlots = (() => {
    if (
      isUnavailable ||
      (!isFetching && (isError || (isSuccess && !hasDetail)))
    ) {
      return [
        [
          ResourceSingleViewError,
          {
            resourceTitle: link.title,
            resourceId: id,
            listTitle: link.listTitle,
            isUnavailable:
              isUnavailable || error?.status === 404 || error?.status === 403,
            handleClose,
            handleRetry: refetch,
          },
        ],
      ]
    }
    if (!hasDetail) return [[ResourceSingleViewLoading, { handleClose }]]
  })()

  return {
    listPath,
    highlightedId: id,
    selectItems,
    linkedResources: placeholderSlots ? [] : [data],
    drawerProps: {
      placeholderSlots,
      linkedDetail: { args, refetch, isFetching },
    },
  }
}
