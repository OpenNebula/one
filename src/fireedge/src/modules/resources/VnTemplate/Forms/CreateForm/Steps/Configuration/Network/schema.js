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

import { boolean, lazy, string, array } from 'yup'

import {
  INPUT_TYPES,
  SRIOV_OPTIONS,
  RESTRICTED_ATTRIBUTES_TYPE,
  T,
  VN_DRIVERS,
  VN_DRIVERS_STR,
} from '@ConstantsModule'
import {
  Field,
  OPTION_SORTERS,
  arrayToOptions,
  disableFields,
  getObjectSchemaFromFields,
} from '@UtilsModule'
import { CUSTOM_VN_MAD } from '@modules/resources/VnTemplate/Forms/CreateForm/Steps/Configuration/constants'

const DRIVER_DESCRIPTIONS = {
  [VN_DRIVERS.bridge]: T.BridgedDriverConcept,
  [VN_DRIVERS.fw]: T.SecurityGroupsDriverConcept,
  [VN_DRIVERS.dot1Q]: T.Dot1QDriverConcept,
  [VN_DRIVERS.vxlan]: T.VxlanDriverConcept,
  [VN_DRIVERS.ovswitch]: T.OpenVSwitchDriverConcept,
  [VN_DRIVERS.ovswitch_vxlan]: T.OpenVSwitchVxlanDriverConcept,
}

const {
  bridge,
  fw,
  dot1Q,
  vxlan,
  ovswitch,
  ovswitch_vxlan: openVSwitchVXLAN,
  dummy,
  custom,
} = VN_DRIVERS

const supportedDrivers = Object.keys(VN_DRIVERS_STR)

/**
 * Returns the drivers supported by the form and enabled in oned.conf,
 * plus the generic custom driver.
 *
 * @param {object} oneConfig - OpenNebula configuration
 * @returns {string[]} Configured driver names
 */
const getConfiguredDrivers = (oneConfig = {}) => {
  const configuredDrivers = [oneConfig?.VN_MAD_CONF ?? []]
    .flat()
    .map(({ NAME } = {}) => NAME)
    .filter(Boolean)

  return supportedDrivers.filter(
    (driver) => driver === custom || configuredDrivers.includes(driver)
  )
}

const REQUIRED_PHYDEV_DRIVERS = [dot1Q, vxlan, openVSwitchVXLAN]
const OPTIONAL_PHYDEV_DRIVERS = [bridge, fw, ovswitch]
const PHYDEV_DRIVERS = [...REQUIRED_PHYDEV_DRIVERS, ...OPTIONAL_PHYDEV_DRIVERS]
const SPOOFING_FILTER_DRIVERS = [fw, vxlan, ovswitch, openVSwitchVXLAN, custom]

const VLAN_TAGGED_ID_RANGE_REGEXP = /^\d+(?:-\d+)?$/

const parseVlanTaggedIds = (value) => {
  if (typeof value !== 'string') return [value]

  const ids = value.split(',').map((id) => id.trim().replace(/\s*-\s*/g, '-'))

  return ids.every((id) => VLAN_TAGGED_ID_RANGE_REGEXP.test(id)) ? ids : [value]
}

const normalizeVlanTaggedIds = (value, originalValue) => {
  const values = typeof originalValue === 'string' ? [originalValue] : value

  return Array.isArray(values) ? values.flatMap(parseVlanTaggedIds) : value
}

