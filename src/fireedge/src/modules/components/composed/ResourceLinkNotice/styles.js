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

const getIconStyles = ({ theme, status }) => {
  if (status === 'error') {
    return {
      backgroundColor: theme.palette.surface.error,
      color: theme.palette.icon.error,
    }
  }

  return {
    backgroundColor: theme.palette.surface.mute,
    color: theme.palette.icon.primary,
  }
}

/**
 * @param {object} props - Style options
 * @param {object} props.theme - Current theme
 * @param {'information'|'error'} props.status - Notice status
 * @returns {object} Notice styles
 */
export const getStyles = ({ theme, status }) => {
  const icon = {
    display: 'grid',
    placeItems: 'center',
    width: `${theme.scale[1100]}px`,
    height: `${theme.scale[1100]}px`,
    borderRadius: '50%',
    marginBottom: `${theme.scale[500]}px`,

    ...getIconStyles({ theme, status }),

    '& svg': {
      width: '28px',
      height: '28px',
    },
  }

  const title = {
    color: theme.palette.text.headings,
    marginBottom: `${theme.scale[200]}px`,
  }

  const reference = {
    marginTop: `-${theme.scale[200]}px`,
    marginBottom: `${theme.scale[550]}px`,
    padding: `${theme.scale[50]}px ${theme.scale[200]}px`,
    fontFamily: 'monospace',
    color: theme.palette.text.headings,
    fontSize: {
      xs: theme.fontSize.body.caption.mobile,
      sm: theme.fontSize.body.caption.tablet,
      md: theme.fontSize.body.caption.desktop,
    },
    lineHeight: '14px',
    backgroundColor: theme.palette.surface.mute,
    border: `${theme.borderWidth.sm}px solid ${theme.palette.border.primary}`,
    borderRadius: `${theme.borderRadius.xlg}px`,
    maxWidth: '100%',
    overflowWrap: 'anywhere',
  }

  const description = {
    marginBottom: `${theme.scale[550]}px`,
    maxWidth: '440px',

    '& .ref, & .reference': {
      ...reference,
      marginTop: 0,
      marginBottom: 0,
    },
  }

  const actions = {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: `${theme.scale[200]}px`,
  }

  return {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    width: '100%',
    padding: `${theme.scale[900]}px ${theme.scale[600]}px`,
    backgroundColor: theme.palette.surface.primary,
    border: `${theme.borderWidth.sm}px solid ${theme.palette.border.primary}`,
    borderRadius: `${theme.borderRadius['2xl']}px`,

    '& .icon': icon,
    '& .title': title,
    '& .description': description,
    '& .reference': reference,
    '& .actions': actions,
  }
}
