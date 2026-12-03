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
import { reach } from 'yup'

import CustomVariables, {
  STEP_ID as CUSTOM_ID,
} from '@modules/resources/VmTemplate/Forms/CreateForm/Steps/CustomVariables'
import ExtraConfiguration, {
  STEP_ID as EXTRA_ID,
} from '@modules/resources/VmTemplate/Forms/CreateForm/Steps/ExtraConfiguration'
import General, {
  STEP_ID as GENERAL_ID,
} from '@modules/resources/VmTemplate/Forms/CreateForm/Steps/General'
import {
  normalizeGraphicsType,
  sanitizeGraphics,
} from '@modules/resources/VmTemplate/Forms/CreateForm/Steps/ExtraConfiguration/inputOutput/graphicsSchema'

import { T } from '@ConstantsModule'
import {
  userInputsToArray,
  createSteps,
  decodeBase64,
  getUnknownAttributes,
} from '@UtilsModule'

const Steps = createSteps([General, ExtraConfiguration, CustomVariables], {
  saveState: true,
  transformInitialValue: (vmTemplate, schema) => {
    const userInputs = userInputsToArray(vmTemplate?.TEMPLATE?.USER_INPUTS, {
      order: vmTemplate?.TEMPLATE?.INPUTS_ORDER,
    })
    const { HUGEPAGE_SIZE, MEMORY_ACCESS, ...extraTopology } =
      vmTemplate?.TEMPLATE?.TOPOLOGY ?? {}
    const memoryTopology = { HUGEPAGE_SIZE, MEMORY_ACCESS }

    const objectSchema = {
      [GENERAL_ID]: {
        ...vmTemplate,
        ...vmTemplate?.TEMPLATE,
        TOPOLOGY: memoryTopology,
      },
      [EXTRA_ID]: {
        ...vmTemplate?.TEMPLATE,
        USER_INPUTS: userInputs,
        TOPOLOGY: extraTopology,
      },
    }

    // cast CPU_MODEL features
    if (vmTemplate?.TEMPLATE?.CPU_MODEL) {
      const cpuModel = { ...vmTemplate.TEMPLATE.CPU_MODEL }

      for (const attribute of ['FEATURES', 'FEATURES_DISABLED']) {
        if (cpuModel[attribute]) {
          cpuModel[attribute] = cpuModel[attribute].split(',')
        }
      }

      objectSchema[EXTRA_ID].CPU_MODEL = cpuModel
    }

    // cast FIRMWARE
    const firmware = vmTemplate?.TEMPLATE?.OS?.FIRMWARE
    if (firmware) {
      objectSchema[EXTRA_ID].OS = {
        ...vmTemplate?.TEMPLATE?.OS,
      }
    }

    // Transform START_SCRIPT on CONTEXT
    if (vmTemplate?.TEMPLATE?.CONTEXT?.START_SCRIPT_BASE64) {
      objectSchema[EXTRA_ID].CONTEXT = {
        ...objectSchema[EXTRA_ID].CONTEXT,
        START_SCRIPT: decodeBase64(
          vmTemplate?.TEMPLATE?.CONTEXT?.START_SCRIPT_BASE64
        ),
        ENCODE_START_SCRIPT: true,
      }
    } else if (vmTemplate?.TEMPLATE?.CONTEXT?.START_SCRIPT) {
      objectSchema[EXTRA_ID].CONTEXT = {
        ...objectSchema[EXTRA_ID].CONTEXT,
        START_SCRIPT: vmTemplate?.TEMPLATE?.CONTEXT?.START_SCRIPT,
        ENCODE_START_SCRIPT: false,
      }
    }

    // Transform FILES_DS on CONTEXT
    if (vmTemplate?.TEMPLATE?.CONTEXT?.FILES_DS) {
      objectSchema[EXTRA_ID].CONTEXT = {
        ...objectSchema[EXTRA_ID].CONTEXT,
        FILES_DS: vmTemplate?.TEMPLATE?.CONTEXT?.FILES_DS.split(' '),
      }
    }

    // Transform INIT_SCRIPTS on CONTEXT
    if (vmTemplate?.TEMPLATE?.CONTEXT?.INIT_SCRIPTS) {
      objectSchema[EXTRA_ID].CONTEXT = {
        ...objectSchema[EXTRA_ID].CONTEXT,
        INIT_SCRIPTS: vmTemplate?.TEMPLATE?.CONTEXT?.INIT_SCRIPTS.split(' '),
      }
    }

    // Init GRAPHICS.TYPE
    const type = normalizeGraphicsType(vmTemplate?.TEMPLATE?.GRAPHICS?.TYPE)
    if (type) {
      objectSchema[EXTRA_ID].GRAPHICS = {
        ...vmTemplate?.TEMPLATE?.GRAPHICS,
        TYPE: type,
      }
    }

    // Transform DISK_COST to GB (core stores this value in MB)
    if (vmTemplate?.TEMPLATE?.DISK_COST) {
      objectSchema[GENERAL_ID].DISK_COST =
        +vmTemplate?.TEMPLATE?.DISK_COST * 1024
    }

    // Init placement
    const schedRequirements = vmTemplate?.TEMPLATE?.SCHED_REQUIREMENTS
    if (schedRequirements) {
      objectSchema[EXTRA_ID].SCHED_REQUIREMENTS = schedRequirements
      const parts = schedRequirements
        ?.split('&')
        ?.flatMap((part) => part.split('|'))
        ?.map((part) => part?.trim())

      const tableIds = parts?.reduce((ids, part) => {
        if (part?.includes('ID')) {
          const isCluster = part.toUpperCase().includes(T.Cluster.toUpperCase())
          const tableId = isCluster ? T.Cluster : T.Host
          const partId = [].concat(part?.match(/\d+/g))?.flat()?.pop()
          if (!partId) return ids
          ;(ids[tableId] ??= []).push(partId)
        }

        return ids
      }, {})

      if (tableIds?.[T.Cluster]) {
        objectSchema[EXTRA_ID].PLACEMENT_CLUSTER_TABLE = tableIds[T.Cluster]
      }

      if (tableIds?.[T.Host]) {
        objectSchema[EXTRA_ID].PLACEMENT_HOST_TABLE = tableIds[T.Host]
      }
    }

    const defaultType = T.SelectCluster
    objectSchema[EXTRA_ID].CLUSTER_HOST_TYPE = defaultType
    // Do not load a initial profile
    delete objectSchema.general.OS_PROFILE

    const knownTemplate = schema.cast(objectSchema, {
      stripUnknown: false,
      context: { ...vmTemplate, [EXTRA_ID]: vmTemplate.TEMPLATE },
    })

    // Second knownTemplate but with Attributes that will be Custom Variables
    const knownTemplateWithUnknown = schema.cast(objectSchema, {
      stripUnknown: true,
      context: { ...vmTemplate, [EXTRA_ID]: vmTemplate.TEMPLATE },
    })

    const knownAttributes = {
      ...knownTemplateWithUnknown[GENERAL_ID],
      ...knownTemplateWithUnknown[EXTRA_ID],
    }

    // Set the unknown attributes to the custom variables section
    const unkownAttributes = getUnknownAttributes(
      vmTemplate?.TEMPLATE,
      knownAttributes
    )

    knownTemplate[CUSTOM_ID] = unkownAttributes

    // Get the custom vars from the context
    const knownContext = reach(schema, `${EXTRA_ID}.CONTEXT`).cast(
      objectSchema[EXTRA_ID].CONTEXT,
      {
        stripUnknown: true,
        context: {
          ...vmTemplate,
          [EXTRA_ID]: vmTemplate.TEMPLATE,
        },
      }
    )

    // Merge known and unknown context custom vars
    knownTemplate[EXTRA_ID].CONTEXT = {
      ...knownContext,
      ...getUnknownAttributes(vmTemplate?.TEMPLATE?.CONTEXT, knownContext),
    }

    return knownTemplate
  },
  transformBeforeSubmit: (formData, initialValues) => {
    if (formData?.extra?.CONTEXT?.ENCODE_START_SCRIPT) {
      formData.extra.CONTEXT.START_SCRIPT_BASE64 = btoa(
        formData.extra.CONTEXT.START_SCRIPT
      )
      delete formData.extra.CONTEXT.START_SCRIPT
      if (initialValues?.TEMPLATE?.CONTEXT?.START_SCRIPT) {
        formData.extra.CONTEXT.START_SCRIPT =
          initialValues.TEMPLATE.CONTEXT.START_SCRIPT
      }
    }

    formData.extra.TOPOLOGY = {
      ...formData.extra.TOPOLOGY,
      HUGEPAGE_SIZE: formData?.general?.TOPOLOGY?.HUGEPAGE_SIZE,
      MEMORY_ACCESS: formData?.general?.TOPOLOGY?.MEMORY_ACCESS,
    }

    formData.general.VCPU =
      formData?.extra?.TOPOLOGY?.NUMA_VCPU ?? formData.general.VCPU

    delete formData.extra.CONTEXT.ENCODE_START_SCRIPT
    delete formData.general.TOPOLOGY
    delete formData.extra.TOPOLOGY.NUMA_VCPU

    // Graphics
    const graphics = sanitizeGraphics(formData?.extra?.GRAPHICS)
    if (graphics) {
      formData.extra.GRAPHICS = graphics
    } else {
      delete formData?.extra?.GRAPHICS
    }

    return formData
  },
})

export default Steps