/**
 *
 * Bridged: bridge
 * Bridged & Security Groups: fw
 * 802.1Q: dot1Q
 * VXLAN: vxlan
 * Open vSwitch: ovswitch
 * Open vSwitch - VXLAN: ovswitch_vxlan
 *
 *
 * Attributes                      bridge   fw   dot1Q   vxlan   ovswitch   ovswitch_vxlan   Will be send to the template
 * VN_MAD                             M      M     M       M         M            M                     M
 * bridgeSwitch                       O      M     O       O         O            O
 * BRIDGE                             O      O     O       O         O            O                     X
 * phyDevSwitch                       O      O                       O
 * PHYDEV                             O      O     M       M         O            M                     X
 * vlanTaggedSwitch                   O      O                       O
 * VLAN_TAGGED_ID                     O      O                       O                                  X
 * FILTER_MAC_SPOOFING                       O             O         O            O                     X
 * FILTER_IP_SPOOFING                        O             O         O            O                     X
 * MTU                                             O       O         O                                  X
 * AUTOMATIC_VLAN_ID                               M       M         M            O                     X
 * VLAN_ID                                         M       M         O            O                     X
 * QInQSwitch                                      O                 O
 * CVLANS                                          O                 O                                  X
 * QINQ_TYPE                                                         O                                  X
 * AUTOMATIC_OUTER_VLAN_ID                                                        M                     X
 * OUTER_VLAN_ID                                                                  M                     X
 * VXLAN_MODE                                              O                                            X
 * VXLAN_TEP                                               O                                            X
 * VXLAN_MC                                                O                                            X
 * IP_LINK_CONF                                            O                                            X
 * ENABLE_DPDK (send BRIDGE_TYPE)                                    O
 */

/** @type {Field} Driver field */
const DRIVER_FIELD = (oneConfig, isInstantiate = false) => {
  const drivers = getConfiguredDrivers(oneConfig)

  return {
    name: 'VN_MAD',
    label: T.Driver,
    type: INPUT_TYPES.AUTOCOMPLETE,
    optionsOnly: true,
    values: () =>
      arrayToOptions(drivers, {
        addEmpty: false,
        getText: (key) => VN_DRIVERS_STR[key],
        sorter: OPTION_SORTERS.unsort,
      }).map((option) => ({
        ...option,
        description: DRIVER_DESCRIPTIONS[option.value],
      })),
    validation: string()
      .trim()
      .required()
      .default(() =>
        drivers.includes(VN_DRIVERS.bridge) ? VN_DRIVERS.bridge : drivers[0]
      ),
    grid: { md: 12 },
    fieldProps: { disabled: isInstantiate },
    notNull: true,
  }
}

/** @type {Field} Actual virtual network driver used by the custom option */
const CUSTOM_DRIVER_FIELD = (isInstantiate = false) => ({
  name: CUSTOM_VN_MAD,
  label: T.CustomVNMAD,
  dependOf: DRIVER_FIELD().name,
  htmlType: (driver) => driver !== custom && INPUT_TYPES.HIDDEN,
  type: INPUT_TYPES.TEXT,
  validation: string()
    .trim()
    .default(() => undefined)
    .when(DRIVER_FIELD().name, {
      is: (driver) => driver === custom,
      then: (schema) => schema.required(),
      otherwise: (schema) => schema.strip(),
    }),
  grid: { md: 6 },
  fieldProps: { disabled: isInstantiate },
})

/** @type {Field} Bridge switch linux field */
const BRIDGE_SWITCH = {
  name: 'BRIDGE_SWITCH',
  label: T.BridgeSwitch,
  tooltip: T.BridgeSwitchConcept,
  dependOf: DRIVER_FIELD().name,
  htmlType: (driver) => driver === dummy && INPUT_TYPES.HIDDEN,
  type: INPUT_TYPES.SWITCH,
  validation: boolean()
    .default(() => false)
    .when(DRIVER_FIELD().name, {
      is: (driver) => driver === dummy,
      then: (schema) => schema.strip(),
    }),
  grid: { md: 12 },
}

