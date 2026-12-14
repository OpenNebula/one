/* ------------------------------------------------------------------------*/
/* Copyright 2002-2026, OpenNebula Project, OpenNebula Systems             */
/*                                                                         */
/* Licensed under the Apache License, Version 2.0 (the "License"); you may */
/* not use this file except in compliance with the License. You may obtain */
/* a copy of the License at                                                */
/*                                                                         */
/* http://www.apache.org/licenses/LICENSE-2.0                              */
/*                                                                         */
/* Unless required by applicable law or agreed to in writing, software     */
/* distributed under the License is distributed on an "AS IS" BASIS,       */
/* WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.*/
/* See the License for the specific language governing permissions and     */
/* limitations under the License.                                          */
/* ------------------------------------------------------------------------*/

#include <limits.h>

#include <algorithm>
#include <iostream>
#include <sstream>
#include <stdexcept>
#include <iomanip>
#include <set>
#include <map>

#include <math.h>

#include "HostSharePCI.h"
#include "Host.h"
#include "HostShare.h"
#include "Nebula.h"

using namespace std;

/* ************************************************************************ */
/* HostSharePCI                                                             */
/* ************************************************************************ */

HostSharePCI::HostSharePCI(const HostSharePCI& src)
    : Template(src)
{
    for (const auto& pci : src.pci_devices)
    {
        pci_devices.insert({pci.first, new PCIDevice(*pci.second)});
    }
}

/* ------------------------------------------------------------------------*/
/* ------------------------------------------------------------------------*/

int HostSharePCI::from_xml_node(const xmlNodePtr node)
{
    int rc = Template::from_xml_node(node);

    if (rc != 0)
    {
        return -1;
    }

    init();

    return 0;
}

/* ------------------------------------------------------------------------*/
/* ------------------------------------------------------------------------*/

void HostSharePCI::init()
{
    vector<VectorAttribute *> devices;

    int num_devs = get("PCI", devices);

    for (int i=0; i < num_devs; i++)
    {
        PCIDevice * pcidev = new PCIDevice(devices[i]);

        pci_devices.insert(make_pair(pcidev->address, pcidev));
    }
}

/* -------------------------------------------------------------------------- */
/*  Function to test PCI availability at the host                             */
/* -------------------------------------------------------------------------- */

static bool is_allocatable(const auto* pci)
{
    // Older probes may omit PASSTHROUGH.
    return pci->vmid == -1 &&
           pci->attrs->vector_value("PASSTHROUGH") != "NO";
}

/* -------------------------------------------------------------------------- */

bool HostSharePCI::test_by_addr(const string& short_addr, map<string, string>& groups,
        const string& label) const
{
    for (auto jt = pci_devices.begin(); jt != pci_devices.end(); jt++)
    {
        PCIDevice * pci = jt->second;

        if (pci->attrs->vector_value("SHORT_ADDRESS") != short_addr)
        {
            continue;
        }

        if (!is_allocatable(pci))
        {
            return false;
        }

        if (label.empty())
        {
            return true;
        }

        const auto& physical_switch = pci->attrs->vector_value("PCIE_SWITCH");

        if (physical_switch.empty())
        {
            return false;
        }

        // The first device sets the physical switch for the group.
        auto [it, inserted] = groups.try_emplace(label, physical_switch);

        return inserted || it->second == physical_switch;
    }

    return false;
}

/* -------------------------------------------------------------------------- */

