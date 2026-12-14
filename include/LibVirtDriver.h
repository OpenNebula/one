/* -------------------------------------------------------------------------- */
/* Copyright 2002-2026, OpenNebula Project, OpenNebula Systems                */
/*                                                                            */
/* Licensed under the Apache License, Version 2.0 (the "License"); you may    */
/* not use this file except in compliance with the License. You may obtain    */
/* a copy of the License at                                                   */
/*                                                                            */
/* http://www.apache.org/licenses/LICENSE-2.0                                 */
/*                                                                            */
/* Unless required by applicable law or agreed to in writing, software        */
/* distributed under the License is distributed on an "AS IS" BASIS,          */
/* WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.   */
/* See the License for the specific language governing permissions and        */
/* limitations under the License.                                             */
/* -------------------------------------------------------------------------- */

#ifndef LIBVIRT_DRIVER_H_
#define LIBVIRT_DRIVER_H_

#include <map>
#include <string>
#include "VirtualMachineManagerDriver.h"

class LibVirtDriver : public VirtualMachineManagerDriver
{
public:

    LibVirtDriver(const std::string& mad_location,
                  const std::map<std::string, std::string, std::less<>> &attrs,
                  const std::string& emu)
        : VirtualMachineManagerDriver(mad_location, attrs), emulator(emu)
    {}

    int validate_raw(const std::string& raw_section,
                     std::string& error) const override;

    /**
     *  Validates driver specific attributes in VM Template
     *    @param tmpl Virtual Machine Template
     *    @param error description on error
     *    @return 0 on success
     */
    int validate_template(const VirtualMachine* vm, int hid, int cluster_id,
                          std::string& error) const override;

    using VirtualMachineManagerDriver::get_default;

private:
    std::string pci_switch_layout(const VirtualMachine& vm, const Host * host,
                                  const Cluster * cluster, HostShareCapacity& sr,
                                  std::ostream& xml) const;

    static constexpr int CEPH_DEFAULT_PORT = 6789;

    static constexpr int GLUSTER_DEFAULT_PORT = 24007;

    static constexpr int ISCSI_DEFAULT_PORT = 3260;

    static constexpr int Q35_ROOT_DEFAULT_PORTS = 16;

    static constexpr auto XML_DOMAIN_RNG_PATH = "/schemas/libvirt/domain.rng";

    static constexpr uint32_t POLICY_DEBUG_DISALLOWED = (1u << 0);

    static constexpr uint32_t POLICY_KEY_SHARING_DISALLOWED = (1u << 1);

    static constexpr uint32_t POLICY_SEV_ES_REQUIRED = (1u << 2);

    int deployment_description(const VirtualMachine * vm,
                               const std::string& fn) const override
    {
        int   rc = -1;

        if (emulator == "kvm" || emulator == "qemu" )
        {
            rc = deployment_description_kvm(vm, fn);
        }

        return rc;
    }

    int deployment_description_kvm(const VirtualMachine * v,
                                   const std::string& f) const;

    const std::string emulator;
};

#endif /*LIBVIRT_DRIVER_H_*/

