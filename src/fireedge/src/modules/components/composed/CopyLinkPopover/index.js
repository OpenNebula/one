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

import { Component, useRef } from 'react'
import PropTypes from 'prop-types'
import { Box, Popover } from '@mui/material'
import { STYLE_BUTTONS, T } from '@ConstantsModule'
import { useTranslation } from '@ProvidersModule'
import { Button } from '@modules/components/primitives/Buttons/Default'
import { InputField } from '@modules/components/primitives/Fields/Default'
import { getStyles } from '@modules/components/composed/CopyLinkPopover/styles'

/**
 * Displays a resource URL for manual copying after automatic copying fails.
 *
 * @param {object} props - Popover props
 * @param {HTMLElement} props.anchorEl - Copy button element
 * @param {string} props.url - URL captured for the failed copy attempt
 * @param {Function} props.onClose - Dismiss the manual copy state
 * @returns {Component} Manual copy popover
 */
export const CopyLinkPopover = ({ anchorEl, url = '', onClose }) => {
  const { translate } = useTranslation()
  const inputRef = useRef()

  return (
    <Popover
      open={Boolean(url && anchorEl?.isConnected)}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      TransitionProps={{ onEntered: () => inputRef.current?.select() }}
      PaperProps={{
        role: 'dialog',
        'data-cy': 'resource-link-copy-popover',
        sx: getStyles,
      }}
    >
      <Box component="p" className="copy-link-description">
        {translate(T.CopyLinkManually)}
      </Box>

      <InputField
        label={T.ResourceLink}
        value={url}
        inputRef={inputRef}
        autoFocus
        onFocus={(event) => event.target.select()}
        onClick={(event) => event.target.select()}
        inputProps={{
          readOnly: true,
          'data-cy': 'resource-link-copy-input',
        }}
      />

      <Box className="copy-link-actions">
        <Button
          type={STYLE_BUTTONS.TYPE.OUTLINE}
          htmlType="button"
          onClick={onClose}
          dataCy="resource-link-copy-dismiss"
        >
          {T.Dismiss}
        </Button>
      </Box>
    </Popover>
  )
}

CopyLinkPopover.propTypes = {
  anchorEl: PropTypes.object,
  url: PropTypes.string,
  onClose: PropTypes.func,
}
