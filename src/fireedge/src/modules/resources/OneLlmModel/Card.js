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
import { CompactDisc, GitBranch, Repository } from 'iconoir-react'
import {
  Card,
  IconSlot,
  LabelSlot,
  MetadataSlot,
  TimeSlot,
  TitleSlot,
  Tooltip,
} from '@ComponentsModule'
import { T } from '@ConstantsModule'
import { getLabelTags } from '@ModelsModule'
import { formatDisplaySize } from '@UtilsModule'

/**
 * @param {object} props - Card properties
 * @param {object} props.data - Registered model
 * @param {string} props.dataCy - Data-cy attribute
 * @param {boolean} props.isSelected - Whether the card is selected
 * @param {Function} props.onCheck - Checkbox selection handler
 * @param {Function} props.onClick - Card selection handler
 * @param {object} ref - Forwarded ref
 * @returns {object} Registered model card
 */
export const OneLlmModelCard = forwardRef(
  ({ data = {}, dataCy, isSelected, onCheck, onClick }, ref) => {
    const {
      id,
      name,
      source = {},
      publisher,
      uname,
      gname,
      LABELS,
      registration_time: registered,
    } = data
    const revision = String(source?.revision ?? '-')

    return (
      <Card
        ref={ref}
        dataCy={dataCy}
        isSelected={isSelected}
        onCheck={onCheck}
        onClick={(event) => {
          if (!event.target.closest('.card-checkbox')) onClick?.(event)
        }}
        sx={{
          '& .card-details, & .card-slots': { minWidth: 0 },
          '& .card-slot': { maxWidth: '100%' },
          '& .capacity-item': { maxWidth: '100%' },
          '& .capacity-value': {
            whiteSpace: 'normal',
            overflowWrap: 'anywhere',
          },
        }}
        slots={[
          [TitleSlot, { title: name ?? '-' }],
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
                {
                  Icon: Repository,
                  label: T.Repository,
                  value: source?.reference ?? '-',
                },
                {
                  Icon: GitBranch,
                  label: T.Revision,
                  value:
                    revision.length > 10 ? (
                      <Tooltip title={revision}>
                        <span>{`${revision.slice(0, 10)}…`}</span>
                      </Tooltip>
                    ) : (
                      revision
                    ),
                },
                {
                  Icon: CompactDisc,
                  label: T.Size,
                  value:
                    source?.size == null
                      ? '-'
                      : formatDisplaySize(source.size, 'B'),
                },
              ],
            },
          ],
          [
            LabelSlot,
            {
              labels: [
                source?.type && [source.type, 'default'],
                publisher && [publisher, 'default'],
              ].filter(Boolean),
              tags: getLabelTags(LABELS),
              max: 2,
            },
          ],
          registered != null
            ? [TimeSlot, { time: registered, label: T.Registered }]
            : [MetadataSlot, { labels: [[T.Registered, '-']] }],
        ]}
      />
    )
  }
)

OneLlmModelCard.propTypes = {
  data: PropTypes.object,
  dataCy: PropTypes.string,
  isSelected: PropTypes.bool,
  onCheck: PropTypes.func,
  onClick: PropTypes.func,
}

OneLlmModelCard.displayName = 'OneLlmModelCard'