bool HostSharePCI::test_by_pf(const VectorAttribute *device,
                              std::set<string>& assigned) const
{
    string pf_address       = device->vector_value("PF_ADDRESS");
    const string& pf_ifname = device->vector_value("PF_IFNAME");

    if (!pf_ifname.empty())
    {
        pf_address.clear();

        for (const auto& it : pci_devices)
        {
            PCIDevice * pci = it.second;

            if (pci->attrs->vector_value("IFNAME") == pf_ifname &&
                pci->attrs->vector_value("SRIOV") == "pf")
            {
                pf_address = pci->address;

                break;
            }
        }
    }
    else
    {
        auto it = pci_devices.find(pf_address);

        if (it == pci_devices.end() ||
            it->second->attrs->vector_value("SRIOV") != "pf")
        {
            return false;
        }
    }

    if (pf_address.empty())
    {
        return false;
    }

    for (const auto& it : pci_devices)
    {
        PCIDevice * pci   = it.second;
        string short_addr = pci->attrs->vector_value("SHORT_ADDRESS");

        if (pci->attrs->vector_value("SRIOV") == "vf" &&
            pci->attrs->vector_value("PF_ADDRESS") == pf_address &&
            pci->vmid == -1 &&
            assigned.find(short_addr) == assigned.end())
        {
            assigned.insert(short_addr);

            return true;
        }
    }

    return false;
}

/* -------------------------------------------------------------------------- */

bool HostSharePCI::test_by_name(const VectorAttribute *device, std::set<string>& assigned) const
{
    unsigned int vendor_id, device_id, class_id;

    int vendor_rc = get_pci_value("VENDOR", device, vendor_id);
    int device_rc = get_pci_value("DEVICE", device, device_id);
    int class_rc  = get_pci_value("CLASS", device, class_id);

    if (vendor_rc <= 0 && device_rc <= 0 && class_rc <= 0)
    {
        return false;
    }

    for (auto jt = pci_devices.begin(); jt != pci_devices.end(); jt++)
    {
        PCIDevice * pci = jt->second;

        string short_addr = pci->attrs->vector_value("SHORT_ADDRESS");

        if ((class_rc  == 0 || pci->class_id  == class_id)  &&
            (vendor_rc == 0 || pci->vendor_id == vendor_id) &&
            (device_rc == 0 || pci->device_id == device_id) &&
            is_allocatable(pci) &&
            assigned.find(short_addr) == assigned.end())
        {
            assigned.insert(short_addr);

            return true;
        }
    }

    return false;
}

/* -------------------------------------------------------------------------- */

std::set<string> HostSharePCI::switch_labels(std::span<const VectorAttribute * const> devices)
{
    std::set<string> seen;
    std::set<string> shared;

    for (const auto* device : devices)
    {
        const auto& label = device->vector_value("SWITCH");

        if (!label.empty() && !seen.insert(label).second)
        {
            shared.insert(label);
        }
    }

    return shared;
}

/* -------------------------------------------------------------------------- */

bool HostSharePCI::test(const vector<VectorAttribute *> &devs) const
{
    const auto labels   = switch_labels(devs);
    const bool switched = !labels.empty();

    std::set<string> assigned;

    std::set<const VectorAttribute *> tested;

    map<string, string> groups;

    // Check SWITCH requests first so PF and vendor selectors cannot take their devices.
    if (switched)
    {
        for (const auto * device : devs)
        {
            if (device->vector_value("ROOT") == "dedicated")
            {
                return false;
            }

            const auto& label = device->vector_value("SWITCH");

            if (!labels.contains(label))
            {
                continue;
            }

            const auto& addr = device->vector_value("SHORT_ADDRESS");

            if (addr.empty() || !assigned.insert(addr).second ||
                !test_by_addr(addr, groups, label))
            {
                return false;
            }

            tested.insert(device);
        }
    }

    unsigned int vendor_id, device_id, class_id;

    // Test fixed "SHORT_ADDRESS" requests before selecting any VFs by PF.
    for (const auto& device : devs)
    {
        const string& pf_ifname  = device->vector_value("PF_IFNAME");
        const string& pf_address = device->vector_value("PF_ADDRESS");

        string saddr = device->vector_value("SHORT_ADDRESS");

        // Skip requests handled by the SWITCH pass and defer PF selectors to
        // the next pass.
        if (tested.contains(device) || !pf_ifname.empty() || !pf_address.empty())
        {
            continue;
        }

        // Be aware of special case after migration, when
        // !short_addr.empty() and at least one of vendor/device/class is set
        if (saddr.empty() ||
            get_pci_value("VENDOR", device, vendor_id) > 0 ||
            get_pci_value("DEVICE", device, device_id) > 0 ||
            get_pci_value("CLASS", device, class_id) > 0)
        {
            continue;
        }

        if (!assigned.insert(saddr).second || !test_by_addr(saddr, groups))
        {
            return false;
        }

        tested.insert(device);
    }

    // Test "PF_IFNAME/PF_ADDRESS" requests using the remaining free VFs.
    for (const auto& device : devs)
    {
        if (tested.find(device) != tested.end())
        {
            continue;
        }

        if (device->vector_value("PF_IFNAME").empty() &&
            device->vector_value("PF_ADDRESS").empty())
        {
            continue;
        }

        if (!test_by_pf(device, assigned))
        {
            return false;
        }

        tested.insert(device);
    }

    // Test for "VENDOR/DEVICE/CLASS" selection use any remaining free device
    for (const auto& device : devs)
    {
        if (tested.find(device) != tested.end())
        {
            continue;
        }

        if (!test_by_name(device, assigned))
        {
            return false;
        }
    }

    return true;
}

