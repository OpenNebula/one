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
import { T } from '@ConstantsModule'
import {
  FIELDS as ONEKS_RECOVER_FIELDS,
  SCHEMA,
} from '@modules/resources/OneKs/Forms/RecoverKsForm/schema'

/**
 * @param {object} props - Form options
 * @returns {object[]} Model Deployment recovery fields
 */
export const FIELDS = (props) =>
  ONEKS_RECOVER_FIELDS(props).map((field) => ({
    ...field,
    dependOf: 'action',
    /**
     * @param {string} action - Selected recovery action
     * @returns {string} Recovery action description
     */
    tooltip: (action) =>
      ({
        retry: T.DeploymentRecoverRetryTooltip,
        success: T.DeploymentRecoverSuccessTooltip,
        failure: T.DeploymentRecoverFailureTooltip,
        'delete-db': T.DeploymentRecoverDeleteDbTooltip,
      }[action]),
  }))

export { SCHEMA }
