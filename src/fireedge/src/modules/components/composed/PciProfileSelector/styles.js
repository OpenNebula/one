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
 * @returns {object} - PCI profile selector styles
 */
export const getStyles = ({ theme }) => ({
  '& .pci-profile-fields': {
    px: `${theme.scale[200]}px`,
  },

  '& .pci-profile-alert': {
    boxSizing: 'border-box',
    marginBottom: `${theme.scale[500]}px`,
    width: '100%',
    minWidth: 0,

    '& .alert-content': {
      minWidth: 0,
    },
  },

  '& .pci-filter-fields': {
    px: 0,
    py: 2,
    mx: 1,
    my: 2,
  },

  '& .pci-filter-actions': {
    display: 'flex',
    justifyContent: 'flex-end',
  },
})
