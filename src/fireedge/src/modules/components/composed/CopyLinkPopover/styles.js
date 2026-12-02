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

/**
 * @param {object} theme - Current theme
 * @returns {object} Manual copy popover styles
 */
export const getStyles = (theme) => ({
  display: 'flex',
  flexDirection: 'column',
  gap: `${theme.scale[500]}px`,
  width: 320,
  maxWidth: 'calc(100vw - 32px)',
  padding: `${theme.scale[500]}px`,
  marginTop: `${theme.scale[200]}px`,
  overflow: 'visible',
  boxSizing: 'border-box',
  backgroundColor: 'surface.primary',
  color: 'text.body',
  border: `${theme.borderWidth.sm}px solid ${theme.palette.border.primary}`,
  borderRadius: `${theme.borderRadius.xlg}px`,
  boxShadow: theme.boxShadow.lg,

  '&::before': {
    content: '""',
    position: 'absolute',
    top: '-0.5px',
    right: `${theme.scale[500]}px`,
    width: `${theme.scale[300]}px`,
    height: `${theme.scale[300]}px`,
    backgroundColor: 'surface.primary',
    borderTop: `${theme.borderWidth.sm}px solid ${theme.palette.border.primary}`,
    borderLeft: `${theme.borderWidth.sm}px solid ${theme.palette.border.primary}`,
    transform: 'translateY(-50%) rotate(45deg)',
  },

  '& .copy-link-description': {
    margin: 0,
    color: theme.palette.text.headings,
    fontSize: {
      xs: theme.fontSize.body.sm.mobile,
      sm: theme.fontSize.body.sm.tablet,
      md: theme.fontSize.body.sm.desktop,
    },
    lineHeight: {
      xs: theme.lineHeight.body.sm.mobile,
      sm: theme.lineHeight.body.sm.tablet,
      md: theme.lineHeight.body.sm.desktop,
    },
  },

  '& .copy-link-actions': {
    display: 'flex',
    justifyContent: 'flex-end',
  },
})