/** @type {Field} Bridge linux field */
const BRIDGE_FIELD = {
  name: 'BRIDGE',
  label: T.Bridge,
  tooltip: T.BridgeConcept,
  dependOf: [DRIVER_FIELD().name, BRIDGE_SWITCH.name],
  htmlType: ([driver, bridgeSwitch] = []) =>
    driver !== dummy && !bridgeSwitch && INPUT_TYPES.HIDDEN,
  type: INPUT_TYPES.TEXT,
  validation: string()
    .trim()
    .transform((value) => value || undefined)
    .notRequired()
    .default(() => undefined)
    .when(
      [DRIVER_FIELD().name, BRIDGE_SWITCH.name],
      (driver, bridgeSwitch, schema) => {
        if (driver === dummy || (driver !== custom && bridgeSwitch)) {
          return schema.required()
        }

        return driver === custom && bridgeSwitch ? schema : schema.strip()
      }
    ),
  grid: { md: 6 },
}

/** @type {Field} Bridge switch linux field */
const PHYDEV_SWITCH = {
  name: 'PHYDEV_SWITCH',
  label: T.PhysicalDeviceSwitch,
  tooltip: T.PhysicalDeviceSwitchConcept,
  dependOf: DRIVER_FIELD().name,
  htmlType: (driver) =>
    !OPTIONAL_PHYDEV_DRIVERS.includes(driver) && INPUT_TYPES.HIDDEN,
  type: INPUT_TYPES.SWITCH,
  validation: boolean().default(() => false),
  grid: { md: 12 },
}

/** @type {Field} Physical device field */
const PHYDEV_FIELD = {
  name: 'PHYDEV',
  label: T.PhysicalDevice,
  tooltip: T.PhysicalDeviceConcept,
  dependOf: [PHYDEV_SWITCH.name, DRIVER_FIELD().name],
  htmlType: ([phyDevSwitch, driver] = []) =>
    (!PHYDEV_DRIVERS.includes(driver) ||
      (OPTIONAL_PHYDEV_DRIVERS.includes(driver) && phyDevSwitch)) &&
    INPUT_TYPES.HIDDEN,
  type: INPUT_TYPES.TEXT,
  validation: string()
    .trim()
    .default(() => undefined)
    .when([DRIVER_FIELD().name, PHYDEV_SWITCH.name], {
      is: (driver, phyDevSwitch) =>
        REQUIRED_PHYDEV_DRIVERS.includes(driver) ||
        (OPTIONAL_PHYDEV_DRIVERS.includes(driver) && !phyDevSwitch),
      then: (schema) => schema.required(),
      otherwise: (schema) => schema.strip(),
    }),
  grid: { md: 12 },
}

/** @type {Field} VLAN tagged switch linux field */
const VLAN_TAGGED_ID_SWITCH = {
  name: 'VLAN_TAGGED_ID_SWITCH',
  label: T.VLANTaggedSwitch,
  tooltip: T.VLANTaggedSwitchConcept,
  dependOf: DRIVER_FIELD().name,
  htmlType: (driver) =>
    ![bridge, fw, ovswitch].includes(driver) && INPUT_TYPES.HIDDEN,
  type: INPUT_TYPES.SWITCH,
  validation: boolean().default(() => false),
  grid: { md: 12 },
}

/** @type {Field} VLAN tagged linux field */
const VLAN_TAGGED_ID = {
  name: 'VLAN_TAGGED_ID',
  label: T.VLANTagged,
  tooltip: [T.VLANTaggedConcept],
  type: INPUT_TYPES.AUTOCOMPLETE,
  multiple: true,
  dependOf: [DRIVER_FIELD().name, VLAN_TAGGED_ID_SWITCH.name],
  htmlType: ([driver, vlanTaggedSwitch] = []) =>
    (!vlanTaggedSwitch || ![bridge, fw, ovswitch].includes(driver)) &&
    INPUT_TYPES.HIDDEN,
  validation: array(string().trim())
    .transform(normalizeVlanTaggedIds)
    .default(() => undefined)
    .when([DRIVER_FIELD().name, VLAN_TAGGED_ID_SWITCH.name], {
      is: (driver, vlanTaggedSwitch) =>
        [bridge, fw, ovswitch].includes(driver) && vlanTaggedSwitch,
      then: (schema) =>
        schema.required().afterSubmit((value, { context }) => value.join(',')),
      otherwise: (schema) => schema.strip(),
    }),
  grid: { md: 12 },
  fieldProps: {
    freeSolo: true,
    autoSelect: true,
    parseFreeSoloValue: parseVlanTaggedIds,
  },
}

