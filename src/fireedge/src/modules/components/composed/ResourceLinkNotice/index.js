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

import { Box } from '@mui/material'
import PropTypes from 'prop-types'
import { STYLE_BUTTONS, TEXT_VARIANTS, TEXT_WEIGHTS } from '@ConstantsModule'
import { Button } from '@modules/components/primitives/Buttons'
import { Text } from '@modules/components/primitives/Text'
import { getStyles } from '@modules/components/composed/ResourceLinkNotice/styles'

/**
 * Displays a resource link state and the actions available to the user.
 *
 * @param {object} props - Notice content
 * @param {object} props.icon - Icon illustrating the state
 * @param {string} props.title - Notice title
 * @param {*} props.description - Notice description as text or JSX
 * @param {string} [props.reference] - Resource reference from the link
 * @param {'information'|'error'} [props.status] - Icon color scheme
 * @param {object[]} props.actions - Actions in primary-first order
 * @param {object} [props.sx] - Layout overrides
 * @returns {object} Resource link notice
 */
export const ResourceLinkNotice = ({
  icon,
  title,
  description,
  reference,
  status = 'information',
  actions,
  sx,
}) => (
  <Box
    component="section"
    className="resource-link-notice"
    sx={[(theme) => getStyles({ theme, status }), sx].filter(Boolean)}
  >
    <Box className="icon">{icon}</Box>

    <Text
      component="h2"
      className="title"
      variant={TEXT_VARIANTS.BODY_MEDIUM}
      weight={TEXT_WEIGHTS.SEMIBOLD}
      value={title}
    />

    <Text className="description" value={description} />

    {reference && (
      <Box component="code" className="reference">
        {reference}
      </Box>
    )}

    <Box className="actions">
      {actions.map(({ title: actionTitle, onClick }, index) => (
        <Button
          key={actionTitle}
          type={
            index === 0
              ? STYLE_BUTTONS.TYPE.PRIMARY
              : STYLE_BUTTONS.TYPE.OUTLINE
          }
          onClick={onClick}
        >
          {actionTitle}
        </Button>
      ))}
    </Box>
  </Box>
)

ResourceLinkNotice.propTypes = {
  icon: PropTypes.node.isRequired,
  title: PropTypes.string.isRequired,
  description: PropTypes.node.isRequired,
  reference: PropTypes.string,
  status: PropTypes.oneOf(['information', 'error']),
  actions: PropTypes.arrayOf(
    PropTypes.shape({
      title: PropTypes.string.isRequired,
      onClick: PropTypes.func.isRequired,
    })
  ).isRequired,
  sx: PropTypes.object,
}
