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
import { oneApi } from '@modules/features/OneApi/oneApi'
import {
  ONE_RESOURCES,
  ONE_RESOURCES_POOL,
} from '@modules/features/OneApi/resources'
import { Actions, Commands } from 'server/routes/api/onellm/routes'
import { RESOURCE_NAMES } from '@ConstantsModule'
import {
  withResourceLabels,
  withProfileLabelsTags,
} from '@modules/features/OneApi/labels'

const { ONELLM_MODEL, ONELLM_DEPLOYMENT } = ONE_RESOURCES
const { ONELLM_MODEL_POOL, ONELLM_DEPLOYMENT_POOL } = ONE_RESOURCES_POOL

/* eslint-disable jsdoc/require-jsdoc */
const request = (name, params, showNotification = true) => ({
  command: { name, ...Commands[name] },
  params,
  showNotification,
})
const modelTags = (_, __, { id }) => [
  { type: ONELLM_MODEL, id: String(id) },
  ONELLM_MODEL_POOL,
]

const deploymentTags = (_, __, { id }) => [
  { type: ONELLM_DEPLOYMENT, id: String(id) },
  ONELLM_DEPLOYMENT_POOL,
]

const oneLlmApi = oneApi.injectEndpoints({
  endpoints: (builder) => ({
    getOneLlmDeployments: builder.query({
      query: (params) => ({
        ...request(Actions.DEPLOYMENT_LIST, params, false),
        needStateInMeta: true,
      }),
      transformResponse: (data, meta) =>
        withResourceLabels(
          Array.isArray(data) ? data : [],
          RESOURCE_NAMES.ONELLM_DEPLOYMENT,
          meta
        ),
      providesTags: (items = []) =>
        withProfileLabelsTags([
          ONELLM_DEPLOYMENT_POOL,
          ...items.map(({ id }) => ({
            type: ONELLM_DEPLOYMENT,
            id: String(id),
          })),
        ]),
    }),
    getOneLlmDeployment: builder.query({
      query: (params) => ({
        ...request(Actions.DEPLOYMENT_SHOW, params, false),
        needStateInMeta: true,
      }),
      transformResponse: (data, meta) =>
        withResourceLabels(data ?? {}, RESOURCE_NAMES.ONELLM_DEPLOYMENT, meta),
      providesTags: (_, __, { id }) =>
        withProfileLabelsTags([{ type: ONELLM_DEPLOYMENT, id: String(id) }]),
    }),
    getOneLlmDeploymentLogs: builder.query({
      query: (params) => request(Actions.DEPLOYMENT_LOGS, params),
      keepUnusedDataFor: 0,
      providesTags: [],
    }),
    getOneLlmDeploymentEngines: builder.query({
      query: (params) => request(Actions.DEPLOYMENT_ENGINES, params, false),
    }),
    getOneLlmDeploymentEngineInputs: builder.query({
      query: (params) =>
        request(Actions.DEPLOYMENT_ENGINE_INPUTS, params, false),
    }),
    getOneLlmDeploymentOrchestrators: builder.query({
      query: (params) =>
        request(Actions.DEPLOYMENT_ORCHESTRATORS, params, false),
    }),
    getOneLlmDeploymentOrchestratorInputs: builder.query({
      query: (params) =>
        request(Actions.DEPLOYMENT_ORCHESTRATOR_INPUTS, params, false),
    }),
    createOneLlmDeployment: builder.mutation({
      query: (params) => request(Actions.DEPLOYMENT_CREATE, params, true),
      invalidatesTags: [ONELLM_DEPLOYMENT_POOL],
    }),
    previewOneLlmDeployment: builder.mutation({
      query: (params) => request(Actions.DEPLOYMENT_PREVIEW, params),
    }),
    updateOneLlmDeployment: builder.mutation({
      query: (params) => request(Actions.DEPLOYMENT_UPDATE, params, true),
      invalidatesTags: deploymentTags,
    }),
    deleteOneLlmDeployment: builder.mutation({
      query: (params) => request(Actions.DEPLOYMENT_DELETE, params, true),
      invalidatesTags: deploymentTags,
    }),
    recoverOneLlmDeployment: builder.mutation({
      query: (params) =>
        request(
          Actions.DEPLOYMENT_RECOVER,
          { action: 'retry', ...params },
          true
        ),
      invalidatesTags: deploymentTags,
    }),
    changeOneLlmDeploymentPermissions: builder.mutation({
      query: (params) => request(Actions.DEPLOYMENT_CHMOD, params, true),
      invalidatesTags: deploymentTags,
    }),
    changeOneLlmDeploymentOwner: builder.mutation({
      query: (params) => request(Actions.DEPLOYMENT_CHOWN, params, true),
      invalidatesTags: deploymentTags,
    }),
    changeOneLlmDeploymentGroup: builder.mutation({
      query: (params) => request(Actions.DEPLOYMENT_CHGRP, params, true),
      invalidatesTags: deploymentTags,
    }),
    getOneLlmModels: builder.query({
      query: (params) => ({
        ...request(Actions.LIST, params, false),
        needStateInMeta: true,
      }),
      transformResponse: (data, meta) =>
        withResourceLabels(
          Array.isArray(data) ? data : [],
          RESOURCE_NAMES.ONELLM_MODEL,
          meta
        ),
      providesTags: (models = []) =>
        withProfileLabelsTags([
          ONELLM_MODEL_POOL,
          ...models.map(({ id }) => ({ type: ONELLM_MODEL, id: String(id) })),
        ]),
    }),
    getOneLlmModelSources: builder.query({
      query: (params) => request(Actions.SOURCES, params),
    }),
    getOneLlmModelSourceInputs: builder.query({
      query: (params) => request(Actions.SOURCE_INPUTS, params),
    }),
    getOneLlmModel: builder.query({
      query: (params) => ({
        ...request(Actions.SHOW, params),
        needStateInMeta: true,
      }),
      transformResponse: (data, meta) =>
        withResourceLabels(data ?? {}, RESOURCE_NAMES.ONELLM_MODEL, meta),
      providesTags: (_, __, { id }) =>
        withProfileLabelsTags([{ type: ONELLM_MODEL, id: String(id) }]),
    }),
    createOneLlmModel: builder.mutation({
      query: (params) => request(Actions.CREATE, params),
      invalidatesTags: [ONELLM_MODEL_POOL],
    }),
    updateOneLlmModel: builder.mutation({
      query: (params) => request(Actions.UPDATE, params),
      invalidatesTags: modelTags,
    }),
    deleteOneLlmModel: builder.mutation({
      query: (params) => request(Actions.DELETE, params),
      invalidatesTags: [ONELLM_MODEL_POOL],
    }),
    changeOneLlmModelPermissions: builder.mutation({
      query: (params) => request(Actions.CHMOD, params),
      invalidatesTags: modelTags,
    }),
    changeOneLlmModelOwner: builder.mutation({
      query: (params) => request(Actions.CHOWN, params),
      invalidatesTags: modelTags,
    }),
    changeOneLlmModelGroup: builder.mutation({
      query: (params) => request(Actions.CHGRP, params),
      invalidatesTags: modelTags,
    }),
  }),
})

