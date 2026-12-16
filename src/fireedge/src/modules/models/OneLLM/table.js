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
import {
  createTable,
  timeFromMilliseconds,
  formatDisplaySize,
} from '@UtilsModule'
import { OneLlmAPI } from '@FeaturesModule'
import { T } from '@ConstantsModule'
import { Tag } from '@ComponentsModule'
import { createLabelColumn } from '@modules/models/labels'

/* eslint-disable jsdoc/require-jsdoc */
export const ONELLM_MODELS_COLUMNS = [
  { header: T.ID, id: 'id', accessorKey: 'id', grow: false },
  { header: T.Name, id: 'name', accessorKey: 'name', truncate: true },
  {
    header: T.Repository,
    id: 'repository',
    accessorKey: 'source.reference',
    truncate: true,
  },
  {
    header: T.Revision,
    id: 'revision',
    accessorKey: 'source.revision',
    truncate: true,
    cell: ({ getValue }) => {
      const revision = String(getValue() ?? '-')

      return revision.length > 10 ? `${revision.slice(0, 10)}…` : revision
    },
  },
  {
    header: T.Source,
    id: 'source',
    accessorKey: 'source.type',
    cell: ({ getValue }) =>
      getValue() ? <Tag title={getValue()} status="default" /> : '-',
  },
  {
    header: T.Publisher,
    id: 'publisher',
    accessorKey: 'publisher',
    cell: ({ getValue }) =>
      getValue() ? <Tag title={getValue()} status="default" /> : '-',
  },
  {
    header: T.Size,
    id: 'size',
    accessorKey: 'source.size',
    cell: ({ getValue }) =>
      getValue() == null ? '-' : formatDisplaySize(getValue(), 'B'),
  },
  { header: T.Owner, id: 'owner', accessorKey: 'uname', grow: false },
  { header: T.Group, id: 'group', accessorKey: 'gname', grow: false },
  {
    header: T.Registered,
    id: 'registered',
    accessorKey: 'registration_time',
    grow: false,
    cell: ({ getValue }) =>
      getValue() == null ? '-' : timeFromMilliseconds(+getValue()).toRelative(),
  },
  createLabelColumn({ grow: false }),
]

export const llmModelsTable = createTable(
  ONELLM_MODELS_COLUMNS,
  OneLlmAPI.useGetOneLlmModelsQuery,
  { dataCy: 'onellm-models' }
)
