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
import { useMemo } from 'react'
import { Box } from '@mui/material'
import {
  DetailsDrawer,
  InfoSlot,
  SummarySlot,
  TabSlot,
  Button,
  LabelButton,
} from '@ComponentsModule'
import { OneLlmDeployment } from '@ResourcesModule'
import { OneLlmAPI } from '@FeaturesModule'
import { RESOURCE_NAMES, STYLE_BUTTONS, T } from '@ConstantsModule'
import {
  aggregateMetrics,
  getCommonValue,
  getPermissionOctet,
} from '@UtilsModule'
import { getOneLlmDeploymentStateLabel } from '@ModelsModule'
import { Cancel, RefreshCircular } from 'iconoir-react'

/**
 * @param {object} props - Selection, actions and drawer handlers
 * @param {boolean} props.isOpen - Whether the drawer is open
 * @param {object[]} props.selectedData - Selected deployments
 * @param {object} props.availableActions - Enabled actions
 * @param {Function} props.handleClose - Close handler
 * @param {Function} props.handleSelect - Select handler
 * @param {Function} props.handleDeselect - Deselect handler
 * @returns {*} Deployment aggregated view
 */
export const AggregatedView = ({
  isOpen = false,
  selectedData = [],
  availableActions = {},
  handleClose,
  handleSelect,
  handleDeselect,
}) => {
  const { open: confirmAction, isLoading } =
    OneLlmDeployment.Forms.useDeploymentConfirmation()
  const [changePermissions, { isLoading: isChangingPermissions }] =
    OneLlmAPI.useChangeOneLlmDeploymentPermissionsMutation()
  const [changeOwner, { isLoading: isChangingOwner }] =
    OneLlmAPI.useChangeOneLlmDeploymentOwnerMutation()
  const [changeGroup, { isLoading: isChangingGroup }] =
    OneLlmAPI.useChangeOneLlmDeploymentGroupMutation()
  const isDisabled =
    isLoading ||
    isChangingPermissions ||
    isChangingOwner ||
    isChangingGroup ||
    selectedData.some(({ id }) => id == null)

  const summary = useMemo(() => {
    const metrics = aggregateMetrics(selectedData, ['roles.main.replicas'])

    return {
      state: getCommonValue(selectedData, getOneLlmDeploymentStateLabel),
      clusters:
        [
          ...new Set(
            selectedData.map(
              ({ cluster_name: name, cluster_id: id }) =>
                name ?? (id == null ? '-' : `#${id}`)
            )
          ),
        ].join(', ') || '-',
      replicas: metrics['roles.main.replicas'],
    }
  }, [selectedData])

  const handleChangePermission = (permission) =>
    Promise.all(
      selectedData.map(({ id, permissions }) => {
        const octet = getPermissionOctet(permissions, permission)

        return octet
          ? changePermissions({ id, octet }).unwrap()
          : Promise.resolve()
      })
    )

  const handleChangeOwnership = ({ user, group }) =>
    Promise.all(
      selectedData.map(({ id }) => {
        if (user != null && String(user) !== '-1') {
          return changeOwner({
            id,
            owner_id: Number(user),
            ...(group != null &&
              String(group) !== '-1' && { group_id: Number(group) }),
          }).unwrap()
        }

        if (group != null && String(group) !== '-1') {
          return changeGroup({ id, group_id: Number(group) }).unwrap()
        }

        return Promise.resolve()
      })
    )

  return (
    <DetailsDrawer
      isOpen={isOpen}
      slots={[
        [
          InfoSlot,
          {
            title: `${selectedData.length} ${T.Deployments} ${T.Selected}`,
            Toolbar: () => (
              <Box
                sx={(theme) => ({
                  display: 'flex',
                  flexDirection: 'row',
                  gap: `${theme.scale[500]}px`,
                })}
              >
                <LabelButton
                  selectedRows={selectedData}
                  resourceType={RESOURCE_NAMES.ONELLM_DEPLOYMENT}
                  isDisabled={isDisabled}
                />
                {availableActions.recover === true && (
                  <Button
                    type={STYLE_BUTTONS.TYPE.OUTLINE}
                    size="small"
                    isDisabled={isDisabled}
                    startIcon={<RefreshCircular width="16px" height="16px" />}
                    onClick={() =>
                      confirmAction(selectedData, 'recover', handleClose)
                    }
                  >
                    {T.Recover}
                  </Button>
                )}
                <Button
                  type={STYLE_BUTTONS.TYPE.TRANSPARENT}
                  size="small"
                  title={T.Close}
                  iconOnly={<Cancel width="16px" height="16px" />}
                  onClick={handleClose}
                />
              </Box>
            ),
          },
        ],
        [
          SummarySlot,
          {
            labels: [
              [summary.state, T.State],
              [summary.clusters, T.KubernetesClusters],
              [String(summary.replicas), T.TotalReplicas],
            ],
          },
        ],
        [
          TabSlot,
          {
            tabs: OneLlmDeployment.Tabs.Aggregated,
            resourceId: OneLlmDeployment.RID,
            tabProps: {
              selected: selectedData,
              handleSelect,
              handleDeselect,
              handleChangePermission,
              handleChangeOwnership,
              isActionsDisabled: isDisabled,
            },
          },
        ],
      ]}
    />
  )
}

AggregatedView.propTypes = {
  isOpen: PropTypes.bool,
  selectedData: PropTypes.array,
  availableActions: PropTypes.object,
  handleClose: PropTypes.func,
  handleSelect: PropTypes.func,
  handleDeselect: PropTypes.func,
}
