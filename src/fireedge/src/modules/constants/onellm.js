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
/** @enum {object} OneLLM deployment lifecycle states */
export const ONELLM_DEPLOYMENT_STATES = {
  UNKNOWN: { name: 'UNKNOWN', color: 'default' },
  PENDING: { name: 'PENDING', color: 'default' },
  DEPLOYING: { name: 'DEPLOYING', color: 'information' },
  RUNNING: { name: 'RUNNING', color: 'success' },
  DEPLOYING_FAILURE: { name: 'DEPLOYING_FAILURE', color: 'error' },
  DELETING: { name: 'DELETING', color: 'information' },
  DELETING_FAILURE: { name: 'DELETING_FAILURE', color: 'error' },
  DONE: { name: 'DONE', color: 'default' },
}
