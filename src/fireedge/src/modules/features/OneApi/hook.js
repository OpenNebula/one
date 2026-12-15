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

/* eslint-disable jsdoc/require-jsdoc */
import { Actions, Commands } from 'server/utils/constants/commands/hook'
import { oneApi } from '@modules/features/OneApi/oneApi'
import {
  ONE_RESOURCES,
  ONE_RESOURCES_POOL,
} from '@modules/features/OneApi/resources'
const { HOOK } = ONE_RESOURCES
const { HOOK_POOL } = ONE_RESOURCES_POOL
const LOGS = { type: HOOK, id: 'EXECUTIONS' }
const request = (name, params) => ({
  params:
    params?.zone == null ? params : { ...params, zone: String(params.zone) },
  command: {
    name,
    ...Commands[name],
    params: { ...Commands[name].params, zone: { from: 'QUERY' } },
  },
})
const hookTags = (id) => [{ type: HOOK, id: String(id) }, HOOK_POOL]
const resourceTags = (id) => [...hookTags(id), LOGS]
const changed = (_, error, { id }) => (error ? [] : resourceTags(id))
const lockChanged = (_, error, { id }) => (error ? [] : hookTags(id))
const api = oneApi.injectEndpoints({
  endpoints: (builder) => ({
    getHooks: builder.query({
      query: (params) => request(Actions.HOOK_POOL_INFO, params),
      transformResponse: (data) =>
        [data?.HOOK_POOL?.HOOK ?? []].flat().filter(Boolean),
      providesTags: [HOOK_POOL],
    }),
    getHook: builder.query({
      query: (params) => ({
        ...request(Actions.HOOK_INFO, params),
        showNotification: false,
      }),
      transformResponse: (data) => data?.HOOK ?? {},
      providesTags: (_, __, { id }) => [{ type: HOOK, id: String(id) }],
    }),
    getHookLogs: builder.query({
      query: (params) => ({
        ...request(Actions.HOOK_LOG_INFO, params),
        showNotification: false,
      }),
      transformResponse: (data) =>
        [data?.HOOKLOG?.HOOK_EXECUTION_RECORD ?? []].flat().filter(Boolean),
      providesTags: [LOGS],
    }),
    allocateHook: builder.mutation({
      query: (params) => request(Actions.HOOK_ALLOCATE, params),
      invalidatesTags: (_, error) => (error ? [] : [HOOK_POOL]),
    }),
    updateHook: builder.mutation({
      query: (params) => request(Actions.HOOK_UPDATE, params),
      invalidatesTags: changed,
    }),
    renameHook: builder.mutation({
      query: (params) => request(Actions.HOOK_RENAME, params),
      invalidatesTags: changed,
    }),
    lockHook: builder.mutation({
      query: (params) => request(Actions.HOOK_LOCK, params),
      invalidatesTags: lockChanged,
    }),
    unlockHook: builder.mutation({
      query: (params) => request(Actions.HOOK_UNLOCK, params),
      invalidatesTags: lockChanged,
    }),
    removeHook: builder.mutation({
      query: (params) => request(Actions.HOOK_DELETE, params),
      invalidatesTags: (_, error, { id }) =>
        !error || error.status === 404 ? resourceTags(id) : [],
    }),
  }),
})
export const hookQueries = {
  useGetHooksQuery: api.useGetHooksQuery,
  useLazyGetHooksQuery: api.useLazyGetHooksQuery,
  useGetHookQuery: api.useGetHookQuery,
  useLazyGetHookQuery: api.useLazyGetHookQuery,
  useGetHookLogsQuery: api.useGetHookLogsQuery,
  useAllocateHookMutation: api.useAllocateHookMutation,
  useUpdateHookMutation: api.useUpdateHookMutation,
  useRenameHookMutation: api.useRenameHookMutation,
  useLockHookMutation: api.useLockHookMutation,
  useUnlockHookMutation: api.useUnlockHookMutation,
  useRemoveHookMutation: api.useRemoveHookMutation,
}
export default hookQueries
