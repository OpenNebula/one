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
const { Actions, Commands } = require('server/routes/api/onellm/routes')
const { oneKsConnection } = require('server/routes/api/oneks/utils')
const { httpResponse } = require('server/utils/server')
const { httpCodes } = require('server/utils/constants')
const { from: fromData } = require('server/utils/constants/defaults')
const fromDocument = (data) => {
  const document = data?.DOCUMENT
  if (!document) return data

  return {
    ...(document.TEMPLATE.MODEL_BODY ??
      document.TEMPLATE.MODEL_DEPLOYMENT_BODY),
    id: Number(document.ID),
    name: document.NAME,
    uid: document.UID,
    uname: document.UNAME,
    gid: document.GID,
    gname: document.GNAME,
    permissions: document.PERMISSIONS,
  }
}

// Model validation and authorization are provided by the OneKS Models API.
module.exports = Object.values(Commands).map((command) => ({
  ...command,
  action: (res, next, params = {}, { user, password } = {}) => {
    if (!user || !password) {
      res.locals.httpCode = httpResponse(
        httpCodes.methodNotAllowed,
        '',
        'missing credentials'
      )

      return next()
    }

    if (
      'template' in (command.params ?? {}) &&
      (!params.template ||
        typeof params.template !== 'object' ||
        Array.isArray(params.template))
    ) {
      res.locals.httpCode = httpResponse(
        httpCodes.badRequest,
        '',
        'template must be an object'
      )

      return next()
    }

    const request = []
    const query = {}
    const post = {}
    for (const [key, { from }] of Object.entries(command.params ?? {})) {
      const value = params[key]
      if (from === fromData.resource) {
        if (value === undefined || value === null || value === '') {
          res.locals.httpCode = httpResponse(
            httpCodes.badRequest,
            '',
            `missing ${key}`
          )

          return next()
        }
        request.push(encodeURIComponent(String(value)))
      } else if (from === fromData.query && value !== undefined) {
        query[key] = value
      } else if (from === fromData.postBody && value !== undefined) {
        Object.assign(post, key === 'template' ? value : { [key]: value })
      }
    }

    const success = (data) => {
      res.locals.httpCode = httpResponse(httpCodes.ok, data)
      next()
    }

    return oneKsConnection(
      {
        acceptEmpty: [
          Commands[Actions.DEPLOYMENT_DELETE],
          Commands[Actions.DEPLOYMENT_RECOVER],
        ].includes(command),
        method: command.httpMethod,
        path: command.apiPath,
        user,
        password,
        request,
        query,
        ...(Object.values(command.params ?? {}).some(
          ({ from }) => from === fromData.postBody
        )
          ? { post }
          : {}),
      },
      (data) =>
        success(
          Array.isArray(data) ? data.map(fromDocument) : fromDocument(data)
        ),
      (error) => {
        const status = error?.response?.status
        const code =
          Object.values(httpCodes).find(({ id }) => id === status) ??
          (Number.isInteger(status) && status >= 400 && status <= 599
            ? {
                id: status,
                message: error.response.statusText || 'OneKS request failed',
              }
            : httpCodes.internalServerError)
        res.locals.httpCode = httpResponse(
          code,
          error?.response?.data ?? error?.message
        )
        next()
      }
    )
  },
}))
