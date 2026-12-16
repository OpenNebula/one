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
import { getLabelText } from '@modules/models/labels'
import { formatDisplaySize, timeFromMilliseconds } from '@UtilsModule'

/**
 * Returns searchable public model attributes from the Models API.
 *
 * @param {object} model - Registered model
 * @returns {string} Search value
 */
export const getOneLlmModelSearchValue = (model = {}) =>
  [
    model.id,
    model.name,
    model.description,
    model.publisher,
    model.source?.type,
    model.source?.reference,
    model.source?.revision,
    model.source?.size != null && formatDisplaySize(model.source.size, 'B'),
    model.registration_time != null &&
      timeFromMilliseconds(+model.registration_time).toRelative(),
    model.uname,
    model.gname,
    getLabelText(model.LABELS),
  ]
    .filter((value) => value !== undefined && value !== null && value !== false)
    .join(' ')
    .toLowerCase()