/* -------------------------------------------------------------------------- */
/*  Function to assign host PCI devices to a VM                               */
/* -------------------------------------------------------------------------- */
static void pci_attribute(VectorAttribute *device, const VectorAttribute *attrs,
                          bool set_prev, const std::string& vprofile)
{
    static vector<string> cp_attr = {"DOMAIN", "BUS", "SLOT", "FUNCTION", "ADDRESS",
                                     "SHORT_ADDRESS", "VENDOR", "DEVICE", "CLASS"};

    static vector<string> cp_check_attr = {"NUMA_NODE", "UUID", "MDEV_MODE"};

    //Save previous address for migrations, clear on revert - failed migration
    if (set_prev)
    {
        string address = device->vector_value("ADDRESS");

        if (!address.empty())
        {
            device->replace("PREV_ADDRESS", address);
        }
    }
    else
    {
        device->remove("PREV_ADDRESS");
    }

    //Set PCI device attributes
    for (const auto& attr : cp_attr)
    {
        device->replace(attr, attrs->vector_value(attr));
    }

    //Set Optional PCI attributes
    for (const auto& attr : cp_check_attr)
    {
        string vvalue = attrs->vector_value(attr);

        if (!vvalue.empty())
        {
            device->replace(attr, vvalue);
        }
    }

    //Set VGPU profile for NVIDIA devices
    // PROFILE availability: vGPU profiles are daynamically updated by the NVIDIA
    // driver. Monitoring values for profiles may not be up-to-date at this point
    if (!vprofile.empty())
    {
        unsigned int vendor_id;
        unsigned int class_id;

        HostSharePCI::get_pci_value("VENDOR", attrs, vendor_id);
        HostSharePCI::get_pci_value("CLASS", attrs, class_id);

        // NVIDIA Corporation && 3D controller
        if ((vendor_id == 0x10de) && (class_id == 0x0302))
        {
            const std::string& dev_profile = device->vector_value("PROFILE");

            if (dev_profile.empty())
            {
                device->replace("PROFILE", vprofile);
            }
        }
    }
}

/* -------------------------------------------------------------------------- */

// VMs with a shared switch receive guest addresses during topology generation.
static bool reserve_device(VectorAttribute *device,
        auto *pci,
        std::map<unsigned int, std::set<unsigned int>>& palloc,
        const HostShareCapacity &sr,
        bool switched)
{
    pci_attribute(device, pci->attrs, !switched, sr.vgpu_profile);

    if (!switched &&
            HostSharePCI::set_pci_address(device, palloc, sr.is_q35, sr.nodes) == -1)
    {
        return false;
    }

    pci->vmid = sr.vmid;
    pci->attrs->replace("VMID", sr.vmid);

    return true;
}

/* -------------------------------------------------------------------------- */

