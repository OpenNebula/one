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
/* eslint-disable jsdoc/require-jsdoc */
export const getStyles = (theme) => ({
  '&&': {
    display: 'flex',
    flexDirection: 'column',
    flex: '1 1 0',
    minHeight: 0,
    overflow: 'hidden',
    gap: `${theme.scale[600]}px`,
    padding: 0,
  },
  '& > :not(.deployment-manifest-textarea)': {
    flexShrink: 0,
  },
  '& .deployment-manifest-warning': {
    padding: `${theme.scale[400]}px ${theme.scale[500]}px`,
    '& .alert-content': {
      alignItems: 'center',
    },
  },
  '&& .deployment-manifest-textarea': {
    flex: '1 1 0',
    minHeight: 0,
    '& .textarea-container': {
      flex: '1 1 0',
      minHeight: 0,
      boxSizing: 'border-box',
      padding: `${theme.borderWidth.md + theme.borderWidth.sm}px`,
    },
    '& .textarea:not([aria-hidden="true"])': {
      boxSizing: 'border-box',
      height: '100% !important',
      minHeight: 0,
      overflowY: 'auto !important',
      resize: 'none',
      fontFamily: 'monospace',
      whiteSpace: 'pre',
      overflowX: 'auto !important',
      tabSize: 2,
      ...(theme.palette.mode === 'light' && { bgcolor: 'surface.mute' }),
    },
  },
})
