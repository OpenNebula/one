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

import { alpha } from '@mui/material/styles'

/**
 * Styles for a wave over a positioned container that clips overflow.
 *
 * @param {object} options - Shimmer style options
 * @param {string} options.highlight - Color of the moving highlight
 * @param {string} [options.backgroundColor] - Background while the wave runs
 * @param {number} [options.zIndex] - Stacking order of the wave
 * @returns {object} Shimmer styles
 */
const getShimmerStyles = ({ highlight, backgroundColor, zIndex }) => {
  if (!highlight) return {}

  return {
    '@media (prefers-reduced-motion: no-preference)': {
      backgroundColor,
      '&::after': {
        content: '""',
        position: 'absolute',
        inset: 0,
        transform: 'translateX(-100%)',
        zIndex,
        pointerEvents: 'none',
        backgroundImage: `linear-gradient(
          90deg,
          ${alpha(highlight, 0)} 0%,
          ${alpha(highlight, 0.15)} 15%,
          ${alpha(highlight, 0.5)} 45%,
          ${alpha(highlight, 0.5)} 55%,
          ${alpha(highlight, 0.15)} 85%,
          ${alpha(highlight, 0)} 100%
        )`,
        animation: 'shimmer-wave 2s infinite',
      },
    },
    '@keyframes shimmer-wave': {
      '0%': { transform: 'translateX(-100%)' },
      '100%': { transform: 'translateX(100%)' },
    },
  }
}

export const Effects = {
  getShimmerStyles,
}
