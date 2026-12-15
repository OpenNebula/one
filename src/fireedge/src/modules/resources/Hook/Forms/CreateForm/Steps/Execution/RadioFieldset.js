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

import { Tooltip } from '@ComponentsModule'
import { HelpCircle } from 'iconoir-react'
import PropTypes from 'prop-types'
import { forwardRef } from 'react'

export const RadioFieldset = forwardRef(
  ({ children, helpText, ...props }, ref) => (
    <fieldset ref={ref} {...props}>
      {children}
      <Tooltip title={helpText} placement="bottom">
        <span className="hook-radio-help" role="img" tabIndex={0}>
          <HelpCircle width={14} height={14} aria-hidden="true" />
        </span>
      </Tooltip>
    </fieldset>
  )
)

RadioFieldset.propTypes = {
  children: PropTypes.node,
  helpText: PropTypes.string.isRequired,
}

RadioFieldset.displayName = 'RadioFieldset'