/**
 * @type {Field} Enable DPDK
 *
 * BRIDGE_TYPE is an attribute that will be generated by the core when creating a vnet but, if the user wants to enable DPDK, the BRIDGE_TYPE will be send to the core in order to override the value.
 * BRIDGE_TYPE will be 'openvswitch_dpdk' when the user selects VN_MAD=ovswitch or VN_MAD=ovswitch_vxlan and DPDK is enabled.
 */
const ENABLE_DPDK = {
  name: 'ENABLE_DPDK',
  label: T.DPDK,
  tooltip: T.DPDKConcept,
  type: INPUT_TYPES.SWITCH,
  dependOf: DRIVER_FIELD().name,
  htmlType: (driver) => ![ovswitch].includes(driver) && INPUT_TYPES.HIDDEN,
  validation: boolean(),
  grid: { md: 12 },
}

/** @type {Field} Filter MAC spoofing field */
const FILTER_MAC_SPOOFING_FIELD = {
  name: 'FILTER_MAC_SPOOFING',
  label: T.MacSpoofingFilter,
  type: INPUT_TYPES.SWITCH,
  dependOf: DRIVER_FIELD().name,
  htmlType: (driver) =>
    !SPOOFING_FILTER_DRIVERS.includes(driver) && INPUT_TYPES.HIDDEN,
  validation: boolean()
    .yesOrNo()
    .afterSubmit((value, { context }) =>
      SPOOFING_FILTER_DRIVERS.includes(context?.extra?.VN_MAD)
        ? value
          ? 'YES'
          : 'NO'
        : undefined
    ),
  grid: { md: 12 },
}

/** @type {Field} Filter IP spoofing field */
const FILTER_IP_SPOOFING_FIELD = {
  name: 'FILTER_IP_SPOOFING',
  label: T.IpSpoofingFilter,
  type: INPUT_TYPES.SWITCH,
  dependOf: DRIVER_FIELD().name,
  htmlType: (driver) =>
    !SPOOFING_FILTER_DRIVERS.includes(driver) && INPUT_TYPES.HIDDEN,
  validation: boolean()
    .yesOrNo()
    .afterSubmit((value, { context }) =>
      SPOOFING_FILTER_DRIVERS.includes(context?.extra?.VN_MAD)
        ? value
          ? 'YES'
          : 'NO'
        : undefined
    ),
  grid: { md: 12 },
}

/** @type {Field} MTU field */
const MTU_FIELD = {
  name: 'MTU',
  label: T.MTU,
  tooltip: T.MTUConcept,
  dependOf: DRIVER_FIELD().name,
  htmlType: (driver) =>
    ![dot1Q, vxlan, ovswitch, openVSwitchVXLAN].includes(driver) &&
    INPUT_TYPES.HIDDEN,
  type: INPUT_TYPES.TEXT,
  validation: string()
    .trim()
    .default(() => undefined)
    .afterSubmit((value, { context }) =>
      [dot1Q, vxlan, ovswitch, openVSwitchVXLAN].includes(
        context?.extra?.VN_MAD
      )
        ? value
        : undefined
    ),
}

const AUTOMATIC_VLAN_FIELD = (isUpdate = false, isVnet = false) => ({
  name: 'AUTOMATIC_VLAN_ID',
  label: T.AutomaticVlanId,
  type: INPUT_TYPES.SWITCH,
  dependOf: DRIVER_FIELD().name,
  htmlType: (driver) =>
    ![dot1Q, vxlan, ovswitch, openVSwitchVXLAN].includes(driver) &&
    INPUT_TYPES.HIDDEN,
  validation: boolean()
    .yesOrNo()
    .default(() => false)
    .when(DRIVER_FIELD().name, {
      is: (driver) =>
        driver !== undefined &&
        ![dot1Q, vxlan, ovswitch, openVSwitchVXLAN].includes(driver),
      then: (schema) => schema.strip(),
    }),
  ...(isUpdate && isVnet && { fieldProps: { disabled: true } }),
  grid: { md: 12 },
})

