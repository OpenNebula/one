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

import Commands from 'server/utils/constants/commands'

// Exact exclusions from unsupported_calls in src/hm/HookAPI.cc.
const unsupported = new Set([
  'one.vm.info',
  'one.vmpool.info',
  'one.vmpool.infoextended',
  'one.template.info',
  'one.templatepool.info',
  'one.host.info',
  'one.hostpool.info',
  'one.group.info',
  'one.grouppool.info',
  'one.groupquota.info',
  'one.vn.info',
  'one.vnpool.info',
  'one.user.info',
  'one.userpool.info',
  'one.userquota.info',
  'one.datastore.info',
  'one.datastorepool.info',
  'one.image.info',
  'one.imagepool.info',
  'one.acl.info',
  'one.vntemplate.info',
  'one.vntemplatepool.info',
  'one.cluster.info',
  'one.clusterpool.info',
  'one.document.info',
  'one.documentpool.info',
  'one.zone.info',
  'one.zonepool.info',
  'one.secgroup.info',
  'one.secgrouppool.info',
  'one.vmgroup.info',
  'one.vmgrouppool.info',
  'one.vdc.info',
  'one.vdcpool.info',
  'one.vrouter.info',
  'one.vrouterpool.info',
  'one.market.info',
  'one.marketpool.info',
  'one.marketapp.info',
  'one.marketapppool.info',
  'one.hook.info',
  'one.hookpool.info',
  'one.hooklog.info',
])
export const supportedHookCalls = Object.keys(Commands)
  .map((method) => `one.${method}`)
  .filter((method) => !unsupported.has(method))
  .sort()
