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
import { LogsViewer } from '@ComponentsModule'
import { OneLlmAPI } from '@FeaturesModule'
import { T } from '@ConstantsModule'

/**
 * @param {object} props - Tab properties
 * @param {object} props.data - Selected deployment
 * @returns {object} Deployment logs tab
 */
const Logs = ({ data }) => {
  const id = data?.selected?.id ?? data?.id
  const {
    data: logs,
    refetch,
    isFetching,
  } = OneLlmAPI.useGetOneLlmDeploymentLogsQuery({ id }, { skip: id == null })

  return <LogsViewer logs={logs} getLogs={refetch} isFetching={isFetching} />
}

Logs.propTypes = { data: PropTypes.object }
Logs.displayName = 'Logs'
Logs.id = 'logs'
Logs.title = T.Logs

export default Logs