/** @type {Field} VLAN ID field */
const VLAN_ID_FIELD = ({ isInstantiate = false, isVnet = false }) => ({
  name: 'VLAN_ID',
  label: T.VlanId,
  type: INPUT_TYPES.TEXT,
  dependOf: [DRIVER_FIELD().name, AUTOMATIC_VLAN_FIELD().name],
  htmlType: ([driver, automatic] = []) =>
    (automatic ||
      ![dot1Q, vxlan, ovswitch, openVSwitchVXLAN].includes(driver)) &&
    INPUT_TYPES.HIDDEN,
  validation: string()
    .trim()
    .default(() => undefined)
    .when([DRIVER_FIELD().name, AUTOMATIC_VLAN_FIELD().name], {
      is: (driver, automatic) =>
        (isInstantiate || isVnet) &&
        [dot1Q, vxlan].includes(driver) &&
        (automatic === 'NO' || !automatic),
      then: (schema) => schema.required(),
      otherwise: (schema) =>
        schema
          .nullable()
          .notRequired()
          .afterSubmit((value) =>
            value === null || value === '' ? undefined : value
          ),
    }),
  grid: { sm: 6 },
})

/** @type {Field} Configure SR-IOV network switch field */
const SRIOV_SWITCH = {
  name: 'SRIOV_SWITCH',
  label: T.Sriov,
  type: INPUT_TYPES.SWITCH,
  validation: boolean().default(() => false),
  grid: { md: 12 },
}

/** @type {Field} SPOOFCHK mode field */
const SPOOFCHK_FIELD = {
  name: 'SPOOFCHK',
  label: T.SpoofCheck,
  tooltip: T.SpoofCheckConcept,
  type: INPUT_TYPES.AUTOCOMPLETE,
  optionsOnly: true,
  dependOf: SRIOV_SWITCH.name,
  htmlType: (sriovSwitch) => !sriovSwitch && INPUT_TYPES.HIDDEN,
  values: arrayToOptions(Object.keys(SRIOV_OPTIONS), {
    addEmpty: false,
    getText: (type) => type,
    getValue: (type) => SRIOV_OPTIONS[type],
  }),
  validation: string()
    .trim()
    .notRequired()
    .default(() => undefined)
    .when(SRIOV_SWITCH.name, {
      is: (sriovSwitch) => sriovSwitch === false,
      then: (schema) => schema.strip(),
    })
    .afterSubmit((spoofCheck) => spoofCheck ?? undefined),
  grid: { md: 6 },
}

/** @type {Field} TRUST mode field */
const TRUST_FIELD = {
  name: 'TRUST',
  label: T.TrustCheck,
  tooltip: T.TrustCheckConcept,
  type: INPUT_TYPES.AUTOCOMPLETE,
  optionsOnly: true,
  dependOf: SRIOV_SWITCH.name,
  htmlType: (sriovSwitch) => !sriovSwitch && INPUT_TYPES.HIDDEN,
  values: arrayToOptions(Object.keys(SRIOV_OPTIONS), {
    addEmpty: false,
    getText: (type) => type,
    getValue: (type) => SRIOV_OPTIONS[type],
  }),
  validation: string()
    .trim()
    .notRequired()
    .default(() => undefined)
    .when(SRIOV_SWITCH.name, {
      is: (sriovSwitch) => sriovSwitch === false,
      then: (schema) => schema.strip(),
    })
    .afterSubmit((trust) => trust ?? undefined),
  grid: { md: 6 },
}

