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
import { configureStore, Middleware, EnhancedStore } from '@reduxjs/toolkit'
import { setupListeners } from '@reduxjs/toolkit/query/react'
import storage from 'redux-persist/lib/storage'
import { persistStore, persistReducer } from 'redux-persist'
import { isDevelopment } from '@UtilsModule'

import {
  AuthSlice,
  GeneralSlice,
  FunctionalitySlice,
  SupportSlice,
  PersistentSlice,
  GuacamoleSlice,
  ModalsSlice,
  oneApi,
  unauthenticatedMiddleware,
} from '@FeaturesModule'

const persistConfig = {
  key: 'root',
  storage,
}

const persistedReducer = persistReducer(persistConfig, PersistentSlice.reducer)

/**
 * @param {object} props - Props
 * @param {object} props.initState - Initial state
 * @param {Middleware[]} props.extraMiddleware - Extra middleware to apply on store
 * @returns {{ store: EnhancedStore }} Configured Redux Store
 */
export const createStore = ({ initState = {}, extraMiddleware = [] }) => {
  const store = configureStore({
    reducer: {
      [AuthSlice.name]: AuthSlice.reducer,
      [SupportSlice.name]: SupportSlice.reducer,
      [GeneralSlice.name]: GeneralSlice.reducer,
      [FunctionalitySlice.name]: FunctionalitySlice.reducer,
      [GuacamoleSlice.name]: GuacamoleSlice.reducer,
      [ModalsSlice.name]: ModalsSlice.reducer,
      [oneApi.reducerPath]: oneApi.reducer,
      [PersistentSlice.name]: persistedReducer,
    },
    devTools: isDevelopment(),
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        immutableCheck: true,
        serializableCheck: {
          ignoredActions: ['persist/PERSIST'],
          ignoredActionPaths: [
            'payload.form',
            'payload.onSubmit',
            'payload.dialogProps.children',
            'payload.dialogProps.description', // Can potentially be a react node, so ignoring
            'payload.dialogProps.steps', // Can be an async React form component
            'meta.baseQueryMeta.state.modals', // Query metadata can contain modal components
          ],
          ignoredPaths: ['persist', 'modals'],
        },
      }).concat([
        ...extraMiddleware,
        unauthenticatedMiddleware,
        oneApi.middleware,
      ]),
    preloadedState: {
      ...initState,
      [GeneralSlice.name]: {
        ...GeneralSlice.getInitialState(),
        ...initState[GeneralSlice.name],
      },
    },
  })

  const persistor = persistStore(store)

  setupListeners(store.dispatch)

  return { store, persistor }
}
