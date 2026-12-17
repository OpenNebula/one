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
import { Box, Typography, IconButton } from '@mui/material'
import { Cancel } from 'iconoir-react'
import { StatusIcon } from '@modules/components/primitives/StatusIcon'
import { getStyles } from '@modules/components/primitives/AlertNotification/Default/styles'
import { useTranslation } from '@ProvidersModule'

/**
 * AlertNotification component displays informational alerts with different
 * types (primary, secondary, inline) and statuses (information, success, warning, error)
 *
 * @param {object} root0 - Params
 * @param {string} root0.type - Alert type: 'primary' | 'secondary' | 'inline'
 * @param {string} root0.status - Alert status: 'information' | 'success' | 'warning' | 'error'
 * @param {string|Component} root0.title - Alert title content
 * @param {string|Component} root0.description - Alert description content
 * @param {Component} [root0.action] - Optional action below the description
 * @param {boolean} root0.isDismissible - Show close button (not shown for inline type)
 * @param {Function} root0.onDismiss - Callback when close button is clicked
 * @returns {Component} - AlertNotification component
 */
export const AlertNotification = forwardRef(
  (
    {
      type,
      status,
      title,
      description,
      action,
      isDismissible = true,
      onDismiss = () => {},
      ...opts
    },
    ref
  ) => {
    const { translate } = useTranslation()
    const showStatusIcon = type !== 'inline'
    const showCloseButton = isDismissible && type !== 'inline'
    const renderContent = (content) =>
      typeof content === 'string' ? translate(content) : content

    return (
      <Box
        ref={ref}
        data-cy={opts?.['data-cy'] ?? `snackbar-${status}`}
        sx={(theme) => getStyles({ theme, type, status })}
        role="alert"
        {...opts}
      >
        <Box className="alert-content">
          {showStatusIcon && (
            <StatusIcon className="status-icon" status={status} />
          )}
          <Box className="text-content">
            {title && (
              <Typography className="alert-title">
                {renderContent(title)}
              </Typography>
            )}
            {description && (
              <Typography className="alert-description">
                {renderContent(description)}
              </Typography>
            )}
            {action && <Box sx={{ pt: 1 }}>{action}</Box>}
          </Box>
        </Box>

        {showCloseButton && (
          <IconButton
            className="close-button"
            onClick={onDismiss}
            disableRipple
            aria-label="Dismiss alert"
          >
            <Cancel width={'24px'} height={'24px'} />
          </IconButton>
        )}
      </Box>
    )
  }
)

AlertNotification.propTypes = {
  type: PropTypes.oneOf(['primary', 'secondary', 'inline']),
  status: PropTypes.oneOf(['information', 'success', 'warning', 'error']),
  title: PropTypes.node,
  description: PropTypes.node,
  action: PropTypes.node,
  isDismissible: PropTypes.bool,
  onDismiss: PropTypes.func,
}

AlertNotification.displayName = 'AlertNotification'
