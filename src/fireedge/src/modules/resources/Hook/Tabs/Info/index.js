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

import { ReactElement } from 'react'
import PropTypes from 'prop-types'
import { Box, Grid, Stack } from '@mui/material'
import { ArrowRight, Cancel } from 'iconoir-react'
import {
  Button,
  DetailsCard,
  TablePanel as SelectionTable,
} from '@ComponentsModule'
import { STYLE_BUTTONS, T } from '@ConstantsModule'
import {
  HOOK_COLUMNS,
  getHookCategoryTag,
  getHookStateLabel,
  supportsRemoteHookExecution,
} from '@ModelsModule'
import { useTranslation } from '@ProvidersModule'

/**
 * Displays the hook configuration in the information tab.
 *
 * @param {object} props - Component props
 * @param {object} props.data - Data supplied by the details drawer
 * @returns {ReactElement} Hook information
 */
const HookSingleInfo = ({ data }) => {
  const { translate } = useTranslation()
  const hook = data?.selected ?? {}
  const template = hook.TEMPLATE ?? {}
  const type = String(hook.TYPE ?? '').toLowerCase()
  const resource = String(template.RESOURCE ?? '').toUpperCase()

  const triggerOptions =
    type === 'api'
      ? [
          [translate(T.HookApiMethod), template.CALL ?? '—'],
          [translate(T.AppliesTo), translate(T.HookEveryMatchingCall)],
        ]
      : type === 'state'
      ? [
          [
            translate(T.Resource),
            getHookCategoryTag(template.RESOURCE, 'resource', translate).label,
          ],
          [translate(T.State), getHookStateLabel(template.STATE, translate)],
          resource === 'VM' && [
            translate(T.HookLcmState),
            getHookStateLabel(template.LCM_STATE, translate),
          ],
        ]
      : []

  const supportsRemote = supportsRemoteHookExecution(type, resource)

  const isRemote =
    supportsRemote && String(template.REMOTE ?? '').toUpperCase() === 'YES'

  const usesStandardInput =
    String(template.ARGUMENTS_STDIN ?? '').toUpperCase() === 'YES'

  const timeout = Number(template.TIMEOUT)
  const timeoutLabel =
    Number.isFinite(timeout) && timeout > 0
      ? translate(T.HookTimeoutSeconds, [String(timeout)])
      : translate(T.HookNoTimeout)

  return (
    <Box>
      <Stack spacing={2}>
        <Grid
          container
          spacing={2}
          sx={{
            '&& .card-detail--value': {
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
            },
          }}
        >
          <Grid item xs={12} md={4} display="flex">
            <DetailsCard
              title={translate(T.Information)}
              options={[
                [translate(T.ID), hook.ID ?? '—'],
                [translate(T.Name), hook.NAME ?? '—'],
                [
                  translate(T.Type),
                  getHookCategoryTag(hook.TYPE, 'type', translate).label,
                ],
              ]}
            />
          </Grid>
          <Grid item xs={12} md={4} display="flex">
            <DetailsCard
              title={translate(T.HookTrigger)}
              options={triggerOptions}
            />
          </Grid>
          <Grid item xs={12} md={4} display="flex">
            <DetailsCard
              title={translate(T.HookExecutionSettings)}
              options={[
                [translate(T.Command), template.COMMAND ?? '—'],
                [translate(T.Arguments), template.ARGUMENTS || '—'],
                [
                  translate(T.Location),
                  translate(
                    isRemote ? T.HookRemoteHost : T.HookExecutionServer
                  ),
                ],
                [
                  translate(T.HookDelivery),
                  translate(
                    usesStandardInput ? T.HookStandardInput : T.HookCommandLine
                  ),
                ],
                [translate(T.Timeout), timeoutLabel],
              ]}
            />
          </Grid>
        </Grid>
      </Stack>
    </Box>
  )
}

HookSingleInfo.propTypes = { data: PropTypes.object }

/**
 * @param {object} props - Tab properties.
 * @param {object} props.data - Hook or selection supplied by the drawer.
 * @returns {ReactElement} Hook information or selected hooks.
 */
export const Info = ({ data }) => {
  if (!Array.isArray(data?.selected)) return <HookSingleInfo data={data} />

  const { selected, handleDeselect, handleSelect } = data
  const columns = [
    {
      id: 'deselect',
      header: '',
      grow: false,
      cell: ({ row }) => (
        <Button
          type={STYLE_BUTTONS.TYPE.TRANSPARENT}
          size="small"
          iconOnly={<Cancel width="16px" height="16px" />}
          onClick={() => handleDeselect(row.original.ID)}
        />
      ),
    },
    ...HOOK_COLUMNS,
    {
      id: 'view',
      header: '',
      grow: false,
      cell: ({ row }) => (
        <Button
          type={STYLE_BUTTONS.TYPE.OUTLINE}
          size="small"
          endIcon={<ArrowRight width="16px" height="16px" />}
          onClick={() => handleSelect(row.original.ID)}
        >
          {T.View}
        </Button>
      ),
    },
  ]

  return <SelectionTable columns={columns} data={selected} />
}

Info.propTypes = {
  data: PropTypes.object,
}

Info.id = 'info'
Info.title = T.Info
