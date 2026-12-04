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
import { mixed, number, object, string } from 'yup'
import { INPUT_TYPES, T } from '@ConstantsModule'
import { llmModelsTable, oneksTable } from '@ModelsModule'
import { OneKsAPI } from '@FeaturesModule'
import {
  applyInputSelector,
  getValidationFromFields,
  getObjectSchemaFromFields,
} from '@UtilsModule'
import { FIELDS as modelFields } from '@modules/resources/OneLlmModel/Forms/CreateForm/Steps/General/schema'
import { inputFields } from '@modules/resources/OneLLM/inputFields'

/* eslint-disable jsdoc/require-jsdoc */
const selectionModelTable = {
  ...llmModelsTable,
  columns: () =>
    llmModelsTable
      .columns()
      .filter(
        ({ id }) =>
          !['revision', 'owner', 'group', 'registered', 'labels'].includes(id)
      ),
}
const selectionClusterTable = {
  ...oneksTable,
  columns: () => oneksTable.columns().filter(({ id }) => id !== 'labels'),
  useData: () =>
    OneKsAPI.useGetOneKsClustersQuery(
      { onellm: true },
      {
        selectFromResult: (result) => ({
          ...result,
          data: result.data?.map((resource) => resource.DOCUMENT ?? resource),
        }),
      }
    ),
}
const selectionTableProps = {
  isRequired: true,
  defaultPageSize: 5,
  pageSizeOptions: [5, 10, 20],
  preserveState: true,
  isEnableSearchBar: true,
  isEnableSort: true,
  isEnableFilters: true,
  isRowsSelectable: true,
  isMultiRowSelection: false,
  isCopyColumn: false,
}

export const selector = (name, label, options = [], loading = false) => ({
  name,
  label,
  type: INPUT_TYPES.AUTOCOMPLETE,
  optionsOnly: true,
  values: options.map((item) =>
    typeof item === 'string'
      ? { text: item, value: item }
      : { text: `${item.name} (#${item.id})`, value: String(item.id) }
  ),
  validation: string().required().default(''),
  fieldProps: { isRequired: true, isDisabled: loading || options.length === 0 },
  grid: { md: 6 },
})
export const generalFields = ({
  engines,
  orchestrators,
  loading = {},
} = {}) => [
  ...modelFields()
    .filter(({ name }) => ['name', 'description'].includes(name))
    .map((field) => ({
      ...field,
      grid: { md: 12 },
      ...(field.name === 'description' && {
        tooltip: T.DeploymentDescriptionTooltip,
      }),
    })),
  {
    name: 'model_id',
    label: T.Model,
    tooltip: T.DeploymentModelTooltip,
    type: INPUT_TYPES.TABLE,
    model: selectionModelTable,
    singleSelect: true,
    selectOnRowClick: true,
    getRowId: ({ id }) => String(id),
    isRefreshTable: true,
    fieldProps: {
      ...selectionTableProps,
      dataCy: 'deployment-model-selector',
    },
    validation: string().required().matches(/^\d+$/).default(''),
    grid: { xs: 12, md: 12 },
  },
  {
    ...selector('engine', T.Engine, engines, loading.engines),
    tooltip: T.DeploymentEngineTooltip,
  },
  {
    ...selector(
      'orchestrator',
      T.Orchestrator,
      orchestrators,
      loading.orchestrators
    ),
    tooltip: T.DeploymentOrchestratorTooltip,
  },
]
const definition = (key) =>
  mixed()
    .required(T.DeploymentInputsUnavailable)
    .test(
      'selected-definition-loaded',
      T.DeploymentInputsUnavailable,
      function (value) {
        return value?.type === this.parent[key] && Array.isArray(value?.inputs)
      }
    )
export const GENERAL_SCHEMA = object({
  ...getValidationFromFields(generalFields()),
  ENGINE_DEFINITION: definition('engine'),
  ORCHESTRATOR_DEFINITION: definition('orchestrator'),
})
export const locationFields = () => [
  {
    name: 'cluster_id',
    label: T.K8SCluster,
    tooltip: T.DeploymentClusterTooltip,
    type: INPUT_TYPES.TABLE,
    model: selectionClusterTable,
    singleSelect: true,
    selectOnRowClick: true,
    getRowId: ({ ID }) => String(ID),
    isRefreshTable: true,
    fieldProps: {
      ...selectionTableProps,
      dataCy: 'deployment-cluster-selector',
    },
    validation: string().required().matches(/^\d+$/).default(''),
    grid: { md: 12 },
  },
]
export const resourceFields = [
  {
    name: 'cpu',
    selector: { type: 'float' },
    label: T.CPU,
    tooltip: T.DeploymentCpuTooltip,
    validation: number()
      .required()
      .positive()
      .test('finite', T.PositiveNumber, Number.isFinite),
    fieldProps: { isRequired: true },
    grid: { md: 4 },
  },
  {
    name: 'memory',
    selector: { type: 'size' },
    label: T.Memory,
    validation: number().required().positive(),
    tooltip: T.DeploymentMemoryTooltip,
    fieldProps: { isRequired: true, min: 0 },
    grid: { md: 4 },
  },
  {
    name: 'gpu',
    selector: { type: 'integer' },
    label: T.GPU,
    tooltip: T.DeploymentGpuTooltip,
    validation: number().required().min(0),
    fieldProps: { isRequired: true, min: 0 },
    grid: { md: 4 },
  },
].map(({ selector: inputSelector, ...field }) =>
  applyInputSelector(field, inputSelector)
)
export const CONFIGURATION_SCHEMA = (form) =>
  object({
    ...getValidationFromFields(locationFields()),
    resources: object(getValidationFromFields(resourceFields)),
    engineDefinition: string()
      .required()
      .oneOf([form?.general?.ENGINE_DEFINITION?.key]),
    orchestratorDefinition: string()
      .required()
      .oneOf([form?.general?.ORCHESTRATOR_DEFINITION?.key]),
    engine: getObjectSchemaFromFields(
      inputFields(form?.general?.ENGINE_DEFINITION?.inputs)
    ),
    orchestrator: getObjectSchemaFromFields(
      inputFields(form?.general?.ORCHESTRATOR_DEFINITION?.inputs)
    ),
  })
