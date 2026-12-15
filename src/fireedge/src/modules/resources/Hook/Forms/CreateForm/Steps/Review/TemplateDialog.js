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

import { Stack } from '@mui/material'
import { Copy } from 'iconoir-react'
import PropTypes from 'prop-types'
import { Button, CodeSnippet, Dialog, Text } from '@ComponentsModule'
import { T, TEXT_VARIANTS, TEXT_WEIGHTS } from '@ConstantsModule'
import { CLIPBOARD_STATUS, useClipboard } from '@HooksModule'

/**
 * Shows the read-only Hook configuration and copies the displayed template.
 *
 * @param {object} props - Dialog properties.
 * @param {boolean} props.open - Whether the preview is open.
 * @param {string} props.code - Formatted Hook template.
 * @param {Function} props.onClose - Closes the dialog.
 * @returns {object} Hook template preview.
 */
export const TemplateDialog = ({ open, code, onClose }) => {
  const { copy, isCopied, state } = useClipboard()

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dataCy="hook-template-preview-dialog"
      aria-describedby="hook-template-preview-description"
      title={
        <Text
          component="span"
          variant={TEXT_VARIANTS.H5}
          weight={TEXT_WEIGHTS.SEMIBOLD}
          value={T.HookTemplatePreview}
        />
      }
      PaperProps={{
        sx: {
          '&&': {
            width: 'min(640px, calc(100vw - 32px))',
            maxWidth: 'none',
            m: 2,
            p: 3,
            '& .MuiDialogContent-root': { p: 0 },
          },
        },
      }}
      actions={
        <Stack
          direction="row"
          justifyContent="flex-end"
          flexWrap="wrap"
          gap={1}
        >
          <Button
            type="secondary"
            size="medium"
            htmlType="button"
            onClick={onClose}
          >
            {T.Close}
          </Button>
          <Button
            type="primary"
            size="medium"
            htmlType="button"
            startIcon={<Copy width={24} height={24} />}
            onClick={() => copy(code)}
            aria-live="polite"
          >
            {isCopied(code) ? T.Copied : T.HookCopyTemplate}
          </Button>
        </Stack>
      }
    >
      <Stack spacing={2} pb={2}>
        <Text
          id="hook-template-preview-description"
          variant={TEXT_VARIANTS.BODY_SMALL}
          value={T.HookTemplatePreviewDescription}
        />
        <Text
          component="div"
          variant={TEXT_VARIANTS.BODY_SMALL}
          border={1}
          borderColor="border.primary"
          p={1}
          sx={({ borderRadius }) => ({
            borderRadius: `${borderRadius['4xl']}px`,
            '& > [data-cy="hook-template-preview-code"]': {
              height: 'min(480px, 55dvh)',
              '& > .topbar': { display: 'none' },
            },
          })}
          value={
            <CodeSnippet code={code} dataCy="hook-template-preview-code" />
          }
        />
        {state === CLIPBOARD_STATUS.ERROR && (
          <Text
            role="alert"
            variant={TEXT_VARIANTS.BODY_SMALL}
            value={T.HookCopyTemplateError}
          />
        )}
      </Stack>
    </Dialog>
  )
}

TemplateDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  code: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
}
