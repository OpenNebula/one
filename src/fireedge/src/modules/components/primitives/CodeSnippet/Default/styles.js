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

const compactStatusStyles = {
  default: {
    color: 'text.headings',
    borderColor: 'border.primary',
    surface: 'surface.mute',
  },
  error: {
    color: 'text.error',
    borderColor: 'border.error',
    surface: 'surface.error',
  },
}

const getCompactStyles = ({ theme, status, isDisabled, hasCode }) => {
  const { color, borderColor, surface } =
    compactStatusStyles[status] ?? compactStatusStyles.default

  return {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    alignSelf: 'stretch',

    '& .code-container': {
      display: 'flex',
      alignItems: 'flex-start',
      gap: `${theme.scale[100]}px`,
      padding: `${theme.scale[150]}px ${theme.scale[150]}px ${theme.scale[150]}px ${theme.scale[500]}px`,
      border: theme.borderWidth.sm,
      borderColor,
      borderRadius: `${theme.borderRadius['2xl']}px`,
      bgcolor: isDisabled ? 'surface.disabled' : surface,

      '> code': {
        flex: 1,
        minWidth: 0,
        paddingBlock: `${theme.scale[150]}px`,
        color: hasCode ? color : 'text.body',
        fontFamily: 'monospace',
        fontSize: {
          xs: theme.fontSize.body.caption.mobile,
          sm: theme.fontSize.body.caption.tablet,
          md: theme.fontSize.body.caption.desktop,
        },
        lineHeight: {
          xs: theme.lineHeight.body.sm.mobile,
          sm: theme.lineHeight.body.sm.tablet,
          md: theme.lineHeight.body.sm.desktop,
        },
        whiteSpace: 'break-spaces',
        overflowWrap: 'anywhere',
      },

      '& .code-snippet-copy-button': {
        display: 'flex',
        flexShrink: 0,
      },
    },
  }
}

/**
 * @param {object} root0 - Params
 * @param {object} root0.theme - Current theme in use
 * @param {boolean} root0.isDisabled - Is disabled
 * @param {boolean} root0.isCompact - Whether to use the compact layout
 * @param {string} root0.status - Visual status of the compact snippet
 * @param {boolean} root0.hasCode - Whether code is present
 * @returns {object} - CodeSnippet SX style
 */
export const getStyles = ({
  theme,
  isDisabled,
  isCompact,
  status,
  hasCode,
}) => {
  if (isCompact) return getCompactStyles({ theme, status, isDisabled, hasCode })

  const baseStyle = {
    overflow: 'auto',
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: `${theme.scale[100]}px`,
    alignSelf: 'stretch',
    minWidth: 0,
    minHeight: 0,

    borderRadius: `${theme.scale[400]}px`,
    border: `${theme.borderWidth.sm}px solid ${theme.palette.border.primary}`,
    bgcolor: isDisabled ? 'surface.disabled' : 'surface.mute',

    '& > :not(.topbar)': {
      padding: `${theme.scale[400]}px ${theme.scale[500]}px`,
    },
  }

  const topbar = {
    '& .topbar': {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      alignSelf: 'stretch',
      gap: `${theme.scale[200]}px`,
      padding: `${theme.scale[300]}px ${theme.scale[400]}px`,
      borderBottom: `${theme.borderWidth.sm}px solid ${theme.palette.border.primary}`,

      '& .title-container': {
        display: 'flex',
        alignItems: 'center',
        flex: '1 1 0',
        minWidth: 0,
      },

      '& .code-snippet-copy-button': {
        display: 'flex',
        flex: '0 0 auto',
        marginLeft: 'auto',
      },
    },
  }

  const codeContainer = {
    '& .code-container': {
      overflow: 'auto',
      display: 'flex',
      flex: '1 1 auto',
      minHeight: 0,
      gap: `${theme.scale[500]}px`,
      alignSelf: 'stretch',
      alignItems: 'flex-start',
      whiteSpace: 'break-spaces',
      wordBreak: 'break-all',
      '> code': {
        color: 'text.body',
      },
    },
  }

  return {
    ...baseStyle,
    ...topbar,
    ...codeContainer,
  }
}