bool HostSharePCI::add_by_addr(VectorAttribute *device, const string& short_addr,
                               std::map<unsigned int, std::set<unsigned int>>& palloc,
                               HostShareCapacity &sr, bool switched)
{
    for (auto jt = pci_devices.begin(); jt != pci_devices.end(); jt++)
    {
        PCIDevice * pci = jt->second;

        if (pci->attrs->vector_value("SHORT_ADDRESS") != short_addr)
        {
            continue;
        }

        if (!is_allocatable(pci))
        {
            return false;
        }

        return reserve_device(device, pci, palloc, sr, switched);
    }

    return false;
}

/* -------------------------------------------------------------------------- */

bool HostSharePCI::add_by_pf(VectorAttribute *device,
                             std::map<unsigned int, std::set<unsigned int>>& palloc,
                             HostShareCapacity &sr, bool switched)
{
    string pf_address       = device->vector_value("PF_ADDRESS");
    const string& pf_ifname = device->vector_value("PF_IFNAME");

    if (!pf_ifname.empty())
    {
        pf_address.clear();

        for (const auto& it : pci_devices)
        {
            PCIDevice * pci = it.second;

            if (pci->attrs->vector_value("IFNAME") == pf_ifname &&
                pci->attrs->vector_value("SRIOV") == "pf")
            {
                pf_address = pci->address;

                break;
            }
        }
    }
    else
    {
        auto it = pci_devices.find(pf_address);

        if (it == pci_devices.end() ||
            it->second->attrs->vector_value("SRIOV") != "pf")
        {
            return false;
        }
    }

    if (pf_address.empty())
    {
        return false;
    }

    for (auto jt = pci_devices.begin(); jt != pci_devices.end(); jt++)
    {
        PCIDevice * pci = jt->second;

        if (pci->attrs->vector_value("SRIOV") != "vf" ||
            pci->attrs->vector_value("PF_ADDRESS") != pf_address ||
            pci->vmid != -1)
        {
            continue;
        }

        return reserve_device(device, pci, palloc, sr, switched);
    }

    return false;
}

/* -------------------------------------------------------------------------- */

bool HostSharePCI::add_by_name(VectorAttribute *device,
                               std::map<unsigned int, std::set<unsigned int>>& palloc,
                               HostShareCapacity &sr, bool switched)
{
    unsigned int vendor_id, device_id, class_id;

    int vendor_rc = get_pci_value("VENDOR", device, vendor_id);
    int device_rc = get_pci_value("DEVICE", device, device_id);
    int class_rc  = get_pci_value("CLASS", device, class_id);

    if (vendor_rc <= 0 && device_rc <= 0 && class_rc <= 0)
    {
        return false;
    }

    for (auto jt = pci_devices.begin(); jt != pci_devices.end(); jt++)
    {
        PCIDevice * pci = jt->second;

        if ((class_rc  == 0 || pci->class_id  == class_id)  &&
            (vendor_rc == 0 || pci->vendor_id == vendor_id) &&
            (device_rc == 0 || pci->device_id == device_id) &&
            is_allocatable(pci))
        {
            return reserve_device(device, pci, palloc, sr, switched);
        }
    }

    return false;
}

/* -------------------------------------------------------------------------- */

