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

import {
  createTable,
  getLockIcon,
  formatDisplaySize,
  timeFromMilliseconds,
} from '@UtilsModule'
import { VmTemplateAPI } from '@FeaturesModule'
import {
  T,
  UNITS,
  STATIC_FILES_URL,
  DEFAULT_TEMPLATE_LOGO,
} from '@ConstantsModule'
import { Image, Tag } from '@ComponentsModule'
import { createLabelColumn } from '@modules/models/labels'
import {
  getVmTemplateImageCount,
  getVmTemplateNetworkCount,
} from '@modules/models/VirtualMachineTemplate/general'
import { Box } from '@mui/material'
import { scale } from '@StylesModule'

/* eslint-disable jsdoc/require-jsdoc */
export const VMTEMPLATE_COLUMNS = [
  {
    accessorKey: 'ID',
    header: T.ID,
    grow: false,
  },
  {
    accessorKey: 'NAME',
    header: T.Name,
    truncate: true,
    cell: ({ row }) => {
      const logo = row?.original?.TEMPLATE?.LOGO ?? DEFAULT_TEMPLATE_LOGO
      const src = `${STATIC_FILES_URL}/${logo}`

      return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Image
            src={src}
            width={scale[600]}
            height={scale[600]}
            alt={'list-image-identifier'}
          />
          <span>{row.original?.NAME}</span>
          {getLockIcon(row.original)}
        </Box>
      )
    },
  },
  {
    header: T.CPU,
    id: 'cpu',
    accessorFn: (row) => row?.TEMPLATE?.CPU ?? 1,
  },
  {
    header: T.Memory,
    id: 'memory',
    accessorFn: (row) => row?.TEMPLATE?.MEMORY,
    cell: ({ row }) =>
      formatDisplaySize(row.original?.TEMPLATE?.MEMORY, UNITS.MB),
  },
  {
    header: T.Images,
    id: 'images',
    accessorFn: getVmTemplateImageCount,
  },
  {
    header: T.Networks,
    id: 'networks',
    accessorFn: getVmTemplateNetworkCount,
  },
  {
    header: T.Hypervisor,
    id: 'hypervisor',
    accessorFn: (row) => row?.TEMPLATE?.HYPERVISOR,
    cell: ({ row }) => {
      const hypervisor = row.original?.TEMPLATE?.HYPERVISOR

      return hypervisor ? (
        <Tag title={hypervisor} status="miscellaneous" />
      ) : (
        '-'
      )
    },
  },
  {
    header: T.Architecture,
    id: 'architecture',
    accessorFn: (row) => row?.TEMPLATE?.OS?.ARCH,
    cell: ({ row }) => {
      const architecture = row.original?.TEMPLATE?.OS?.ARCH

      return architecture ? (
        <Tag title={architecture} status="miscellaneous2" />
      ) : (
        '-'
      )
    },
  },
  {
    accessorKey: 'UNAME',
    header: T.Owner,
    grow: false,
  },
  {
    accessorKey: 'GNAME',
    header: T.Group,
    grow: false,
  },
  {
    accessorKey: 'REGTIME',
    header: T.Registered,
    grow: false,
    cell: ({ row }) => timeFromMilliseconds(row.original.REGTIME).toRelative(),
  },
  createLabelColumn({ grow: false }),
]

export const vmtemplateTable = createTable(
  VMTEMPLATE_COLUMNS,
  VmTemplateAPI.useGetTemplatesQuery,
  { dataCy: 'vm-template' }
)
