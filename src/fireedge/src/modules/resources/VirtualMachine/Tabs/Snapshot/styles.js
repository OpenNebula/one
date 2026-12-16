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
 * @param {object} root0 - Params
 * @param {object} root0.theme - Current theme in use
 * @returns {object} - Info tab SX style
 */
export const getStyles = ({ theme }) => {
  const baseStyles = {
    display: 'flex',
    flex: '1 1 0',
    flexDirection: 'column',
    minHeight: 0,
    gap: '8px',
    overflowY: 'auto',
  }
  const tableContainer = {
    '& .snapshot-panel-container': {
      width: '100%',
    },

    '& .snapshot-panel': {
      display: 'flex',
      flexDirection: 'column',
      flex: '0 0 auto',

      '&.collapsible-panel .content': {
        padding: 0,
      },

      '& .table-container': {
        border: 'none',
        borderRadius: 0,
      },

      '& .table-toolbar': {
        margin: `${theme.scale[400]}px`,
      },

      '& .table-top-row th': {
        padding: `${theme.scale[400]}px ${theme.scale[500]}px`,
        color: 'text.body',
      },

      '& .snapshot-panel-description': {
        display: 'block',
        padding: `${theme.scale[400]}px ${theme.scale[500]}px`,
        borderBottom: `${theme.borderWidth.sm}px solid ${theme.palette.border.primary}`,
      },

      '& .disk-snapshot-controls': {
        display: 'grid',
        gridTemplateColumns: {
          xs: '1fr',
          md: 'minmax(220px, 320px) minmax(160px, 1fr) auto',
        },
        alignItems: 'end',
        gap: `${theme.scale[500]}px`,
        padding: `${theme.scale[500]}px`,
        borderBottom: `${theme.borderWidth.sm}px solid ${theme.palette.border.primary}`,
      },

      '& .disk-snapshot-selector, & .disk-snapshot-info': {
        display: 'flex',
        flexDirection: 'column',
        gap: `${theme.scale[200]}px`,
        minWidth: 0,
      },

      '& .disk-snapshot-info-title, & .disk-snapshot-name': {
        display: 'flex',
        alignItems: 'center',
        gap: `${theme.scale[300]}px`,
        minWidth: 0,
      },

      '& .disk-snapshot-name > .text-ellipsis': {
        minWidth: 0,
      },
    },
  }

  const createContainer = {
    '& .snapshot-create-container': {
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: `${theme.scale[400]}px`,
    },

    '& .snapshot-create-button': {
      display: 'inline-flex',
      flex: '0 0 auto',
    },
  }

  return {
    ...baseStyles,
    ...tableContainer,
    ...createContainer,
  }
}
