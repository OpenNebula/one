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
import { Button, TablePanel } from '@ComponentsModule'
import { STYLE_BUTTONS, T } from '@ConstantsModule'
import { ONELLM_DEPLOYMENTS_COLUMNS } from '@ModelsModule'
import { Cancel, ArrowRight } from 'iconoir-react'

/**
 * @param {object} props - Tab props
 * @param {object} props.data - Selection and handlers
 * @param {object[]} props.data.selected - Selected deployments
 * @param {Function} props.data.handleSelect - Select one deployment
 * @param {Function} props.data.handleDeselect - Deselect one deployment
 * @returns {*} Selected deployments
 */
export const Selection = ({
  data: { selected = [], handleSelect, handleDeselect } = {},
}) => (
  <TablePanel
    data={selected}
    isRowsSelectable={false}
    isEnableSearchBar
    isEnableSort
    columns={[
      {
        id: 'deselect',
        header: '',
        grow: false,
        cell: ({ row }) => (
          <Button
            type={STYLE_BUTTONS.TYPE.TRANSPARENT}
            size="small"
            iconOnly={<Cancel width="16px" height="16px" />}
            title={T.Remove}
            onClick={() => handleDeselect(String(row.original.id))}
          />
        ),
      },
      ...ONELLM_DEPLOYMENTS_COLUMNS.filter(({ id }) =>
        [
          'id',
          'name',
          'state',
          'model_id',
          'engine',
          'orchestrator',
          'replicas',
          'cluster_id',
        ].includes(id)
      ),
      {
        id: 'view',
        header: '',
        grow: false,
        cell: ({ row }) => (
          <Button
            type={STYLE_BUTTONS.TYPE.OUTLINE}
            size="small"
            endIcon={<ArrowRight width="16px" height="16px" />}
            onClick={() => handleSelect(String(row.original.id))}
          >
            {T.View}
          </Button>
        ),
      },
    ]}
  />
)

Selection.propTypes = { data: PropTypes.object }
Selection.id = 'info'
Selection.title = T.Selected
