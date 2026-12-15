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
 * Styles the execution fields through FormWithSchema's field grid.
 *
 * @param {object} theme - Active Sunstone theme.
 * @returns {object} Styles scoped to the execution fields.
 */
export const getExecutionFieldStyles = (theme) => ({
  '& legend': { color: 'text.headings', padding: 0, mb: 1 },
  '& .hook-radio-with-help': {
    display: 'grid',
    gridTemplateColumns: 'max-content minmax(0, 1fr)',
    alignItems: 'center',
    rowGap: 1,
    columnGap: `${theme.scale[100]}px`,
    '& > legend': {
      float: 'inline-start',
      gridArea: '1 / 1',
      mb: 0,
    },
    '& > .hook-radio-help': {
      gridArea: '1 / 2',
      justifySelf: 'start',
      height: 20,
      display: 'inline-flex',
      alignItems: 'center',
      color: 'text.action',
      cursor: 'help',
    },
    '& > [role="radiogroup"]': { gridArea: '2 / 1 / 3 / -1' },
    '& > .MuiFormHelperText-root': { gridColumn: '1 / -1' },
  },
  '& .MuiFormControlLabel-label, & .textfield-input': {
    fontSize: theme.fontSize.body.sm.desktop,
    lineHeight: theme.lineHeight.body.sm.desktop,
  },
  '& .MuiFormControlLabel-label': { fontWeight: 500 },
  '& .textfield-container': { flex: '0 0 auto', height: 40 },
  '& .textfield-input-wrapper': { boxSizing: 'border-box' },
  '& .textfield-input': {
    boxSizing: 'border-box',
    height: '100%',
    fontWeight: 400,
  },
  '& .radiogroup-container .radiocircle': {
    width: 24,
    height: 24,
    borderWidth: 2,
  },
  '& .radiogroup-container .radiocircle.selected': {
    bgcolor: 'surface.action',
    '&::after': { width: 8, height: 8, bgcolor: 'icon.onAction' },
  },
})