/** @type {Field} Q-in-Q network switch linux field */
const Q_IN_Q_SWITCH = {
  name: 'Q_IN_Q_SWITCH',
  label: T.QinQ,
  dependOf: DRIVER_FIELD().name,
  htmlType: (driver) =>
    ![dot1Q, ovswitch].includes(driver) && INPUT_TYPES.HIDDEN,
  type: INPUT_TYPES.SWITCH,
  validation: boolean().default(() => false),
  grid: { md: 12 },
}

/** @type {Field} CVLANS field */
const CVLANS = {
  name: 'CVLANS',
  label: T.CVLANS,
  tooltip: [T.CVLANSConcept],
  type: INPUT_TYPES.AUTOCOMPLETE,
  multiple: true,
  dependOf: [DRIVER_FIELD().name, Q_IN_Q_SWITCH.name],
  htmlType: ([driver, QInQSwitch] = []) =>
    (!QInQSwitch || ![dot1Q, ovswitch].includes(driver)) && INPUT_TYPES.HIDDEN,
  validation: array(string().trim())
    .default(() => undefined)
    .when([DRIVER_FIELD().name, Q_IN_Q_SWITCH.name], {
      is: (driver, qinqSwitch) =>
        [dot1Q, ovswitch].includes(driver) && qinqSwitch,
      then: (schema) =>
        schema.required().afterSubmit((value, { context }) => value.join(',')),
      otherwise: (schema) => schema.strip(),
    }),
  grid: { md: 12 },
  fieldProps: { freeSolo: true },
}

/** @type {Field} VXLAN tunnel endpoint field */
const QINQ_TYPE = {
  name: 'QINQ_TYPE',
  label: T.QinQType,
  tooltip: T.QinQTypeConcept,
  type: INPUT_TYPES.AUTOCOMPLETE,
  optionsOnly: true,
  dependOf: [DRIVER_FIELD().name, Q_IN_Q_SWITCH.name],
  htmlType: ([driver, QInQSwitch] = []) =>
    (!QInQSwitch || ![ovswitch].includes(driver)) && INPUT_TYPES.HIDDEN,
  values: arrayToOptions(['802.1ad', '802.1q']),
  validation: string()
    .trim()
    .notRequired()
    .default(() => undefined)
    .when([DRIVER_FIELD().name, Q_IN_Q_SWITCH.name], {
      is: (driver, qinqSwitch) => [ovswitch].includes(driver) && qinqSwitch,
      then: (schema) => schema.required(),
      otherwise: (schema) => schema.strip(),
    }),
}

/** @type {Field} Automatic Outer VLAN field */
const AUTOMATIC_OUTER_VLAN_ID_FIELD = {
  name: 'AUTOMATIC_OUTER_VLAN_ID',
  label: T.AutomaticOuterVlanId,
  type: INPUT_TYPES.SWITCH,
  dependOf: DRIVER_FIELD().name,
  htmlType: (driver) =>
    ![openVSwitchVXLAN].includes(driver) && INPUT_TYPES.HIDDEN,
  validation: lazy((_, { context }) =>
    boolean()
      .yesOrNo()
      .default(() => context?.AUTOMATIC_OUTER_VLAN_ID === '1')
      .when(DRIVER_FIELD().name, {
        is: (driver) => ![openVSwitchVXLAN].includes(driver),
        then: (schema) => schema.strip(),
      })
  ),
  grid: (self) => (self ? { md: 12 } : { sm: 6 }),
}