bool HostSharePCI::add(HostShareCapacity &sr)
{
    std::set<VectorAttribute *> added;
    unsigned int vendor_id, device_id, class_id;

    const auto labels   = switch_labels(sr.pci);
    const bool switched = !labels.empty();

    vector<VectorAttribute *> &devs = sr.pci;

    std::map<unsigned int, std::set<unsigned int>> palloc;

    if (switched)
    {
        for (auto * device : devs)
        {
            device->remove("ADDRESS");
        }

        if (!test(devs))
        {
            return false;
        }

        for (auto * device : devs)
        {
            if (!labels.contains(device->vector_value("SWITCH")))
            {
                continue;
            }

            const string addr = device->vector_value("SHORT_ADDRESS");

            if (!add_by_addr(device, addr, palloc, sr, switched))
            {
                return false;
            }

            added.insert(device);
        }
    }

    // Reserve fixed "SHORT_ADDRESS" requests before selecting any VFs by PF.
    for (auto& device : devs)
    {
        const string& pf_ifname  = device->vector_value("PF_IFNAME");
        const string& pf_address = device->vector_value("PF_ADDRESS");

        string short_addr = device->vector_value("SHORT_ADDRESS");

        if (added.contains(device) || !pf_ifname.empty() || !pf_address.empty())
        {
            continue;
        }

        if (short_addr.empty() ||
            get_pci_value("VENDOR", device, vendor_id) > 0 ||
            get_pci_value("DEVICE", device, device_id) > 0 ||
            get_pci_value("CLASS", device, class_id) > 0)
        {
            continue;
        }

        if (!add_by_addr(device, short_addr, palloc, sr, switched))
        {
            return false;
        }

        added.insert(device);
    }

    // Reserve "PF_IFNAME/PF_ADDRESS" requests using the remaining free VFs.
    for (auto& device : devs)
    {
        if (added.find(device) != added.end())
        {
            continue;
        }

        if (device->vector_value("PF_IFNAME").empty() &&
            device->vector_value("PF_ADDRESS").empty())
        {
            continue;
        }

        if (!add_by_pf(device, palloc, sr, switched))
        {
            return false;
        }

        added.insert(device);
    }

    // Reserve "VENDOR/DEVICE/CLASS" requests using any remaining free device.
    for (auto& device : devs)
    {
        if (added.find(device) != added.end())
        {
            continue;
        }

        if (!add_by_name(device, palloc, sr, switched))
        {
            return false;
        }
    }

    return true;
}

/* ------------------------------------------------------------------------*/
/* ------------------------------------------------------------------------*/

void HostSharePCI::del(HostShareCapacity &sr)
{
    const vector<VectorAttribute *> &devs = sr.pci;

    int vmid = sr.vmid;

    for (auto device : devs)
    {
        auto pci_it = pci_devices.find(device->vector_value("PREV_ADDRESS"));

        if (pci_it != pci_devices.end() && pci_it->second->vmid == vmid)
        {
            pci_it->second->vmid = -1;
            pci_it->second->attrs->replace("VMID", -1);

            device->remove("PREV_ADDRESS");

            continue;
        }

        pci_it = pci_devices.find(device->vector_value("ADDRESS"));

        if (pci_it != pci_devices.end() && pci_it->second->vmid == vmid)
        {
            pci_it->second->vmid = -1;
            pci_it->second->attrs->replace("VMID", -1);

            // Clean address from VM as it's not using it anymore
            device->remove("ADDRESS");
        }
    }
};

/* ------------------------------------------------------------------------*/
/* ------------------------------------------------------------------------*/

void HostSharePCI::revert(vector<VectorAttribute *> &devs)
{
    string address;

    for (auto device : devs)
    {
        device->vector_value("PREV_ADDRESS", address);

        if (address.empty())
        {
            continue;
        }

        auto pci = pci_devices[address];

        if (!pci)
        {
            continue;
        }

        pci_attribute(device, pci->attrs, false, "");
    }
}

/* ------------------------------------------------------------------------*/
/* ------------------------------------------------------------------------*/

static bool is_filter_match(const vector<std::array<string, 3>>& filters, VectorAttribute * pci)
{
    if (filters.empty())
    {
        return true;
    }

    for (const auto& filter : filters)
    {
        if (filter[0] != "*" && filter[0] != pci->vector_value("VENDOR"))
        {
            continue;
        }

        if (filter[1] != "*" && filter[1] != pci->vector_value("DEVICE"))
        {
            continue;
        }

        if (filter[2] != "*" && filter[2] != pci->vector_value("CLASS"))
        {
            continue;
        }

        return true;
    }

    return false;
}

static bool is_address_match(const vector<string>& saddr, VectorAttribute *pci)
{
    if (saddr.empty())
    {
        return true;
    }

    string address = pci->vector_value("SHORT_ADDRESS");

    return std::find(saddr.begin(), saddr.end(), address) != saddr.end();
}

