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
import { formatDisplaySize } from '@UtilsModule'

import {
  CUSTOM_HOST_HYPERVISOR,
  HOST_STATES,
  HYPERVISORS,
  Host,
  NumaNode,
  PciDevice,
  STATES,
} from '@ConstantsModule'

/**
 * Returns information about the host state.
 *
 * @param {Host} host - Host
 * @returns {STATES.StateInfo} Host state object
 */
export const getHostState = (host) => HOST_STATES[+host?.STATE ?? 0]

/**
 * @param {Host} host - Host
 * @returns {Array} List of datastores from resource
 */
export const getDatastores = (host) =>
  [host?.HOST_SHARE?.DATASTORES?.DS ?? []].flat()

/**
 * Returns the allocate information.
 *
 * @param {Host} host - Host
 * @returns {{
 * percentCpuUsed: number,
 * percentCpuLabel: string,
 * percentMemUsed: number,
 * percentMemLabel: string
 * }} Allocated information object
 */
export const getAllocatedInfo = (host) => {
  const { CPU_USAGE, TOTAL_CPU, MEM_USAGE, TOTAL_MEM, MAX_MEM, MAX_CPU } =
    host?.HOST_SHARE ?? {}
  const { RESERVED_CPU, RESERVED_MEM } = host?.TEMPLATE ?? {}

  const percentCpuUsed = +MAX_CPU > 0 ? (+CPU_USAGE * 100) / +MAX_CPU || 0 : 0
  const percentCpuLabel = `${CPU_USAGE} / ${+MAX_CPU > 0 ? MAX_CPU : '-'} (${
    +MAX_CPU > 0 ? Math.round(percentCpuUsed) : '--'
  }%)`

  const isMemUsageNegative = +MEM_USAGE < 0
  const percentMemUsed = +MAX_MEM > 0 ? (+MEM_USAGE * 100) / +MAX_MEM || 0 : 0
  const usedMemBytes = formatDisplaySize(Math.abs(+MEM_USAGE))
  const totalMemBytes = formatDisplaySize(+MAX_MEM)
  const percentMemLabel = `${isMemUsageNegative ? '-' : ''} ${usedMemBytes} / ${
    +MAX_MEM > 0 ? totalMemBytes : '-'
  }  (${+MAX_MEM > 0 ? Math.round(percentMemUsed) : '--'}%)`

  return {
    percentCpuUsed,
    percentCpuLabel,
    percentMemUsed,
    percentMemLabel,
    totalCpu: TOTAL_CPU,
    totalMem: TOTAL_MEM,
    maxCpu: MAX_CPU,
    maxMem: MAX_MEM,
    usageCpu: CPU_USAGE,
    usageMem: MEM_USAGE,
    reservedCpu: RESERVED_CPU,
    reservedMem: RESERVED_MEM,
    colorCpu:
      MAX_CPU > TOTAL_CPU ? 'error' : MAX_CPU < TOTAL_CPU ? 'success' : '',
    colorMem:
      MAX_MEM > TOTAL_MEM ? 'error' : MAX_MEM < TOTAL_MEM ? 'success' : '',
  }
}

/**
 * Returns list of hugepage sizes from the host numa nodes.
 *
 * @param {Host} host - Host
 * @returns {Array} List of hugepages sizes from resource
 */
export const getHugepageSizes = (host) => {
  const wrapHost = Array.isArray(host) ? host : [host]
  const numaNodes = wrapHost
    ?.map((item) => item?.HOST_SHARE?.NUMA_NODES?.NODE)
    .flat()

  return numaNodes
    .filter((node) => node?.NODE_ID && node?.HUGEPAGE)
    .map((node) => {
      const hugepages = Array.isArray(node.HUGEPAGE)
        ? node.HUGEPAGE
        : [node.HUGEPAGE]

      return hugepages.map(({ SIZE }) => +SIZE)
    })
    .flat()
}

/**
 * Returns list of PCI devices from the host.
 *
 * @param {Host} host - Host
 * @returns {PciDevice[]} List of PCI devices from resource
 */
export const getPciDevices = (host) =>
  [host?.HOST_SHARE?.PCI_DEVICES?.PCI ?? []].flat().filter(Boolean)

/**
 * Returns list of KVM CPU Models available from the host pool.
 *
 * @param {Host[]} hosts - Hosts
 * @param {boolean} common - If true, returns the intersecting models between the set of hosts
 * @returns {Array} List of KVM CPU Models from the pool
 */
export const getKvmCpuModels = (hosts = [], common = false) => {
  const cpuModels = hosts
    .filter((host) => {
      const t = host?.TEMPLATE

      return (
        t?.HYPERVISOR === HYPERVISORS.kvm || t?.HYPERVISOR === HYPERVISORS.dummy
      )
    })
    .map((host) => {
      let models = host?.TEMPLATE?.KVM_CPU_MODELS

      if (models == null || typeof models !== 'string') {
        models = ''
      }

      return models?.split(' ')
    })

  if (common) {
    let shortest = []
    for (const list of cpuModels) {
      if (list.length && (!shortest.length || list.length < shortest.length)) {
        shortest = list
      }
    }

    const modelSets = cpuModels.map((l) => new Set(l))

    const modelIntersection = shortest.filter((cpuModel) =>
      modelSets.every((s) => s.has(cpuModel))
    )

    return modelIntersection
  }

  const allCpuModels = cpuModels.flat()

  return [...new Set(allCpuModels)]
}

