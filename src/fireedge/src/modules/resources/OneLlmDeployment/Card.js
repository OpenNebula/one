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

import { forwardRef } from 'react'
import PropTypes from 'prop-types'
import { Cpu, XrayView, BoxIso } from 'iconoir-react'
import {
  Card,
  IconSlot,
  LabelSlot,
  MetadataSlot,
  TimeSlot,
  TitleSlot,
} from '@ComponentsModule'
import { T } from '@ConstantsModule'
import { getLabelTags, getOneLlmDeploymentState } from '@ModelsModule'

/**
 * @param {object} props - Card properties
 * @param {object} props.data - Model deployment
 * @param {string} props.dataCy - Data-cy attribute
 * @param {boolean} props.isSelected - Whether the card is selected
 * @param {Function} props.onCheck - Checkbox selection handler
 * @param {Function} props.onClick - Card selection handler
 * @param {object} ref - Forwarded ref
 * @returns {object} Model deployment card
 */
export const OneLlmDeploymentCard = forwardRef(
  ({ data = {}, dataCy, isSelected, onCheck, onClick }, ref) => {
    const {
      id,
      name,
      model_name: modelName,
      cluster_name: clusterName,
      roles = {},
      engine,
      orchestrator,
      uname,
      gname,
      LABELS,
      registration_time: created,
    } = data
    const { color, name: stateName } = getOneLlmDeploymentState(data)

    return (
      <Card
        ref={ref}
        dataCy={dataCy}
        isSelected={isSelected}
        onCheck={onCheck}
        onClick={(event) => {
          if (!event.target.closest('.card-checkbox')) onClick?.(event)
        }}
        slots={[
          [
            TitleSlot,
            { title: name ?? '-', status: color, statusName: stateName },
          ],
          [
            MetadataSlot,
            {
              labels: [
                [T.ID, String(id ?? '-')],
                [T.Owner, uname ?? '-'],
                [T.Group, gname ?? '-'],
              ],
            },
          ],
          [
            IconSlot,
            {
              items: [
                { Icon: Cpu, label: T.Model, value: modelName ?? '-' },
                {
                  Icon: XrayView,
                  label: T.K8SCluster,
                  value: clusterName ?? '-',
                },
                {
                  Icon: BoxIso,
                  label: T.Replicas,
                  value: roles.main?.replicas ?? '-',
                },
              ],
            },
          ],
          [
            LabelSlot,
            {
              labels: [
                engine?.type && [engine.type, 'default'],
                orchestrator?.type && [orchestrator.type, 'default'],
              ].filter(Boolean),
              tags: getLabelTags(LABELS),
              max: 2,
            },
          ],
          created != null
            ? [TimeSlot, { time: created, label: T.Created }]
            : [MetadataSlot, { labels: [[T.Created, '-']] }],
        ]}
      />
    )
  }
)

OneLlmDeploymentCard.propTypes = {
  data: PropTypes.object,
  dataCy: PropTypes.string,
  isSelected: PropTypes.bool,
  onCheck: PropTypes.func,
  onClick: PropTypes.func,
}

OneLlmDeploymentCard.displayName = 'OneLlmDeploymentCard'
