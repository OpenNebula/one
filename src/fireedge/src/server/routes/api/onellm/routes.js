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
const {
  httpMethod,
  from: fromData,
} = require('server/utils/constants/defaults')

const { GET, POST, PATCH, DELETE } = httpMethod
const { resource, postBody, query } = fromData
const basepath = '/onellm/models'
const apiPath = '/models'

const Actions = {
  LIST: 'onellm.models.list',
  SOURCES: 'onellm.models.sources',
  SOURCE_INPUTS: 'onellm.models.source_inputs',
  SHOW: 'onellm.models.show',
  CREATE: 'onellm.models.create',
  UPDATE: 'onellm.models.update',
  DELETE: 'onellm.models.delete',
  CHMOD: 'onellm.models.chmod',
  CHOWN: 'onellm.models.chown',
  CHGRP: 'onellm.models.chgrp',
}

const Commands = {
  [Actions.LIST]: {
    path: basepath,
    apiPath,
    httpMethod: GET,
    auth: true,
    params: { include_sensitive: { from: query } },
  },
  [Actions.SOURCES]: {
    path: `${basepath}/sources`,
    apiPath: `${apiPath}/sources`,
    httpMethod: GET,
    auth: true,
  },
  [Actions.SOURCE_INPUTS]: {
    path: `${basepath}/sources/:source/inputs`,
    apiPath: `${apiPath}/sources/{0}/inputs`,
    httpMethod: GET,
    auth: true,
    params: { source: { from: resource } },
  },
  [Actions.SHOW]: {
    path: `${basepath}/:id`,
    apiPath: `${apiPath}/{0}`,
    httpMethod: GET,
    auth: true,
    params: { id: { from: resource }, include_sensitive: { from: query } },
  },
  [Actions.CREATE]: {
    path: basepath,
    apiPath,
    httpMethod: POST,
    auth: true,
    params: { template: { from: postBody } },
  },
  [Actions.UPDATE]: {
    path: `${basepath}/:id`,
    apiPath: `${apiPath}/{0}`,
    httpMethod: PATCH,
    auth: true,
    params: { id: { from: resource }, template: { from: postBody } },
  },
  [Actions.DELETE]: {
    path: `${basepath}/:id`,
    apiPath: `${apiPath}/{0}`,
    httpMethod: DELETE,
    auth: true,
    params: { id: { from: resource } },
  },
  [Actions.CHMOD]: {
    path: `${basepath}/:id/chmod`,
    apiPath: `${apiPath}/{0}/chmod`,
    httpMethod: POST,
    auth: true,
    params: { id: { from: resource }, octet: { from: postBody } },
  },
  [Actions.CHOWN]: {
    path: `${basepath}/:id/chown`,
    apiPath: `${apiPath}/{0}/chown`,
    httpMethod: POST,
    auth: true,
    params: {
      id: { from: resource },
      owner_id: { from: postBody },
      group_id: { from: postBody },
    },
  },
  [Actions.CHGRP]: {
    path: `${basepath}/:id/chgrp`,
    apiPath: `${apiPath}/{0}/chgrp`,
    httpMethod: POST,
    auth: true,
    params: { id: { from: resource }, group_id: { from: postBody } },
  },
}

// Register catalogues before /:id so catalogue names cannot be treated as IDs.
const deploymentPath = '/onellm/deployments'
const deploymentApiPath = '/model-deployments'
for (const [key, suffix] of Object.entries({
  LIST: '',
  ENGINES: '/engines',
  ENGINE_INPUTS: '/engines/:type/inputs',
  ORCHESTRATORS: '/orchestrators',
  ORCHESTRATOR_INPUTS: '/orchestrators/:type/inputs',
  PREVIEW: '/preview',
  SHOW: '/:id',
  LOGS: '/:id/logs',
  CREATE: '',
  UPDATE: '/:id',
  DELETE: '/:id',
  RECOVER: '/:id/recover',
  CHMOD: '/:id/chmod',
  CHOWN: '/:id/chown',
  CHGRP: '/:id/chgrp',
})) {
  const action = `onellm.deployments.${key.toLowerCase()}`
  Actions[`DEPLOYMENT_${key}`] = action
  const original = Commands[Actions[key]]
  const catalogue = [
    'ENGINES',
    'ENGINE_INPUTS',
    'ORCHESTRATORS',
    'ORCHESTRATOR_INPUTS',
  ].includes(key)
  Commands[action] = {
    ...(original ?? {}),
    path: `${deploymentPath}${suffix}`,
    apiPath: `${deploymentApiPath}${suffix
      .replace(':id', '{0}')
      .replace(':type', '{0}')}`,
    httpMethod: ['RECOVER', 'PREVIEW'].includes(key)
      ? POST
      : catalogue || key === 'LOGS'
      ? GET
      : original.httpMethod,
    auth: true,
    ...(catalogue
      ? { params: suffix.includes(':type') ? { type: { from: resource } } : {} }
      : {}),
    ...(key === 'PREVIEW' ? { params: { template: { from: postBody } } } : {}),
    ...(key === 'RECOVER'
      ? { params: { id: { from: resource }, action: { from: postBody } } }
      : {}),
    ...(key === 'LOGS' ? { params: { id: { from: resource } } } : {}),
  }
}

module.exports = { Actions, Commands }
