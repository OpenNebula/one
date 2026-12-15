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
import { forwardRef } from 'react'
import { Box, Stack } from '@mui/material'
import { Clock, Flash, Terminal } from 'iconoir-react'
import { T, TEXT_VARIANTS, TEXT_WEIGHTS } from '@ConstantsModule'
import {
  formatHookLastExecution,
  getHookCategoryTags,
  getHookExecutionState,
  getHookTriggerLabel,
  getHookTypeLabel,
} from '@ModelsModule'
import {
  Card,
  TitleSlot,
  OwnershipSlot,
  MetadataSlot,
  LabelSlot,
  Tag,
  Text,
} from '@ComponentsModule'
import { useTranslation } from '@ProvidersModule'
import { getHookCardStyles, HookContextLayout } from './cardStyles'

const Caption = (props) => (
  <Text
    component="span"
    variant={TEXT_VARIANTS.CAPTION}
    weight={TEXT_WEIGHTS.MEDIUM}
    {...props}
  />
)

const HookContextSlot = ({ labels }) => (
  <HookContextLayout>
    <MetadataSlot labels={labels} />
  </HookContextLayout>
)
HookContextSlot.propTypes = { labels: PropTypes.array.isRequired }

const HookLastExecutionSlot = ({ result, timestamp }) => (
  <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap">
    <Stack
      direction="row"
      alignItems="center"
      gap={0.75}
      flexShrink={0}
      maxWidth="100%"
    >
      <Caption value={T.HookLastExecution} />
      {result}
    </Stack>
    {timestamp && (
      <Caption flexShrink={0} maxWidth="100%" value={<>{timestamp}</>} />
    )}
  </Stack>
)
HookLastExecutionSlot.propTypes = {
  result: PropTypes.node.isRequired,
  timestamp: PropTypes.string,
}

/** Hook identity, trigger and most recent execution in the resource list. */
export const HookCard = forwardRef(
  ({ hook, dataCy, isSelected, onClick, onCheck }, ref) => {
    const { translate, translateText } = useTranslation()
    const { ID, NAME, TYPE, TEMPLATE = {}, _lastExecution } = hook
    const result = getHookExecutionState(_lastExecution)
    const historyReady = !hook._historyError && !hook._historyLoading
    const owner = hook.UNAME ?? hook.UID
    const group = hook.GNAME ?? hook.GID

    return (
      <Card
        ref={ref}
        dataCy={dataCy}
        isSelected={isSelected}
        onClick={onClick}
        onCheck={onCheck}
        sx={getHookCardStyles}
        slots={[
          [TitleSlot, { title: NAME }],
          [
            OwnershipSlot,
            {
              labels: [
                [T.ID, String(ID)],
                ...(owner != null ? [[T.Owner, String(owner)]] : []),
                ...(group != null ? [[T.Group, String(group)]] : []),
              ],
            },
          ],
          [
            HookContextSlot,
            {
              labels: [
                [Flash, T.Type, getHookTypeLabel(TYPE, translate)],
                [Clock, T.HookTrigger, getHookTriggerLabel(hook, translate)],
                [Terminal, T.Command, TEMPLATE.COMMAND ?? '—'],
              ].map(([Icon, label, value]) => [
                <Box
                  key={label}
                  component="span"
                  display="inline-flex"
                  alignItems="center"
                  lineHeight="inherit"
                  gap={0.5}
                >
                  <Box
                    component={Icon}
                    width={12}
                    height={12}
                    color="icon.primary"
                    aria-hidden="true"
                    focusable="false"
                  />
                  {translateText(label)}
                </Box>,
                value,
              ]),
            },
          ],
          [
            LabelSlot,
            {
              labels: getHookCategoryTags(hook, translate).map(
                ({ label, status }) => ({
                  title: label,
                  status,
                })
              ),
            },
          ],
          [
            HookLastExecutionSlot,
            {
              result: historyReady ? (
                <Tag status={result.status} title={translate(result.text)} />
              ) : (
                <Caption
                  value={hook._historyError ? T.HookUnavailable : T.Loading}
                />
              ),
              timestamp: historyReady
                ? formatHookLastExecution(_lastExecution?.TIMESTAMP)
                : undefined,
            },
          ],
        ]}
      />
    )
  }
)

HookCard.propTypes = {
  hook: PropTypes.object.isRequired,
  dataCy: PropTypes.string,
  isSelected: PropTypes.bool,
  onClick: PropTypes.func,
  onCheck: PropTypes.func,
}
HookCard.displayName = 'HookCard'
