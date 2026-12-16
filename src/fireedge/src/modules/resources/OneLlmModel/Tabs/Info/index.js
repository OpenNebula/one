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
import { Box } from '@mui/material'
import {
  DetailsCard,
  PermissionsTab,
  OwnershipTab,
  Tag,
} from '@ComponentsModule'
import { T } from '@ConstantsModule'
import {
  aggregateOwnership,
  aggregatePermissions,
  formatDisplaySize,
  timeToString,
} from '@UtilsModule'
import { getStyles } from '@modules/resources/OneLlmModel/Tabs/Info/styles'

/**
 * @param {object} props - Tab props
 * @param {object} props.data - Selected models and action handlers
 * @param {object} props.config - Panel visibility and actions
 * @returns {*} Model information, permissions and ownership
 */
export const Info = ({ data = {}, config = {} }) => {
  const {
    selected = {},
    handleChangePermission,
    handleChangeOwnership,
    isActionsDisabled,
  } = data
  const resources = [].concat(selected).filter(Boolean)
  const isSingle = resources.length === 1
  const metadata = resources.map(
    ({
      uid: resourceUid,
      uname: resourceUname,
      gid: resourceGid,
      gname: resourceGname,
      permissions: resourcePermissions,
    }) => ({
      UID: resourceUid,
      UNAME: resourceUname,
      GID: resourceGid,
      GNAME: resourceGname,
      PERMISSIONS: resourcePermissions,
    })
  )
  const permissions = aggregatePermissions(metadata)
  const {
    UID: uid,
    UNAME: uname,
    GID: gid,
    GNAME: gname,
  } = aggregateOwnership(metadata)
  const isDisabled = isActionsDisabled || resources.length === 0
  const {
    id,
    name,
    description,
    publisher,
    source = {},
    registration_time: registered,
  } = isSingle ? resources[0] : {}

  return (
    <Box sx={getStyles()}>
      <Box className="mainContainer">
        <Box className="permsInfoContainer">
          {config.information_panel?.enabled && isSingle && (
            <Box className="detailsContainer">
              <DetailsCard
                title={T.Information}
                options={[
                  [T.ID, id],
                  [T.Name, name],
                  [T.Description, description],
                  [
                    T.Publisher,
                    publisher ? (
                      <Tag key="publisher" title={publisher} status="default" />
                    ) : (
                      '-'
                    ),
                  ],
                  [
                    T.Source,
                    source.type ? (
                      <Tag key="source" title={source.type} status="default" />
                    ) : (
                      '-'
                    ),
                  ],
                  [T.Repository, source.reference],
                  [T.Revision, source.revision],
                  [
                    T.Size,
                    source.size == null
                      ? undefined
                      : formatDisplaySize(source.size, 'B'),
                  ],
                  [T.Registered, timeToString(registered)],
                ].map(([label, value]) => [label, value ?? '-'])}
              />
            </Box>
          )}
          <Box className="permissionsOwnershipContainer">
            {config.permissions_panel?.enabled && (
              <PermissionsTab
                title={T.Permissions}
                actions={config.permissions_panel.actions}
                options={{
                  ownerUse: permissions?.OWNER_U,
                  ownerManage: permissions?.OWNER_M,
                  ownerAdmin: permissions?.OWNER_A,
                  groupUse: permissions?.GROUP_U,
                  groupManage: permissions?.GROUP_M,
                  groupAdmin: permissions?.GROUP_A,
                  otherUse: permissions?.OTHER_U,
                  otherManage: permissions?.OTHER_M,
                  otherAdmin: permissions?.OTHER_A,
                }}
                handleEdit={handleChangePermission}
                isDisabled={
                  isDisabled ||
                  resources.some((resource) => !resource.permissions)
                }
              />
            )}
            {config.ownership_panel?.enabled && (
              <OwnershipTab
                title={T.Ownership}
                actions={config.ownership_panel.actions}
                userId={uid == null ? undefined : Number(uid)}
                userName={uname}
                groupId={gid == null ? undefined : Number(gid)}
                groupName={gname}
                handleEdit={handleChangeOwnership}
                isDisabled={isDisabled}
              />
            )}
          </Box>
        </Box>
      </Box>
    </Box>
  )
}

Info.propTypes = { data: PropTypes.object, config: PropTypes.object }
Info.id = 'info'
Info.title = T.Info
