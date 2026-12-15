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

import { Button, CodeSnippet, Text } from '@ComponentsModule'
import { STYLE_BUTTONS, T, TEXT_VARIANTS, TEXT_WEIGHTS } from '@ConstantsModule'
import { CLIPBOARD_STATUS, useClipboard } from '@HooksModule'
import { formatHookConfiguration, getHookConfiguration } from '@ModelsModule'
import PropTypes from 'prop-types'
import { Box, Stack } from '@mui/material'
import { Copy } from 'iconoir-react'
import { FullWidthNotice } from '../../Forms/ScriptNotice'

/**
 * Displays the template tab for a hook.
 *
 * @param {object} props - Tab properties.
 * @param {object} props.data - Selected hook and drawer context.
 * @returns {object} Tab content.
 */
export const Template = ({ data }) => {
  const { copy, isCopied, state } = useClipboard()

  const supportedType = ['api', 'state'].includes(
    String(data.selected?.TYPE ?? '').toLowerCase()
  )
  const code = formatHookConfiguration(getHookConfiguration(data.selected))

  return (
    <Box>
      <Stack spacing={2}>
        {!supportedType && (
          <FullWidthNotice
            type="secondary"
            status="information"
            title={T.HookUnknownType}
            description={T.HookUnknownTypeTemplateHint}
            isDismissible={false}
          />
        )}
        {state === CLIPBOARD_STATUS.COPIED && isCopied(code) && (
          <FullWidthNotice
            type="secondary"
            status="success"
            title={T.HookTemplateCopied}
            description={T.HookTemplateCopiedDescription}
            isDismissible={false}
          />
        )}
        {state === CLIPBOARD_STATUS.ERROR && (
          <FullWidthNotice
            type="secondary"
            status="error"
            title={T.HookCopyTemplateError}
            isDismissible={false}
          />
        )}
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          flexWrap="wrap"
          gap={1}
        >
          <Text
            value={T.HookConfiguration}
            variant={TEXT_VARIANTS.H6}
            weight={TEXT_WEIGHTS.SEMIBOLD}
          />
          <Button
            type={STYLE_BUTTONS.TYPE.SECONDARY}
            htmlType="button"
            startIcon={<Copy width={16} height={16} />}
            onClick={() => copy(code)}
            isDisabled={!code}
            dataCy="hook-copy-template"
          >
            {T.HookCopyTemplate}
          </Button>
        </Stack>
        <Box
          border={1}
          borderColor="border.primary"
          p={1}
          sx={({ borderRadius }) => ({
            borderRadius: `${borderRadius['4xl']}px`,
          })}
        >
          <CodeSnippet code={code} showToolbar={false} dataCy="hook-template" />
        </Box>
        <Text
          value={T.HookReadOnlyTemplateDescription}
          variant={TEXT_VARIANTS.CAPTION}
        />
      </Stack>
    </Box>
  )
}
Template.propTypes = { data: PropTypes.object.isRequired }
Template.id = 'template'
Template.title = T.Template