const {
  useGetOneLlmDeploymentsQuery,
  useLazyGetOneLlmDeploymentsQuery,
  useGetOneLlmDeploymentQuery,
  useGetOneLlmDeploymentLogsQuery,
  useLazyGetOneLlmDeploymentQuery,
  useGetOneLlmDeploymentEnginesQuery,
  useLazyGetOneLlmDeploymentEnginesQuery,
  useGetOneLlmDeploymentEngineInputsQuery,
  useLazyGetOneLlmDeploymentEngineInputsQuery,
  useGetOneLlmDeploymentOrchestratorsQuery,
  useLazyGetOneLlmDeploymentOrchestratorsQuery,
  useGetOneLlmDeploymentOrchestratorInputsQuery,
  useLazyGetOneLlmDeploymentOrchestratorInputsQuery,
  useCreateOneLlmDeploymentMutation,
  usePreviewOneLlmDeploymentMutation,
  useUpdateOneLlmDeploymentMutation,
  useDeleteOneLlmDeploymentMutation,
  useRecoverOneLlmDeploymentMutation,
  useChangeOneLlmDeploymentPermissionsMutation,
  useChangeOneLlmDeploymentOwnerMutation,
  useChangeOneLlmDeploymentGroupMutation,
  useGetOneLlmModelsQuery,
  useLazyGetOneLlmModelsQuery,
  useGetOneLlmModelQuery,
  useLazyGetOneLlmModelQuery,
  useGetOneLlmModelSourcesQuery,
  useLazyGetOneLlmModelSourcesQuery,
  useGetOneLlmModelSourceInputsQuery,
  useLazyGetOneLlmModelSourceInputsQuery,
  useCreateOneLlmModelMutation,
  useUpdateOneLlmModelMutation,
  useDeleteOneLlmModelMutation,
  useChangeOneLlmModelPermissionsMutation,
  useChangeOneLlmModelOwnerMutation,
  useChangeOneLlmModelGroupMutation,
} = oneLlmApi

export default {
  useGetOneLlmDeploymentsQuery,
  useLazyGetOneLlmDeploymentsQuery,
  useGetOneLlmDeploymentQuery,
  useGetOneLlmDeploymentLogsQuery,
  useLazyGetOneLlmDeploymentQuery,
  useGetOneLlmDeploymentEnginesQuery,
  useLazyGetOneLlmDeploymentEnginesQuery,
  useGetOneLlmDeploymentEngineInputsQuery,
  useLazyGetOneLlmDeploymentEngineInputsQuery,
  useGetOneLlmDeploymentOrchestratorsQuery,
  useLazyGetOneLlmDeploymentOrchestratorsQuery,
  useGetOneLlmDeploymentOrchestratorInputsQuery,
  useLazyGetOneLlmDeploymentOrchestratorInputsQuery,
  useCreateOneLlmDeploymentMutation,
  usePreviewOneLlmDeploymentMutation,
  useUpdateOneLlmDeploymentMutation,
  useDeleteOneLlmDeploymentMutation,
  useRecoverOneLlmDeploymentMutation,
  useChangeOneLlmDeploymentPermissionsMutation,
  useChangeOneLlmDeploymentOwnerMutation,
  useChangeOneLlmDeploymentGroupMutation,
  useGetOneLlmModelsQuery,
  useLazyGetOneLlmModelsQuery,
  useGetOneLlmModelQuery,
  useLazyGetOneLlmModelQuery,
  useGetOneLlmModelSourcesQuery,
  useLazyGetOneLlmModelSourcesQuery,
  useGetOneLlmModelSourceInputsQuery,
  useLazyGetOneLlmModelSourceInputsQuery,
  useCreateOneLlmModelMutation,
  useUpdateOneLlmModelMutation,
  useDeleteOneLlmModelMutation,
  useChangeOneLlmModelPermissionsMutation,
  useChangeOneLlmModelOwnerMutation,
  useChangeOneLlmModelGroupMutation,
}
