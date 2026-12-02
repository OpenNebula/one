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

import { useRef } from 'react'
import PropTypes from 'prop-types'
import { Copy } from 'iconoir-react'
import { CopyLinkPopover, ToggleGroup } from '@ComponentsModule'
import { T } from '@ConstantsModule'
import { useCopyResourceLink } from '@HooksModule'
import { useResourceSingleViewContext } from '@ProvidersModule'

/**
 * Adds the canonical link action to a resource's detail toolbar.
 *
 * @param {object} props - Toggle group and resource props
 * @param {string} props.resource - Resource collection name
 * @param {number|string} [props.id] - Resource ID
 * @param {boolean} props.isOpen - Whether the drawer is open
 * @param {Array} props.options - Existing toolbar groups
 * @returns {object} Resource toolbar and manual copy popover
 */
export const ResourceLinkActions = ({
  resource,
  id,
  isOpen,
  options,
  ...props
}) => {
  const { resourceLinkRoutes } = useResourceSingleViewContext()
  const path = resourceLinkRoutes?.find(
    ({ listPath }) => listPath === `/${resource}`
  )?.path
  const anchor = useRef()
  const { copyLink, isValidId, manualCopyUrl, closeManualCopy } =
    useCopyResourceLink({ path, id, isOpen })

  const refreshGroupIndex = options.findIndex((group) =>
    group.some((item) => item?.value === 'refresh')
  )
  const groups =
    path && refreshGroupIndex !== -1
      ? options.map((group, index) => {
          if (index !== refreshGroupIndex) return group

          const refreshIndex = group.findIndex(
            (item) => item?.value === 'refresh'
          )

          return [
            ...group.slice(0, refreshIndex),
            {
              ref: anchor,
              startIcon: <Copy width="16px" height="16px" />,
              onClick: copyLink,
              value: 'copy-link',
              dataCy: 'action-copy-link',
              tooltip: T.CopyLink,
              'aria-label': T.CopyResourceLink,
              isDisabled: !isValidId,
              isSelectable: false,
            },
            ...group.slice(refreshIndex),
          ]
        })
      : options

  return (
    <>
      <ToggleGroup {...props} options={groups} />
      <CopyLinkPopover
        anchorEl={anchor.current}
        url={manualCopyUrl}
        onClose={closeManualCopy}
      />
    </>
  )
}

ResourceLinkActions.propTypes = {
  resource: PropTypes.string.isRequired,
  id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  isOpen: PropTypes.bool.isRequired,
  options: PropTypes.array.isRequired,
}