static void update_monitor_attr(VectorAttribute *stored, const VectorAttribute *monitored,
                                const string& name, bool remove_empty = false)
{
    const auto& stored_value    = stored->vector_value(name);
    const auto& monitored_value = monitored->vector_value(name);

    if (monitored_value.empty() && remove_empty)
    {
        stored->remove(name);

        return;
    }

    if (monitored_value != stored_value)
    {
        stored->replace(name, monitored_value);
    }
}

void HostSharePCI::set_monitorization(Template& ht, const HostShareConf& hconf)
{
    vector<VectorAttribute*> pci_att;

    ht.remove("PCI", pci_att);

    vector<std::array<string,3 >> filters;
    vector<string> short_address;

    if (!hconf.pci_filter.empty())
    {
        istringstream iss(hconf.pci_filter);

        std::string filter_str;

        while (getline(iss, filter_str, ','))
        {
            filters.emplace_back(std::array<std::string, 3>{"*", "*", "*"});

            auto& filter = filters.back();

            std::istringstream filter_stream(filter_str);

            std::string token;

            for (int i = 0; i < 3 && getline(filter_stream, token, ':'); ++i)
            {
                if (!token.empty())
                {
                    filter[i] = one_util::trim(token);
                }
            }
        }
    }

    if (!hconf.pci_short_address.empty())
    {
        one_util::split(hconf.pci_short_address,',', short_address);
    }

    std::set<string> missing;

    for (auto pci_it = pci_devices.begin(); pci_it != pci_devices.end(); pci_it++)
    {
        missing.insert(pci_it->first);
    }

    for (auto pci : pci_att)
    {
        const auto address = pci->vector_value("ADDRESS");

        if (address.empty() ||
                !is_filter_match(filters, pci) ||
                !is_address_match(short_address, pci))
        {
            delete pci;
            continue;
        }

        auto pci_it = pci_devices.find(address);

        if (pci_it != pci_devices.end())
        {
            missing.erase(address);

            update_monitor_attr(pci_it->second->attrs, pci, "PROFILES");
            update_monitor_attr(pci_it->second->attrs, pci, "SRIOV");
            update_monitor_attr(pci_it->second->attrs, pci, "SRIOV_NUM", true);
            update_monitor_attr(pci_it->second->attrs, pci, "IFNAME", true);
            update_monitor_attr(pci_it->second->attrs, pci, "PASSTHROUGH", true);
            update_monitor_attr(pci_it->second->attrs, pci, "ESWITCH_MODE", true);
            update_monitor_attr(pci_it->second->attrs, pci, "PF_ADDRESS", true);
            update_monitor_attr(pci_it->second->attrs, pci, "PF_IFNAME", true);
            update_monitor_attr(pci_it->second->attrs, pci, "PCIE_SWITCH", true);

            delete pci;
            continue;
        }

        PCIDevice * dev = new PCIDevice(pci);

        pci_devices.insert(make_pair(address, dev));

        set(pci);
    }

    //Remove missing devices from the share if there are no VMs using them
    for (const auto& miss : missing)
    {
        auto pci_it = pci_devices.find(miss);

        if ( pci_it->second->vmid != -1 )
        {
            continue;
        }

        remove(pci_it->second->attrs);

        delete pci_it->second->attrs;

        delete pci_it->second;

        pci_devices.erase(pci_it);
    }
};

/* ------------------------------------------------------------------------*/
/* ------------------------------------------------------------------------*/

void HostSharePCI::clear()
{
    Template::clear();

    for (auto& pci : pci_devices)
    {
        delete pci.second;
    }
    pci_devices.clear();
}

/* ------------------------------------------------------------------------*/
/* ------------------------------------------------------------------------*/

int HostSharePCI::get_pci_value(const char * name,
                                const VectorAttribute * pci_device, unsigned int &pci_value)
{
    const string& temp = pci_device->vector_value(name);

    if (temp.empty())
    {
        return 0;
    }

    istringstream iss(temp);

    iss >> hex >> pci_value;

    if (iss.fail() || !iss.eof())
    {
        return -1;
    }

    return 1;
}