/** @type {Field} Outer VLAN ID field */
const OUTER_VLAN_ID_FIELD = {
  name: 'OUTER_VLAN_ID',
  label: T.OuterVlanId,
  type: INPUT_TYPES.TEXT,
  dependOf: [AUTOMATIC_OUTER_VLAN_ID_FIELD.name, DRIVER_FIELD().name],
  htmlType: ([automatic, driver] = []) =>
    (automatic || ![openVSwitchVXLAN].includes(driver)) && INPUT_TYPES.HIDDEN,
  validation: string()
    .trim()
    .default(() => undefined)
    .when([DRIVER_FIELD().name, AUTOMATIC_OUTER_VLAN_ID_FIELD.name], {
      is: (driver, automatic) =>
        [openVSwitchVXLAN].includes(driver) &&
        (automatic === 'NO' || !automatic),
      then: (schema) => schema.required(),
      otherwise: (schema) => schema.strip(),
    }),
  grid: { sm: 6 },
}

/** @type {Field} VXLAN mode field */
const VXLAN_MODE_FIELD = {
  name: 'VXLAN_MODE',
  label: T.VxlanMode,
  tooltip: T.VxlanModeConcept,
  type: INPUT_TYPES.AUTOCOMPLETE,
  optionsOnly: true,
  dependOf: DRIVER_FIELD().name,
  htmlType: (driver) => ![vxlan].includes(driver) && INPUT_TYPES.HIDDEN,
  values: arrayToOptions(['evpn', 'multicast']),
  validation: string()
    .trim()
    .default(() => undefined)
    .when(DRIVER_FIELD().name, {
      is: (driver) => ![vxlan].includes(driver),
      then: (schema) => schema.strip(),
    }),
}

/** @type {Field} VXLAN tunnel endpoint field */
const VXLAN_TEP_FIELD = {
  name: 'VXLAN_TEP',
  label: T.VxlanTunnelEndpoint,
  tooltip: T.VxlanTunnelEndpointConcept,
  type: INPUT_TYPES.AUTOCOMPLETE,
  optionsOnly: true,
  dependOf: [DRIVER_FIELD().name, VXLAN_MODE_FIELD.name],
  htmlType: ([driver, mode] = []) =>
    (mode !== 'evpn' || ![vxlan].includes(driver)) && INPUT_TYPES.HIDDEN,
  values: arrayToOptions(['dev', 'local_ip']),
  validation: string()
    .trim()
    .default(() => undefined)
    .when([DRIVER_FIELD().name, VXLAN_MODE_FIELD.name], {
      is: (driver, mode) => ![vxlan].includes(driver) || mode !== 'evpn',
      then: (schema) => schema.strip(),
    }),
}

/** @type {Field} VXLAN multicast field */
const VXLAN_MC_FIELD = {
  name: 'VXLAN_MC',
  label: T.VxlanMulticast,
  tooltip: T.VxlanMulticastConcept,
  type: INPUT_TYPES.TEXT,
  dependOf: [DRIVER_FIELD().name, VXLAN_MODE_FIELD.name],
  htmlType: ([driver, mode] = []) =>
    (mode !== 'multicast' || ![vxlan].includes(driver)) && INPUT_TYPES.HIDDEN,
  values: arrayToOptions(['dev', 'local_ip']),
  validation: string()
    .trim()
    .default(() => undefined)
    .when([DRIVER_FIELD().name, VXLAN_MODE_FIELD.name], {
      is: (driver, mode) => ![vxlan].includes(driver) || mode !== 'multicast',
      then: (schema) => schema.strip(),
    }),
}

const IP_LINK_CONF_FIELD = {
  name: 'IP_LINK_CONF',
  label: T.IPLinkConf,
  tooltip: [T.IPLinkConfConcept],
  type: INPUT_TYPES.AUTOCOMPLETE,
  multiple: true,
  dependOf: DRIVER_FIELD().name,
  htmlType: (driver) => ![vxlan].includes(driver) && INPUT_TYPES.HIDDEN,
  validation: array(string().trim())
    .default(() => undefined)
    .afterSubmit((value, { context }) =>
      [vxlan].includes(context?.extra?.VN_MAD) ? value?.join(',') : undefined
    ),
  grid: { md: 12 },
  fieldProps: { freeSolo: true },
}

