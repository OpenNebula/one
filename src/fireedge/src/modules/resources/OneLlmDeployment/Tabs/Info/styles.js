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
 * @returns {object} Deployment information panel layout
 */
export const getStyles = () => {
  const baseStyles = {
    display: 'flex',
    flex: '0 0 auto',
    flexDirection: 'column',
    minWidth: 0,
    gap: '16px',
  }

  const mainContainer = {
    '& .mainContainer': {
      display: 'flex',
      flexDirection: 'column',
      width: '100%',
      flex: '0 0 auto',
      gap: '16px',
    },
  }

  const permsInfoContainer = {
    '& .permsInfoContainer': {
      display: 'flex',
      flexDirection: { xs: 'column', md: 'row' },
      alignItems: 'stretch',
      gap: '16px',
    },
  }

  const detailsContainer = {
    '& .detailsContainer': {
      display: 'flex',
      flexDirection: 'column',
      flex: '1 1 0',
      minWidth: 0,
      gap: '16px',
    },
  }

  const permissionsOwnershipContainer = {
    '& .permissionsOwnershipContainer': {
      display: 'flex',
      flex: '1 1 0',
      minWidth: 0,
      gap: '16px',
      flexDirection: 'column',
    },
  }

  return {
    ...baseStyles,
    ...mainContainer,
    ...permsInfoContainer,
    ...detailsContainer,
    ...permissionsOwnershipContainer,
    '& .deployment-endpoint': {
      minWidth: 0,
      maxWidth: '100%',
      '& .MuiButton-root': {
        minWidth: 0,
        maxWidth: '100%',
        userSelect: 'text',
        WebkitUserSelect: 'text',
      },
      '& .tag-title': {
        minWidth: 0,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        userSelect: 'text',
        WebkitUserSelect: 'text',
      },
    },
    '& .deploymentConfiguration': {
      display: 'flex',
      width: '100%',
      minWidth: 0,
    },
    '& .detailsContainer > :last-child, & .deploymentConfiguration > *': {
      flex: '1 0 auto',
      minHeight: 'auto',
      overflow: 'visible',
      width: '100%',
      boxSizing: 'border-box',
    },
  }
}
