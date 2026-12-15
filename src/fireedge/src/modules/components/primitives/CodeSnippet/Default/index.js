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

import { Component, forwardRef } from 'react'
import PropTypes from 'prop-types'
import { Box } from '@mui/material'
import { getStyles } from '@modules/components/primitives/CodeSnippet/Default/styles'
import { Button } from '@modules/components/primitives/Buttons/Default'
import { Text } from '@modules/components/primitives/Text'
import { Copy } from 'iconoir-react'
import { useClipboard } from '@HooksModule'
import { Tooltip } from '@modules/components/primitives/Tooltip/Default'
import { T, STYLE_BUTTONS, TEXT_WEIGHTS, TEXT_VARIANTS } from '@ConstantsModule'

/**
 * @param {object} props - CodeSnippet properties.
 * @param {string} [props.title] - Heading in the default toolbar.
 * @param {boolean} [props.showToolbar] - Show the toolbar in the default layout.
 * @param {string} [props.code] - Code displayed and copied.
 * @param {string} [props.placeholder] - Text shown when code is empty.
 * @param {string} [props.variant] - Compact snippets show the copy button beside the code.
 * @param {string} [props.status] - Visual status of the compact snippet.
 * @param {string} [props.copyLabel] - Accessible label for the copy button.
 * @returns {Component} - Code snippet with a copy action.
 */
export const CodeSnippet = forwardRef(
  (
    {
      title,
      showToolbar = true,
      code = '',
      placeholder,
      variant = 'default',
      status = 'default',
      copyLabel,
      isDisabled = false,
      dataCy,
    },
    ref
  ) => {
    const { copy, isCopied } = useClipboard()
    const isCompact = variant === 'compact'
    const copyButton = (
      <Tooltip title={isCopied(code) ? T.Copied : T.Copy}>
        <Box className="code-snippet-copy-button">
          <Button
            isDisabled={isDisabled}
            aria-label={copyLabel}
            iconOnly={<Copy width="12px" height="12px" />}
            onClick={() => copy(code)}
            type={STYLE_BUTTONS.TYPE.TRANSPARENT}
          />
        </Box>
      </Tooltip>
    )

    return (
      <Box
        ref={ref}
        data-cy={dataCy}
        sx={(theme) =>
          getStyles({
            theme,
            isCompact,
            status,
            isDisabled,
            hasCode: Boolean(code),
          })
        }
      >
        {!isCompact && showToolbar && (
          <Box className="topbar">
            {title && (
              <Box className="title-container">
                <Text
                  className="code-snippet-title"
                  value={title}
                  variant={TEXT_VARIANTS.H6}
                  weight={TEXT_WEIGHTS.REGULAR}
                />
              </Box>
            )}
            {copyButton}
          </Box>
        )}

        <Box className="code-container">
          <Box component="code">{code || placeholder}</Box>
          {isCompact && code && copyButton}
        </Box>
      </Box>
    )
  }
)

CodeSnippet.propTypes = {
  code: PropTypes.string,
  dataCy: PropTypes.string,
  title: PropTypes.string,
  showToolbar: PropTypes.bool,
  placeholder: PropTypes.string,
  variant: PropTypes.oneOf(['default', 'compact']),
  status: PropTypes.oneOf(['default', 'error']),
  copyLabel: PropTypes.string,
  isDisabled: PropTypes.bool,
}

CodeSnippet.displayName = 'CodeSnippet'
