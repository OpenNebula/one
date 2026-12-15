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
import { Box, Divider, Stack } from '@mui/material'
import { Cancel, Copy } from 'iconoir-react'
import {
  Button,
  CodeSnippet,
  ContentSlot,
  DetailsDrawer as Drawer,
  Tag,
  Text,
} from '@ComponentsModule'
import { T, STYLE_BUTTONS, TEXT_VARIANTS, TEXT_WEIGHTS } from '@ConstantsModule'
import { useClipboard } from '@HooksModule'
import {
  decodeHookArguments,
  decodeHookOutput,
  getHookExecutionState,
} from '@ModelsModule'
import { useResourceSingleViewContext, useTranslation } from '@ProvidersModule'
import { timeToString } from '@UtilsModule'

const Section = ({ title, children }) => (
  <Box
    component="section"
    border={1}
    borderColor="border.primary"
    sx={(theme) => ({
      minWidth: 0,
      borderRadius: theme.borderRadius['3xl'] + 'px',
    })}
  >
    <Text
      value={title}
      variant={TEXT_VARIANTS.H6}
      weight={TEXT_WEIGHTS.SEMIBOLD}
      px={3}
      py={2}
    />
    <Divider />
    <Stack spacing={2} pt={2} px={3} pb={3}>
      {children}
    </Stack>
  </Box>
)
Section.propTypes = { title: PropTypes.string, children: PropTypes.node }

/**
 * Displays the selected execution above its hook history in the drawer stack.
 *
 * @param {object} props - Drawer properties.
 * @param {object[]} props.selectedExecutions - Execution selected in the history.
 * @returns {object} Execution details drawer.
 */
export const DetailsDrawer = ({ selectedExecutions }) => {
  const { record, hook } = selectedExecutions[0]
  const { translate } = useTranslation()
  const { popResourceSingleView } = useResourceSingleViewContext()
  const { copy, isCopied } = useClipboard()
  const result = record.EXECUTION_RESULT ?? {}
  const state = getHookExecutionState(record)
  const stdout = decodeHookOutput(result.STDOUT, translate)
  const stderr = decodeHookOutput(result.STDERR, translate)
  const output = [stdout, stderr].filter(Boolean).join('\n')
  const args = decodeHookArguments(record.ARGUMENTS)
  const owner = hook.UNAME ?? hook.UID
  const metadata = [
    [T.Hook, hook.NAME],
    [T.ID, hook.ID],
    [T.Owner, owner],
  ].filter(([, value]) => value != null)
  const details = [
    [T.Timestamp, timeToString(record.TIMESTAMP)],
    [T.HookExitCode, result.CODE ?? '—'],
    [T.Command, result.COMMAND || '—'],
  ]

  return (
    <Drawer
      isOpen
      slots={[
        [
          ContentSlot,
          {
            children: (
              <Stack spacing={2} data-cy="hook-execution-detail">
                <Stack spacing={0.5}>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="flex-start"
                    gap={1}
                    flexWrap="wrap"
                  >
                    <Stack spacing={0.5} minWidth={0}>
                      <Stack direction="row" alignItems="center" spacing={1.5}>
                        <Text
                          value={
                            <>
                              {translate(T.Execution)}{' '}
                              <Box component="span" color="text.body">
                                #{record.EXECUTION_ID}
                              </Box>
                            </>
                          }
                          variant={TEXT_VARIANTS.H5}
                          weight={TEXT_WEIGHTS.BOLD}
                        />
                        <Tag
                          status={state.status}
                          title={translate(state.text)}
                        />
                      </Stack>
                      <Text
                        value={
                          <>
                            {metadata
                              .map(
                                ([key, value]) => `${translate(key)}: ${value}`
                              )
                              .join(' • ')}
                          </>
                        }
                        variant={TEXT_VARIANTS.CAPTION}
                        sx={{ overflowWrap: 'anywhere' }}
                      />
                    </Stack>
                    <Stack direction="row" spacing={1}>
                      <Button
                        type={STYLE_BUTTONS.TYPE.SECONDARY}
                        startIcon={<Copy width={14} height={14} />}
                        isDisabled={!output}
                        onClick={() => copy(output)}
                      >
                        {isCopied(output) ? T.Copied : T.HookCopyOutput}
                      </Button>
                      <Button
                        type={STYLE_BUTTONS.TYPE.SECONDARY}
                        iconOnly={<Cancel width={14} height={14} />}
                        aria-label={translate(T.Close)}
                        tooltip={T.Close}
                        onClick={popResourceSingleView}
                        dataCy="hook-execution-close"
                      />
                    </Stack>
                  </Stack>
                  <Box
                    display="grid"
                    gap={2}
                    gridTemplateColumns={{
                      xs: 'minmax(0, 1fr)',
                      md: 'minmax(0, 2fr) minmax(0, 3fr)',
                    }}
                  >
                    <Section title={T.HookExecutionDetails}>
                      <Box
                        component="dl"
                        m={0}
                        display="grid"
                        columnGap={2}
                        rowGap={1.5}
                        gridTemplateColumns="auto minmax(0, 1fr)"
                      >
                        {details.map(([key, value]) => (
                          <Box key={key} sx={{ display: 'contents' }}>
                            <Text
                              value={<>{translate(key)}:</>}
                              component="dt"
                              variant={TEXT_VARIANTS.BODY_SMALL}
                            />
                            <Text
                              value={<>{value}</>}
                              component="dd"
                              variant={TEXT_VARIANTS.BODY_SMALL}
                              m={0}
                              sx={{
                                color: 'text.headings',
                                overflowWrap: 'anywhere',
                              }}
                            />
                          </Box>
                        ))}
                      </Box>
                    </Section>
                    <Section title={T.HookExecutionOutput}>
                      <Stack gap={0.75} minWidth={0}>
                        <Text
                          value={T.HookStandardOutput}
                          variant={TEXT_VARIANTS.CAPTION}
                          weight={TEXT_WEIGHTS.REGULAR}
                        />
                        <CodeSnippet
                          variant="compact"
                          code={stdout}
                          placeholder={translate(T.HookNoStdout)}
                          copyLabel={`${translate(T.Copy)} ${translate(
                            T.HookStandardOutput
                          )}`}
                        />
                      </Stack>
                      <Stack gap={0.75} minWidth={0}>
                        <Text
                          value={T.HookStandardError}
                          variant={TEXT_VARIANTS.CAPTION}
                          weight={TEXT_WEIGHTS.REGULAR}
                        />
                        <CodeSnippet
                          variant="compact"
                          code={stderr}
                          placeholder={translate(T.HookNoStderr)}
                          status={
                            stderr && state.status === 'error'
                              ? 'error'
                              : 'default'
                          }
                          copyLabel={`${translate(T.Copy)} ${translate(
                            T.HookStandardError
                          )}`}
                        />
                      </Stack>
                    </Section>
                  </Box>
                </Stack>
                <Section title={T.HookDecodedArguments}>
                  <CodeSnippet
                    variant="compact"
                    code={args}
                    placeholder={translate(T.HookNoArguments)}
                    copyLabel={`${translate(T.Copy)} ${translate(T.Arguments)}`}
                  />
                </Section>
              </Stack>
            ),
          },
        ],
      ]}
    />
  )
}

DetailsDrawer.propTypes = { selectedExecutions: PropTypes.array.isRequired }
