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
import { object } from 'yup'
import { createForm, getValidationFromFields } from '@UtilsModule'
import {
  NAME,
  DESCRIPTION,
} from './CreateOneKsClusterForm/Steps/General/schema'

const fields = [
  { ...NAME, name: 'name', grid: { xs: 12, md: 12 } },
  { ...DESCRIPTION, name: 'description', grid: { xs: 12, md: 12 } },
]

export default createForm(object(getValidationFromFields(fields)), fields)
