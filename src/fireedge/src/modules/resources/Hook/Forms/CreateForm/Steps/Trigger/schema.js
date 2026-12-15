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
import { INPUT_TYPES, T } from '@ConstantsModule'
import {
  HOOK_TYPES,
  getHookStateLabel,
  hookVmEvents,
  isValidHookName,
  hookStateOptions,
  hookLcmOptions,
  supportedHookCalls,
} from '@ModelsModule'
import {
  arrayToOptions,
  getObjectSchemaFromFields,
  OPTION_SORTERS,
} from '@UtilsModule'

const API_METHODS = arrayToOptions(supportedHookCalls, {
  addEmpty: false,
  sorter: OPTION_SORTERS.unsort,
})

/**
 * @param {Function} translate - Active translator.
 * @param {boolean} editing - Whether the hook already exists.
 * @returns {object[]} Trigger fields and their validation rules.
 */
export const FIELDS = (translate, editing) => {
  const required = string().trim().ensure().required(translate(T.HookRequired))
  const resources = {
    VM: T.MirrorVM,
    HOST: T.Host,
    IMAGE: T.Image,
    NET: T.VirtualNetwork,
  }
  const events = {
    PROLOG: T.Prolog,
    RUNNING: T.Running,
    SHUTDOWN: T.SHUTDOWN,
    STOP: T.STOPPED,
    DONE: T.Done,
    UNKNOWN: T.Unknown,
    CUSTOM: T.Custom,
  }

  return [
    {
      name: 'NAME',
      label: T.Name,
      type: INPUT_TYPES.TEXT,
      fieldProps: { isRequired: true },
      validation: string()
        .trim()
        .default('')
        .required(translate(T.HookEnterAName))
        .test(
          'hook-name',
          translate(T.HookInvalidName),
          (name) => !name || isValidHookName(name)
        ),
      grid: { md: 12 },
    },
    {
      name: 'TYPE',
      label: T.HookType,
      tooltip: T.HookTypeTooltip,
      type: INPUT_TYPES.AUTOCOMPLETE,
      optionsOnly: true,
      values: [
        { text: T.HookTypeApi, value: 'api' },
        { text: T.HookTypeState, value: 'state' },
      ],
      fieldProps: {
        disabled: editing,
        isRequired: true,
        placeholder: translate(T.HookSelectAType),
      },
      validation: required.oneOf(HOOK_TYPES, translate(T.HookSelectAType)),
      grid: { md: 12 },
    },
    {
      name: 'CALL',
      label: T.HookApiMethod,
      type: INPUT_TYPES.AUTOCOMPLETE,
      dependOf: 'TYPE',
      htmlType: (type) => type !== 'api' && INPUT_TYPES.HIDDEN,
      fieldProps: { isRequired: true, rowsDisplayed: 8 },
      values: API_METHODS,
      optionsOnly: true,
      validation: string()
        .ensure()
        .when('TYPE', {
          is: 'api',
          then: required.oneOf(
            supportedHookCalls,
            translate(T.HookInvalidApiMethod)
          ),
        }),
      grid: { md: 12 },
    },
    {
      name: 'RESOURCE',
      label: T.HookResourceType,
      type: INPUT_TYPES.AUTOCOMPLETE,
      optionsOnly: true,
      dependOf: 'TYPE',
      htmlType: (type) => type !== 'state' && INPUT_TYPES.HIDDEN,
      values: arrayToOptions(Object.keys(resources), {
        addEmpty: false,
        getText: (resource) => resources[resource],
        sorter: OPTION_SORTERS.unsort,
      }),
      fieldProps: {
        disabled: editing,
        isRequired: true,
        placeholder: translate(T.HookSelectAResource),
      },
      validation: string()
        .ensure()
        .when('TYPE', {
          is: 'state',
          then: required.oneOf(
            Object.keys(hookStateOptions),
            translate(T.HookSelectAResource)
          ),
        }),
      grid: { md: 6 },
    },
    {
      name: 'ON',
      label: T.HookEvent,
      tooltip: T.HookVmEventTooltip,
      type: INPUT_TYPES.AUTOCOMPLETE,
      optionsOnly: true,
      dependOf: ['TYPE', 'RESOURCE'],
      htmlType: ([type, resource] = []) =>
        (type !== 'state' || resource !== 'VM') && INPUT_TYPES.HIDDEN,
      notNull: true,
      fieldProps: { isRequired: true },
      values: arrayToOptions([...Object.keys(hookVmEvents), 'CUSTOM'], {
        addEmpty: false,
        getText: (event) => events[event],
        sorter: OPTION_SORTERS.unsort,
      }),
      validation: string()
        .default('CUSTOM')
        .when(['TYPE', 'RESOURCE'], {
          is: (type, resource) => type === 'state' && resource === 'VM',
          then: required
            .default('CUSTOM')
            .oneOf(
              [...Object.keys(hookVmEvents), 'CUSTOM'],
              translate(T.HookSelectAnEvent)
            ),
        }),
      grid: { md: 6 },
    },
    {
      name: 'STATE',
      label: ([, resource] = []) => (resource === 'VM' ? T.State : T.HookEvent),
      tooltip: T.HookStateTooltip,
      type: INPUT_TYPES.AUTOCOMPLETE,
      optionsOnly: true,
      dependOf: ['TYPE', 'RESOURCE', 'ON'],
      htmlType: ([type, resource, on] = []) =>
        (type !== 'state' ||
          !resource ||
          (resource === 'VM' && on !== 'CUSTOM')) &&
        INPUT_TYPES.HIDDEN,
      fieldProps: ([, resource] = []) => ({
        isRequired: true,
        placeholder: translate(
          resource === 'VM' ? T.HookSelectAState : T.HookSelectAnEvent
        ),
      }),
      values: ([, resource] = []) =>
        arrayToOptions(hookStateOptions[resource] ?? [], {
          getText: (state) => getHookStateLabel(state),
          addEmpty: false,
          sorter: OPTION_SORTERS.unsort,
        }),
      grid: ([, resource] = []) => ({ md: resource === 'VM' ? 12 : 6 }),
      validation: string()
        .ensure()
        .when(['TYPE', 'RESOURCE', 'ON'], {
          is: (type, resource, on) =>
            type === 'state' && (resource !== 'VM' || on === 'CUSTOM'),
          then: required.test(
            'hook-state',
            translate(T.HookSelectAValidState),
            (value, { parent }) =>
              hookStateOptions[parent.RESOURCE]?.includes(value)
          ),
        }),
    },
    {
      name: 'LCM_STATE',
      label: T.HookLcmState,
      tooltip: T.HookLcmStateTooltip,
      type: INPUT_TYPES.AUTOCOMPLETE,
      optionsOnly: true,
      dependOf: ['TYPE', 'RESOURCE', 'ON'],
      htmlType: ([type, resource, on] = []) =>
        (type !== 'state' || resource !== 'VM' || on !== 'CUSTOM') &&
        INPUT_TYPES.HIDDEN,
      fieldProps: {
        isRequired: true,
        placeholder: translate(T.HookSelectAnLCMState),
      },
      values: arrayToOptions(hookLcmOptions, {
        getText: (state) => getHookStateLabel(state),
        addEmpty: false,
        sorter: OPTION_SORTERS.unsort,
      }),
      validation: string()
        .ensure()
        .when(['TYPE', 'RESOURCE', 'ON'], {
          is: (type, resource, on) =>
            type === 'state' && resource === 'VM' && on === 'CUSTOM',
          then: required.oneOf(
            hookLcmOptions,
            translate(T.HookSelectAnLCMState)
          ),
        }),
      grid: { md: 12 },
    },
  ]
}

/**
 * @param {Function} translate - Active translator.
 * @returns {object} Validation schema for the trigger step.
 */
export const SCHEMA = (translate) =>
  getObjectSchemaFromFields(FIELDS(translate, false))
