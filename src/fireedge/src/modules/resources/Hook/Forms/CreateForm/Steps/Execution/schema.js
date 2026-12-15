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

import { string } from 'yup'
import { getObjectSchemaFromFields } from '@UtilsModule'
import { T, INPUT_TYPES } from '@ConstantsModule'
import { supportsRemoteHookExecution } from '@ModelsModule'
import { RadioFieldset } from './RadioFieldset'

/**
 * @param {Function} translate - Active translator.
 * @returns {object} Main and advanced execution fields.
 */
export const FIELDS = (translate) => ({
  mainFields: [
    {
      name: 'COMMAND',
      label: T.HookCommandOrScriptPath,
      tooltip: T.HookCommandTooltip,
      type: INPUT_TYPES.TEXT,
      fieldProps: {
        isRequired: true,
        hint: translate(T.HookCommandHint),
      },
      validation: string()
        .trim()
        .default('')
        .required(translate(T.HookRequired)),
      grid: { md: 12 },
    },
    {
      name: 'ARGUMENTS',
      label: T.Arguments,
      tooltip: T.HookArgumentsTooltip,
      type: INPUT_TYPES.TEXT,
      dependOf: '$trigger.TYPE',
      fieldProps: (type) => ({
        isOptional: true,
        hint: translate(
          type === 'api' ? T.HookApiArgumentHint : T.HookStateArgumentHint
        ),
      }),
      validation: string().default(''),
      grid: { md: 12 },
    },
    {
      name: 'REMOTE',
      label: T.HookExecutionLocation,
      fieldProps: {
        component: RadioFieldset,
        className: 'hook-radio-with-help',
        helpText: T.HookExecutionLocationTooltip,
      },
      type: INPUT_TYPES.RADIO,
      variant: 'plain',
      dependOf: ['$trigger.TYPE', '$trigger.RESOURCE'],
      htmlType: ([type, resource] = []) =>
        !supportsRemoteHookExecution(type, resource) && INPUT_TYPES.HIDDEN,
      values: ([, resource] = []) => [
        { value: 'NO', text: translate(T.HookExecutionServer) },
        {
          value: 'YES',
          text: translate(
            resource === 'VM'
              ? T.HookHostRunningTheVirtualMachine
              : T.HookRemoteHost
          ),
        },
      ],
      validation: string()
        .default('NO')
        .oneOf(['NO', 'YES'], translate(T.InvalidAttribute)),
      grid: { md: 12 },
    },
  ],
  advancedFields: [
    {
      name: 'ARGUMENTS_STDIN',
      label: T.HookArgumentDelivery,
      fieldProps: {
        component: RadioFieldset,
        className: 'hook-radio-with-help',
        helpText: T.HookArgumentDeliveryTooltip,
      },
      type: INPUT_TYPES.RADIO,
      variant: 'plain',
      values: [
        { value: 'NO', text: translate(T.HookCommandLine) },
        { value: 'YES', text: translate(T.HookStandardInput) },
      ],
      validation: string()
        .default('NO')
        .oneOf(['NO', 'YES'], translate(T.InvalidAttribute)),
      grid: { md: 12 },
    },
    {
      name: 'TIMEOUT',
      label: T.Timeout,
      type: INPUT_TYPES.TEXT,
      fieldProps: { isOptional: true, hint: translate(T.HookTimeoutHint) },
      validation: string()
        .default('')
        .test(
          'positive-seconds',
          translate(T.HookInvalidTimeout),
          (value) =>
            !value || (/^[1-9]\d*$/.test(value) && Number(value) <= 2147483647)
        ),
      grid: { md: 12 },
    },
  ],
})

/**
 * @param {Function} translate - Active translator.
 * @returns {object} Validation schema for the execution step.
 */
export const SCHEMA = (translate) => {
  const { mainFields, advancedFields } = FIELDS(translate)

  return getObjectSchemaFromFields([...mainFields, ...advancedFields])
}