/* ------------------------------------------------------------------------*/
/* ------------------------------------------------------------------------*/
int HostSharePCI::set_pci_address(VectorAttribute * pci_device,
        std::map<unsigned int, std::set<unsigned int>>& palloc,
        bool bus_index, const std::vector<VectorAttribute *> &nodes)
{
    ostringstream oss;

    unsigned int slot;
    unsigned int total_nodes = 0;

    if (pci_device->vector_value("PCI_ID", slot) == -1)
    {
        return 0; //Attach operation will set PCI_ID after allocation
    }

    int numa_node = -1;

    if (!nodes.empty())
    {
        if (pci_device->vector_value("NUMA_NODE", numa_node) == -1)
        {
            numa_node = -1;
        }

        for (const auto &n : nodes)
        {
            int cpu = 0;
            int mem = 0;

            n->vector_value("TOTAL_CPUS", cpu);
            n->vector_value("MEMORY", mem);

            if ( cpu > 0 && mem > 0 ) ++total_nodes;
        }
    }

    if (numa_node != -1)
    {
        /* ---------------------------------------------------------------------
         * NUMA node allocation for VM pinning
         * ---------------------------------------------------------------------
         *           +-----------+
         *           |           |
         *           | PCIe Root |
         *           |           |
         *           +--+--+-----+
         *              |  |
         *        +-----+  +-------------------------------+
         *        | NUMA NODE = 0                          | NUMA NODE = 1
         *   +----------+                             +----------+
         *   | expander |  index = 3 + (node * 9)     | expander |
         *   +----------+                             +----------+
         *        |------> root-port (0) (index+1)         |-------> root-port
         *        |        ...                             |
         *        +------> root-port (7) (index+7)         +-------> root-port
         *        .                                        .
         *        .                                        .
         *   +----------+   --- (DEIDCATED DEVs) ---  +----------+
         *   | expander |-->root-->device             | expander |-->root-->device
         *   +----------+   index_m+1                 +----------+
         *      index_m
         * ------------------------------------------------------------------ */

        string root = pci_device->vector_value("ROOT");
        bool dedicated = !root.empty() && root == "dedicated";

        unsigned int palloc_idx;

        if (dedicated)
        {
            palloc_idx = std::numeric_limits<unsigned int>::max();
        }
        else
        {
            palloc_idx = static_cast<unsigned int>(numa_node);
        }

        std::set<unsigned int>& ports = palloc[palloc_idx];

        unsigned int first_port, end_port, port_inc;
        unsigned int bus_addr, bus_inc;

        unsigned int index   = 0;

        if (dedicated)
        {
            //Up to 8 dedicated
            first_port = 3 + total_nodes * 9 + 1;
            end_port   = first_port + 24;
            port_inc   = 2;

            bus_addr   = 0xA0 + 1;
            bus_inc    = 0x08;
        }
        else
        {
            first_port = 3 + numa_node * 9 + 1;
            end_port   = first_port + 8;
            port_inc   = 1;

            bus_addr   = (0x20 + 0x10 * numa_node) + 1;
            bus_inc    = 1;
        }

        for (unsigned int p = first_port ; p < end_port ; p += port_inc)
        {
            if (ports.find(p) == ports.end())
            {
                index = p;
                break;
            }

            bus_addr += bus_inc;
        }

        if ( index == 0 ) //No free root ports
        {
            return -1;
        }

        ports.insert(index);

        pci_device->replace("VM_BUS_INDEX", index);

        oss << noshowbase << internal << hex << setfill('0') << setw(2) << bus_addr
            << ":00.0";

        pci_device->replace("VM_ADDRESS", oss.str());
    }
    else
    {
        /* ---------------------------------------------------------------------
         * Flat topology bus allocation
         * ---------------------------------------------------------------------
         * - q35 machine PCI devices are attached to pcie-root-ports using a
         *   different bus based on the PCI_ID
         * - On non q35 machines each PCI device is attached in a different slot
         */
        pci_device->remove("VM_BUS_INDEX");

        // DOMAIN & FUNCTION
        pci_device->replace("VM_DOMAIN", "0x0000");
        pci_device->replace("VM_FUNCTION", "0");

        // BUS
        unsigned int ibus;

        string bus = pci_device->vector_value("VM_BUS");

        istringstream iss(bus);

        iss >> hex >> ibus;

        if (iss.fail() || !iss.eof())
        {
            return -1;
        }

        slot = slot + 1; // Bus slot = (PCI_ID +1)

        if ( bus_index )
        {
            ibus = slot;
            slot = 0;
        }

        // Set PCI attributes: VM_SLOT, VM_BUS, VM_ADDRESS
        oss << showbase << internal << hex << setfill('0') << setw(4) << slot;

        pci_device->replace("VM_SLOT", oss.str());

        oss.str("");

        oss << setfill('0') << setw(4) << ibus;

        pci_device->replace("VM_BUS", oss.str());

        oss.str("");

        oss << noshowbase << internal << hex << setfill('0') << setw(2)
            << ibus << ":" << setfill('0') << setw(2) << slot << ".0";

        pci_device->replace("VM_ADDRESS", oss.str()); //Bus address = BUS:SLOT.0
    }

    return 0;
}

