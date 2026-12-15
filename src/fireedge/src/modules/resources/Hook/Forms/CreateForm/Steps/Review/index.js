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

import { useTranslation } from '@ProvidersModule'
import { T, TEXT_VARIANTS } from '@ConstantsModule'
import {
  buildHookTemplate,
  formatHookConfiguration,
  getHookFormValues,
  getHookTriggerLabel,
  getHookTypeLabel,
  hasHookId,
} from '@ModelsModule'
import { useState } from 'react'
import { object } from 'yup'
import PropTypes from 'prop-types'
import { useFormContext } from 'react-hook-form'
import { Box } from '@mui/material'
import { EditPencil } from 'iconoir-react'
import { Button, DetailsCard, Text } from '@ComponentsModule'
import { FullWidthNotice } from '../../../ScriptNotice'
import { StepLayout } from '../StepLayout'
import { TemplateDialog } from './TemplateDialog'
export const STEP_ID = 'review'

const EditableReviewCard = ({ title, options, editLabel, onEdit }) => (
  <Box component="section" display="grid" gridTemplateColumns="minmax(0, 1fr)">
    <Box gridArea="1 / 1">
      <DetailsCard title={title} options={options} />
    </Box>
    <Box
      gridArea="1 / 1"
      justifySelf="end"
      alignSelf="start"
      sx={({ scale, borderWidth }) => ({
        marginBlockStart: `${scale[550] + borderWidth.sm}px`,
        marginInlineEnd: `${scale[600] + borderWidth.sm}px`,
      })}
    >
      <Button
        type="transparent"
        size="small"
        htmlType="button"
        startIcon={<EditPencil width={16} height={16} />}
        onClick={onEdit}
      >
        {editLabel}
      </Button>
    </Box>
  </Box>
)
EditableReviewCard.propTypes = {
  title: PropTypes.string.isRequired,
  options: PropTypes.array.isRequired,
  editLabel: PropTypes.string.isRequired,
  onEdit: PropTypes.func.isRequired,
}

const Content = ({ onStepChange, onDraftChange }) => {
  const { translate } = useTranslation()

  const { watch, initialValues: original } = useFormContext()
  const values = { ...watch('trigger'), ...watch('execution') }
  const editing = hasHookId(original?.ID)
  const [showTemplate, setShowTemplate] = useState(false)
  const template = buildHookTemplate(values, original, !editing)
  const preview = { TYPE: values.TYPE, TEMPLATE: template }
  const locationLabel =
    template.REMOTE === 'YES'
      ? values.RESOURCE === 'VM'
        ? translate(T.HookHostRunningTheVirtualMachine)
        : translate(T.HookTriggeringHost)
      : translate(T.HookExecutionServer)
  const scope =
    values.TYPE === 'api'
      ? translate(T.HookEveryMatchingCall)
      : values.TYPE !== 'state' || !values.RESOURCE
      ? translate(T.MirrorNotSet)
      : {
          VM: translate(T.HookEveryMatchingVirtualMachine),
          HOST: translate(T.HookEveryMatchingHost),
          IMAGE: translate(T.HookEveryMatchingImage),
          NET: translate(T.HookEveryMatchingVirtualNetwork),
        }[values.RESOURCE]
  const previewText = formatHookConfiguration({
    NAME: values.NAME,
    TYPE: values.TYPE,
    ...template,
  })
  const changes = editing
    ? [
        ['NAME', translate(T.Name)],
        ['CALL', translate(T.HookApiMethod)],
        ['ON', translate(T.HookEvent)],
        ['STATE', translate(T.State)],
        ['LCM_STATE', translate(T.HookLcmState)],
        ['COMMAND', translate(T.Command)],
        ['ARGUMENTS', translate(T.Arguments)],
        ['REMOTE', translate(T.HookExecutionLocation)],
        ['ARGUMENTS_STDIN', translate(T.HookArgumentDelivery)],
        ['TIMEOUT', translate(T.Timeout)],
      ]
        .filter(
          ([key]) =>
            String(getHookFormValues(original)[key] ?? '') !==
            String(values[key] ?? '')
        )
        .map(([key, label]) => [
          label,
          `${getHookFormValues(original)[key] || '—'} → ${values[key] || '—'}`,
        ])
    : []

  return (
    <StepLayout onDraftChange={onDraftChange}>
      {(!editing || changes.length > 0) && (
        <FullWidthNotice
          type="secondary"
          status="warning"
          isDismissible={false}
          title={
            editing
              ? T.HookChangesApplyToFutureMatchingEvents
              : T.HookAutomaticExecutionWarning
          }
          description={translate(T.HookScopeDescription, [scope])}
        />
      )}
      {editing && changes.length > 0 && (
        <Box>
          <DetailsCard
            title={translate(T.HookChangedFields)}
            options={changes}
          />
        </Box>
      )}
      <EditableReviewCard
        title={translate(T.HookTrigger)}
        options={[
          [translate(T.Name), values.NAME],
          [translate(T.Type), getHookTypeLabel(values.TYPE, translate)],
          [
            values.TYPE === 'api'
              ? translate(T.HookApiMethod)
              : translate(T.HookEvent),
            values.TYPE === 'api'
              ? values.CALL
              : getHookTriggerLabel(preview, translate),
          ],
        ]}
        editLabel={T.HookEditTrigger}
        onEdit={() => onStepChange(0)}
      />
      <EditableReviewCard
        title={translate(T.Execution)}
        options={[
          [translate(T.Command), values.COMMAND],
          [translate(T.Arguments), values.ARGUMENTS || '—'],
          [translate(T.Location), locationLabel],
          [
            translate(T.HookDelivery),
            values.ARGUMENTS_STDIN === 'YES'
              ? translate(T.HookStandardInput)
              : translate(T.HookCommandLine),
          ],
          [
            translate(T.Timeout),
            values.TIMEOUT
              ? translate(T.HookTimeoutSeconds, [values.TIMEOUT])
              : translate(T.HookNoTimeout),
          ],
        ]}
        editLabel={T.HookEditExecution}
        onEdit={() => onStepChange(1)}
      />
      <Box>
        <Button
          type="secondary"
          htmlType="button"
          onClick={() => setShowTemplate(true)}
        >
          {T.HookViewTemplate}
        </Button>
      </Box>
      <TemplateDialog
        open={showTemplate}
        code={previewText}
        onClose={() => setShowTemplate(false)}
      />
      {editing && (
        <Text value={T.HookRenameDescription} variant={TEXT_VARIANTS.CAPTION} />
      )}
    </StepLayout>
  )
}
Content.propTypes = {
  onDraftChange: PropTypes.func.isRequired,
  onStepChange: PropTypes.func,
}
/**
 * Builds the review step.
 *
 * @param {object} props - Step configuration.
 * @param {Function} props.onDraftChange - Draft status listener.
 * @returns {object} Step definition.
 */
const Review = ({ onDraftChange }) => ({
  id: STEP_ID,
  label: T.MirrorReview,
  maxContentWidth: 675,
  content: (props) => <Content {...props} onDraftChange={onDraftChange} />,
  resolver: object().default({}),
})

export default Review
