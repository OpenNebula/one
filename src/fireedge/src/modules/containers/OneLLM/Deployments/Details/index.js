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
import { SingleView } from '@modules/containers/OneLLM/Deployments/Details/single'
import { AggregatedView } from '@modules/containers/OneLLM/Deployments/Details/aggregated'

/**
 * @param {object} props - Selected deployments and drawer handlers
 * @param {object[]} props.selectedData - Selected deployments
 * @returns {*} Single or aggregated deployment details
 */
export const DetailsDrawer = ({ selectedData = [], ...props }) => {
  // The standalone drawer may receive an OpenNebula-style ID-only reference.
  const deployments = selectedData.map((deployment) => ({
    ...deployment,
    id: deployment.id ?? deployment.ID,
  }))

  return (
    <>
      <SingleView
        {...props}
        isOpen={deployments.length === 1}
        selectedData={deployments[0]}
      />
      <AggregatedView
        {...props}
        isOpen={deployments.length > 1}
        selectedData={deployments}
      />
    </>
  )
}

DetailsDrawer.propTypes = { selectedData: PropTypes.array }