/**
 * @param {object} oneConfig - Open Nebula configuration
 * @param {boolean} adminGroup - If the user belongs to oneadmin group
 * @param {boolean} isUpdate - User is updating vnet/template
 * @param {boolean} isInstantiate - User is instantiating a template
 * @param {boolean} isVnet - User is creating/updating vnet
 * @returns {Array} Fields
 */
const FIELDS = (oneConfig, adminGroup, isUpdate, isInstantiate, isVnet) =>
  disableFields(
    [
      DRIVER_FIELD(oneConfig),
      CUSTOM_DRIVER_FIELD(),

      PHYDEV_SWITCH,
      PHYDEV_FIELD,
      BRIDGE_SWITCH,
      BRIDGE_FIELD,
      VLAN_TAGGED_ID_SWITCH,
      VLAN_TAGGED_ID,

      ENABLE_DPDK,

      FILTER_MAC_SPOOFING_FIELD,
      FILTER_IP_SPOOFING_FIELD,

      AUTOMATIC_VLAN_FIELD(isUpdate, isVnet),
      VLAN_ID_FIELD({ isInstantiate, isVnet }),
      AUTOMATIC_OUTER_VLAN_ID_FIELD,
      OUTER_VLAN_ID_FIELD,

      MTU_FIELD,
      VXLAN_MODE_FIELD,
      VXLAN_TEP_FIELD,
      VXLAN_MC_FIELD,

      Q_IN_Q_SWITCH,
      CVLANS,
      QINQ_TYPE,

      IP_LINK_CONF_FIELD,

      SRIOV_SWITCH,
      SPOOFCHK_FIELD,
      TRUST_FIELD,
    ],
    '',
    oneConfig,
    adminGroup,
    RESTRICTED_ATTRIBUTES_TYPE.VNET
  )

/**
 * @param {object} oneConfig - Open Nebula configuration
 * @param {boolean} adminGroup - If the user belongs to oneadmin group
 * @param {boolean} isInstantiate - User is instantiating vnet/template
 * @param {boolean} isVnet - User is creating a vnet
 * @returns {Array} Fields
 */
const FIELDS_INSTANTIATE = (oneConfig, adminGroup, isInstantiate, isVnet) =>
  disableFields(
    [
      DRIVER_FIELD(oneConfig, isInstantiate),
      CUSTOM_DRIVER_FIELD(isInstantiate),

      AUTOMATIC_VLAN_FIELD(),
      VLAN_ID_FIELD({ isInstantiate, isVnet }),
      AUTOMATIC_OUTER_VLAN_ID_FIELD,
      OUTER_VLAN_ID_FIELD,

      VLAN_TAGGED_ID_SWITCH,
      VLAN_TAGGED_ID,

      Q_IN_Q_SWITCH,
      CVLANS,
      QINQ_TYPE,
    ],
    '',
    oneConfig,
    adminGroup,
    RESTRICTED_ATTRIBUTES_TYPE.VNET
  )

/**
 * Schema for vnet template and vnet creation form.
 *
 * @param {object} oneConfig - Open Nebula configuration
 * @param {boolean} adminGroup - If the user belongs to oneadmin group
 * @param {boolean} isVnet - If the user is creating a vnet
 * @returns {object} Schema
 */
const SCHEMA = (oneConfig, adminGroup, isVnet) =>
  getObjectSchemaFromFields(FIELDS(oneConfig, adminGroup, false, isVnet))

/**
 * Schema for vnet template instantiate from.
 *
 * @param {object} oneConfig - Open Nebula configuration
 * @param {boolean} adminGroup - If the user belongs to oneadmin group
 * @returns {object} Schema
 */
const SCHEMA_INSTANTIATE = (oneConfig, adminGroup) =>
  getObjectSchemaFromFields(
    FIELDS_INSTANTIATE(oneConfig, adminGroup, true, false)
  )

export { FIELDS, FIELDS_INSTANTIATE, SCHEMA, SCHEMA_INSTANTIATE }