/* ------------------------------------------------------------------------*/
/* ------------------------------------------------------------------------*/

HostSharePCI::PCIDevice::PCIDevice(VectorAttribute * _attrs)
    : vmid(-1), attrs(_attrs)
{
    vendor_id = 0;
    device_id = 0;
    class_id  = 0;

    get_pci_value("VENDOR", attrs, vendor_id);
    get_pci_value("DEVICE", attrs, device_id);
    get_pci_value("CLASS", attrs, class_id);

    if (attrs->vector_value("VMID", vmid) == -1)
    {
        attrs->replace("VMID", -1);
    }

    attrs->vector_value("ADDRESS", address);
};

/* ------------------------------------------------------------------------*/
/* ------------------------------------------------------------------------*/

HostSharePCI::PCIDevice::PCIDevice(const PCIDevice& src)
    : vendor_id(src.vendor_id)
    , device_id(src.device_id)
    , class_id(src.class_id)
    , vmid(src.vmid)
    , address(src.address)
    , attrs(src.attrs->clone())
{
}

/* ------------------------------------------------------------------------*/
/* ------------------------------------------------------------------------*/

ostream& operator<<(ostream& os, const HostSharePCI& pci)
{
    os  << right << setw(15)<< "PCI ADDRESS"<< " "
        << right << setw(8) << "CLASS"  << " "
        << right << setw(8) << "VENDOR" << " "
        << right << setw(8) << "DEVICE" << " "
        << right << setw(8) << "VMID"   << " "
        << endl  << setw(55) << setfill('-') << "-" << setfill(' ') << endl;

    for (auto it=pci.pci_devices.begin(); it!=pci.pci_devices.end(); ++it)
    {
        HostSharePCI::PCIDevice * dev = it->second;

        os << right << setw(15) << dev->address << " "
           << right << hex << showbase
           << setw(8) << dev->class_id    << " "
           << setw(8) << dev->vendor_id   << " "
           << setw(8) << dev->device_id   << " "
           << setw(8) << dec << dev->vmid << " " << endl;
    }

    return os;
}

/* ------------------------------------------------------------------------*/
/* ------------------------------------------------------------------------*/

HostSharePCI& HostSharePCI::operator=(const HostSharePCI& other)
{
    if (this != &other) // no-op on self assignment
    {
        clear();
        Template::operator=(other);

        for (const auto& pci : other.pci_devices)
        {
            pci_devices.insert({pci.first, new PCIDevice(*pci.second)});
        }
    }
    return *this;
}

/* ------------------------------------------------------------------------*/
/* ------------------------------------------------------------------------*/

HostSharePCI& HostSharePCI::operator=(HostSharePCI&& other) noexcept
{
    if (this != &other) // no-op self assignment
    {
        clear();
        Template::operator=(std::move(other));

        pci_devices = std::move(other.pci_devices);
    }

    return *this;
}
