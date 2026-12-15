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

import PropTypes from 'prop-types'
import { getActionsAvailable } from '@UtilsModule'
import { useViews } from '@FeaturesModule'
import { RESOURCE_NAMES } from '@ConstantsModule'
import { AggregatedView } from '@modules/containers/Hooks/Details/aggregated'
import { SingleView } from '@modules/containers/Hooks/Details/single'

/**
 * Displays the drawer for one hook or for a selection of hooks.
 *
 * @param {object} props - Drawer properties.
 * @param {object[]} props.selectedHooks - Current selection.
 * @param {Function} props.handleClose - Return to the list.
 * @returns {object|null} Hook details drawer.
 */
export const DetailsDrawer = ({ selectedHooks = [], ...handlers }) => {
  const { getResourceView } = useViews()
  const actions = getActionsAvailable(
    getResourceView(RESOURCE_NAMES.HOOK)?.actions ?? {}
  )
  const isMultiple = selectedHooks.length > 1

  return (
    <>
      <SingleView
        {...handlers}
        key={selectedHooks[0]?.ID}
        isOpen={selectedHooks.length === 1}
        selectedHook={selectedHooks[0]}
        actions={actions}
      />
      <AggregatedView
        {...handlers}
        isOpen={isMultiple}
        selectedHooks={selectedHooks}
        actions={actions}
      />
    </>
  )
}

DetailsDrawer.displayName = 'DetailsDrawer'

DetailsDrawer.propTypes = {
  selectedHooks: PropTypes.array,
  handleClose: PropTypes.func.isRequired,
}