/**
 * Returns list of KVM CPU Features available from the host pool.
 *
 * @param {Host[]} hosts - Hosts
 * @returns {Array} List of KVM Machines from the pool
 */
export const getKvmCpuFeatures = (hosts = []) => {
  const wrapHosts = Array.isArray(hosts) ? hosts : [hosts]
  const machineTypes = wrapHosts
    ?.filter(
      (host) =>
        host?.TEMPLATE?.HYPERVISOR === HYPERVISORS?.kvm ||
        host?.TEMPLATE?.HYPERVISOR === HYPERVISORS.dummy
    )
    ?.map((host) => host?.TEMPLATE?.KVM_CPU_FEATURES?.split(',') ?? [])
    ?.flat()

  // Removes the repeated
  return [...new Set(machineTypes)]
}

/**
 * Returns list of KVM Machines available from the host pool.
 *
 * @param {Host[]} hosts - Hosts
 * @returns {Array} List of KVM Machines from the pool
 */
export const getKvmMachines = (hosts = []) => {
  const machineTypes = hosts
    .filter(
      (host) =>
        host?.TEMPLATE?.HYPERVISOR === HYPERVISORS.kvm ||
        host?.TEMPLATE?.HYPERVISOR === HYPERVISORS.dummy
    )
    .map((host) => host.TEMPLATE?.KVM_MACHINES?.split(' ') ?? [])
    .flat()

  // Removes the repeated
  return [...new Set(machineTypes)]
}

/**
 * Returns list of Zombies available from the host.
 *
 * @param {Host} host - Host
 * @returns {object[]} - List of zombies from host
 */
export const getHostZombies = (host = {}) =>
  host?.TEMPLATE?.ZOMBIES?.split(', ') ?? []

/**
 * Returns list of Wilds available from the host.
 *
 * @param {Host} host - Host
 * @returns {object[]} - List of wilds from host
 */
export const getHostWilds = (host = {}) => {
  const wilds = host?.TEMPLATE?.WILDS?.split(', ') ?? []

  const vms = [host?.TEMPLATE?.VM ?? []]
    .flat()
    .filter((vm) => vm?.IMPORT_TEMPLATE)

  return vms.filter((vm) => vm?.VM_NAME && wilds.includes(vm?.VM_NAME))
}

/**
 * Returns list of Numa available from the host.
 *
 * @param {Host} host - Host
 * @returns {NumaNode[]} - List of Numa nodes from host
 */
export const getHostNuma = (host = {}) =>
  [host?.HOST_SHARE?.NUMA_NODES?.NODE ?? []].flat()

/**
 * Returns the Numa Node memory information.
 *
 * @param {NumaNode} numa - Host Numa
 * @returns {{
 * percentMemUsed: number,
 * percentMemLabel: string
 * }} Numa Node memory information
 */
export const getNumaMemory = (numa) => {
  const { TOTAL = 0, USED = 0 } = numa?.MEMORY ?? {}

  const isMemUsageNegative = +USED < 0
  const percentMemUsed = (+USED * 100) / +TOTAL || 0
  const usedMemBytes = formatDisplaySize(Math.abs(+USED))
  const totalMemBytes = formatDisplaySize(+TOTAL)
  const percentMemLabel = `${
    isMemUsageNegative ? '-' : ''
  }${usedMemBytes} / ${totalMemBytes} 
      (${Math.round(isFinite(percentMemUsed) ? percentMemUsed : '--')}%)`

  return {
    percentMemUsed,
    percentMemLabel,
  }
}

/**
 * Returns list of Hypervisors available to the host.
 *
 * @param {object} [options] - Options to conversion
 * @param {boolean} [options.includeCustom] - If `true`, add an Custom hypervisor
 * @param {object} data - API Response
 * @returns {object[]} - List of hypervisors
 */
export const getHostHypervisors = (options = {}, data = {}) => {
  const { includeCustom = false } = options
  const { VM_MAD } = data

  return [VM_MAD ?? [], includeCustom ? CUSTOM_HOST_HYPERVISOR : []]
    .flat()
    .map((hypervisor) => ({
      displayName: hypervisor.SUNSTONE_NAME,
      driverName: hypervisor.NAME,
    }))
}

/**
 * Returns list of PCIs available from the host.
 *
 * @param {Host} host - Host
 * @returns {object[]} - List of PCIs from host
 */
export const getHostPcis = (host = {}) => {
  const pcis = host?.HOST_SHARE?.PCI_DEVICES?.PCI

  return pcis ? (Array.isArray(pcis) ? pcis : [pcis]) : []
}

/**
 * Returns Fabric Manager partitions, including inactive partitions.
 *
 * @param {Host} host - Host
 * @returns {object[]} - NVSwitch partitions reported by the host probe
 */
export const getHostNvswitchPartitions = (host = {}) =>
  [host?.TEMPLATE?.NVSWITCH_PARTITION ?? []]
    .flat()
    .filter((partition) => partition && typeof partition === 'object')
