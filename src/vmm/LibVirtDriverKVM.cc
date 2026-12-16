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

#include "LibVirtDriver.h"

#include "HostPool.h"
#include "ClusterPool.h"
#include "VirtualNetwork.h"
#include "ObjectXML.h"
#include "Nebula.h"
#include "Image.h"
#include "DatastorePool.h"
#include "NebulaUtil.h"

#include <sstream>
#include <fstream>
#include <algorithm>
#include <libgen.h>
#include <math.h>
#include <iomanip>

using namespace std;

#define set_sec_default(v, dv) if (v.empty() && !dv.empty()){v = dv;}

/**
*  This function generates the <host> element for network disks
*/
static void do_network_hosts(ofstream& file,
                             const string& cg_host,
                             const string& transport,
                             int   default_port)
{
    if (cg_host.empty())
    {
        file << "/>" << endl;
        return;
    }

    vector<string> hosts;

    hosts = one_util::split(cg_host, ' ');

    file << ">" << endl;

    for (const auto& host_str : hosts)
    {
        vector<string> parts = one_util::split(host_str, ':');

        if (parts.empty())
        {
            continue;
        }

        file << "\t\t\t\t<host name=" << one_util::escape_xml_attr(parts[0]);

        if (parts.size() > 1)
        {
            file << " port=" << one_util::escape_xml_attr(parts[1]);
        }
        else if ( default_port != -1 )
        {
            file << " port=" << one_util::escape_xml_attr(default_port);
        }

        if (!transport.empty())
        {
            file << " transport=" << one_util::escape_xml_attr(transport);
        }

        file << "/>" << endl;
    }

    file << "\t\t\t</source>" << endl;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

static int to_int(const string& s)
{
    int val;

    istringstream iss(s);

    iss >> val;

    if (iss.fail() || !iss.eof())
    {
        return -1;
    }

    return val;
}

template<typename T>
static void insert_sec(ofstream& file, const string& base, const string& s,
                       const string& sm, const string& sml)
{
    T s_i = 0;

    if (!s.empty())
    {
        s_i = one_util::string_to_unsigned<T>(s);

        file << "\t\t\t\t<" << base << "_sec>" << one_util::escape_xml(std::to_string(s_i))
             << "</" << base << "_sec>\n";
    }

    if (!sm.empty())
    {
        const auto sm_i = one_util::string_to_unsigned<T>(sm);

        if ( sm_i > s_i)
        {
            file << "\t\t\t\t<" << base << "_sec_max>"
                 << one_util::escape_xml(std::to_string(sm_i))
                 << "</" << base << "_sec_max>\n";

            if (!sml.empty())
            {
                const auto sml_i = one_util::string_to_unsigned<T>(sml);

                file << "\t\t\t\t<" << base << "_sec_max_length>"
                     << one_util::escape_xml(std::to_string(sml_i))
                     << "</" << base << "_sec_max_length>\n";
            }
        }
    }
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

static void pin_cpu(ofstream& file, std::string& emulator_cpus,
                    const VectorAttribute * topology, std::vector<const VectorAttribute *> &nodes)
{
    HostShare::PinPolicy pp = HostShare::PP_NONE;

    unsigned int vcpu_id = 0;
    int affinity = -1;
    unsigned int hpsz = 0;

    std::ostringstream oss;

    if ( topology != 0 )
    {
        std::string pp_s;

        pp_s = topology->vector_value("PIN_POLICY");
        pp   = HostShare::str_to_pin_policy(pp_s);

        topology->vector_value("NODE_AFFINITY", affinity);
        topology->vector_value("HUGEPAGE_SIZE", hpsz);
    }

    if ( pp == HostShare::PP_NONE && affinity == -1 && hpsz == 0)
    {
        if (!emulator_cpus.empty())
        {
            file << "\t\t<emulatorpin cpuset=" << one_util::escape_xml_attr(emulator_cpus) << "/>\n";
        }

        return;
    }

    for (auto it = nodes.begin(); it != nodes.end() ; ++it)
    {
        unsigned int nv = 0;

        std::vector<unsigned int> cpus_a;
        const string& cpus = (*it)->vector_value("CPUS");

        (*it)->vector_value("TOTAL_CPUS", nv);

        if ( nv == 0 || cpus.empty())
        {
            continue;
        }

        one_util::split(cpus, ',', cpus_a);

        for ( unsigned int i = 0; i < nv; ++i, ++vcpu_id )
        {
            file << "\t\t<vcpupin vcpu='" << vcpu_id << "' cpuset='";

            //PP_NONE is used when NUMA affinity is configured
            if ( pp == HostShare::PP_SHARED || pp == HostShare::PP_NONE )
            {
                file << cpus << "'/>\n";
            }
            else
            {
                file << cpus_a[i] << "'/>\n";
            }
        }

        if ( it != nodes.begin() )
        {
            oss << ",";
        }

        oss << cpus;
    }

    file << "\t\t<emulatorpin cpuset=";

    if (emulator_cpus.empty())
    {
        file << "'" << oss.str() << "'/>\n";
    }
    else
    {
        file << one_util::escape_xml_attr(emulator_cpus) << "/>\n";
    }
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

static void numa_distances(std::ofstream& file,
                           int node_id,
                           unsigned int total_nodes,
                           const std::string& dist_str)
{
    constexpr unsigned int SELF_DISTANCE    = 10;
    constexpr unsigned int DEFAULT_DISTANCE = 20;

    //Define and initialize distance vector
    std::vector<unsigned int> dist(total_nodes, DEFAULT_DISTANCE);
    dist[node_id] = SELF_DISTANCE;

    auto entries = one_util::split(dist_str, ',');

    for (const auto& e : entries)
    {
        auto kv = one_util::split(e, ':');

        if (kv.size() != 2)
        {
            continue;
        }

        unsigned int value = one_util::string_to_unsigned<unsigned int>(kv[1]);

        unsigned int  m, M;
        auto mM = one_util::split(kv[0], '-');

        if (mM.size() == 1)
        {
            m = M = one_util::string_to_unsigned<unsigned int>(mM[0]);
        }
        else if (mM.size() == 2)
        {
            m = one_util::string_to_unsigned<unsigned int>(mM[0]);
            M = one_util::string_to_unsigned<unsigned int>(mM[1]);

            if (m > M) std::swap(m, M);
        }
        else
        {
            continue;
        }

        // Check node range is with in 0..total_nodes-1
        if (m >= total_nodes)
        {
            continue;
        }
        else if (M >= total_nodes)
        {
            M = total_nodes - 1;
        }

        for (unsigned int id = m; id <= M; ++id)
        {
            dist[id] = value;
        }
    }

    file << "\t\t\t\t<distances>\n";

    for (unsigned int id = 0; id < total_nodes; ++id)
    {
        file << "\t\t\t\t\t<sibling id='" << id
             << "' value='" << dist[id] << "'/>\n";
    }

    file << "\t\t\t\t</distances>\n";
}

static void vtopol(ofstream& file, const VectorAttribute * topology,
                   std::vector<const VectorAttribute *> &nodes,  std::string &numatune,
                   std::string &membacking, int &hpsz_kb)
{
    std::string ma;

    if ( topology != 0 )
    {
        int s, c, t;

        s = c = t = 1;

        topology->vector_value("SOCKETS", s);
        topology->vector_value("CORES", c);
        topology->vector_value("THREADS", t);

        topology->vector_value("HUGEPAGE_SIZE", hpsz_kb);
        hpsz_kb = hpsz_kb * 1024;

        ma = topology->vector_value("MEMORY_ACCESS");

        if (!ma.empty() && hpsz_kb != 0)
        {
            one_util::tolower(ma);

            if (ma != "private" && ma != "shared")
            {
                ma = "";
            }
        }

        file << "\t\t<topology sockets='" << s << "' cores='" << c
             << "' threads='"<< t <<"'/>\n";
    }

    if ( nodes.empty() )
    {
        return;
    }

    std::ostringstream oss, mnodes;

    unsigned int cpuid = 0;
    int          cid   = 0;

    const unsigned int total_nodes = static_cast<unsigned int>(nodes.size());

    oss << "\t<numatune>\n";
    file << "\t\t<numa>\n";

    for (auto it = nodes.begin() ; it != nodes.end() ; ++it, ++cid)
    {
        unsigned int ncpu = 0;

        const string& mem    = (*it)->vector_value("MEMORY");
        const string& mem_id = (*it)->vector_value("MEMORY_NODE_ID");
        const string& dist_s = (*it)->vector_value("DISTANCE");

        (*it)->vector_value("TOTAL_CPUS", ncpu);

        file << "\t\t\t<cell id='" << cid << "' memory='" << mem << "'";

        if ( ncpu > 0 )
        {
            file << " cpus='" << cpuid << "-" << cpuid + ncpu - 1 << "'";
        }

        if (!ma.empty())
        {
            file << " memAccess='" << ma << "'";
        }

        if (dist_s.empty())
        {
            file << "/>\n";
        }
        else
        {
            file << ">\n";
            numa_distances(file, cid, total_nodes, dist_s);
            file << "\t\t\t</cell>\n";
        }

        cpuid += ncpu;

        if (!mem_id.empty())
        {
            oss << "\t\t<memnode cellid='" << cid << "' mode='strict' nodeset='"
                << mem_id <<"'/>\n";

            if (!mnodes.str().empty())
            {
                mnodes << ",";
            }

            mnodes << mem_id;
        }
    }

    file << "\t\t</numa>\n";

    if (!mnodes.str().empty())
    {
        oss << "\t\t<memory mode='strict' nodeset='" << mnodes.str() << "'/>\n";
    }

    oss << "\t</numatune>\n";

    numatune = oss.str();
}

/**
 *  Returns disk bus based on this table:
 *        prefix   hd     sd             vd
 *  chipset
 *  *q35*          sata   [sd_default]   virtio
 *  *virt* (arm)   sata   [sd_default]   virtio
 *  (other)        ide    [sd_default]   virtio
 *
 *  sd_default - SD_DISK_BUS value from vmm_exec_kvm.conf/template
 *               'sata' or 'scsi'
 *
 *  NOTE: For CDROM devices only sata and IDE are considered
 */
static string get_disk_bus(const std::string& type,
                           bool is_q35,
                           const std::string &target,
                           const std::string &sd_default)
{
    if (type == "CDROM" ||
        type == "BLOCK_CDROM" ||
        type == "RBD_CDROM" ||
        type == "SHEEPDOG_CDROM" ||
        type == "GLUSTER_CDROM")

    {
// RHEL-family on ARM64: SATA bus may be unsupported by libvirt/qemu stack
#if defined(RHEL_FAMILY) && (defined(__aarch64__) || defined(_M_ARM64))
        return is_q35 ? sd_default : "ide";
#else
        return is_q35 ? "sata" : "ide";
#endif
    }

    switch (target[0])
    {
        case 's': // sd_ disk
            return sd_default;
        case 'v': // vd_ disk
            return "virtio";
        default: // hd_ disk
#if defined(RHEL_FAMILY) && (defined(__aarch64__) || defined(_M_ARM64))
            return is_q35 ? sd_default : "ide";
#else
            return is_q35 ? "sata" : "ide";
#endif
    }

    return "ide";
}

static void set_queues(string& queue, const string& vcpu)
{
    one_util::tolower(queue);

    if ( queue == "auto" )
    {
        queue = vcpu;
    }
    else if (!queue.empty())
    {
        char * end_ptr;

        strtol(queue.c_str(), &end_ptr, 10);

        if ( *end_ptr != '\0' )
        {
            queue.clear();
        }
    }
}


/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */


int LibVirtDriver::validate_raw(const string& raw_section, string& error) const
{
    ostringstream oss;

    string path = Nebula::instance().get_share_location() + XML_DOMAIN_RNG_PATH;

    oss << "<domain type='kvm' xmlns:qemu='http://libvirt.org/schemas/domain/qemu/1.0'>"
        << "<name>aux</name>"
        << raw_section << "</domain>";

    int rc = ObjectXML::validate_rng(oss.str(), path);

    if ( rc != 0 )
    {
        error = "Invalid RAW section: cannot validate DATA with domain.rng schema";
        return -1;
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int LibVirtDriver::validate_template(const VirtualMachine* vm, int hid,
                                     int cluster_id, std::string& error) const
{
    Nebula& nd = Nebula::instance();

    auto host_ptr    = nd.get_hpool()->get_ro(hid);
    auto cluster_ptr = nd.get_clpool()->get_ro(cluster_id);

    auto host    = host_ptr.get();
    auto cluster = cluster_ptr.get();

    string firmware;

    get_attribute(vm, nullptr, nullptr, "OS", "FIRMWARE", firmware);

    // Skip validation for BIOS (default) and auto (autoselection)
    if ( !firmware.empty() &&
         !one_util::icasecmp(firmware, "BIOS") &&
         !one_util::icasecmp(firmware, "UEFI") )
    {
        string ovmf_uefis;

        get_attribute(nullptr, host, cluster, "OVMF_UEFIS", ovmf_uefis);

        if (ovmf_uefis.empty())
        {
            error = "No OVMF_UEFIS defined in configuration.";
            vm->log("VMM", Log::ERROR, error);
            return -1;
        }

        bool found = false;
        for (auto& f: one_util::split(ovmf_uefis, ' '))
        {
            if (f == firmware)
            {
                found = true;
                break;
            }
        }

        if (!found)
        {
            error = "FIRMWARE '" + firmware + "' not allowed.";
            vm->log("VMM", Log::ERROR, error);
            return -1;
        }
    }

    return 0;
}

/* -------------------------------------------------------------------------- */

static void write_pci_controller(ostream& xml, string_view model,
                                 unsigned int index, int parent = -1,
                                 unsigned int slot = 0, unsigned int function = 0)
{
    xml << "\t\t<controller type='pci' index='" << index
        << "' model='" << model << "'";

    if (parent < 0)
    {
        // Omit the PCI address and let libvirt place the controller on a compatible bus.
        xml << "/>\n";
        return;
    }

    // The root ports on an expander share one slot.
    const bool multifunction = function == 0 && model == "pcie-root-port";

    xml << ">\n\t\t\t<address type='pci' domain='0x0000' bus='" << parent
        << "' slot='" << slot << "' function='" << function << "'"
        << (multifunction ? " multifunction='on'" : "")
        << "/>\n\t\t</controller>\n";
}

static void write_pci_expander(ostream& xml, unsigned int index,
        unsigned int bus, int node)
{
    xml << "\t\t<controller type='pci' index='" << index
        << "' model='pcie-expander-bus'>\n"
        << "\t\t\t<target busNr='" << bus << "'";

    if (node >= 0)
    {
        xml << "><node>" << node << "</node></target>\n";
    }
    else
    {
        xml << "/>\n";
    }

    xml << "\t\t</controller>\n";
}

static map<int, int> map_pci_nodes(const vector<VectorAttribute *>& nodes)
{
    // Map each host NUMA node to the guest node's position in NUMA_NODE.
    map<int, int> node_map;

    for (size_t i = 0; i < nodes.size(); ++i)
    {
        auto* node = nodes[i];

        int cpus;
        int host_node;

        long long memory;

        node->vector_value("TOTAL_CPUS", cpus, 0);
        node->vector_value("MEMORY", memory, 0LL);

        if (cpus <= 0 || memory <= 0)
        {
            continue;
        }

        if (node->vector_value("NODE_ID", host_node) != 0 || host_node < 0)
        {
            continue;
        }

        const int guest_node = static_cast<int>(i);
        auto [it, inserted]  = node_map.emplace(host_node, guest_node);

        if (!inserted)
        {
            // -1 marks a host node that maps to multiple guest nodes.
            it->second = -1;
        }
    }

    return node_map;
}

/* -------------------------------------------------------------------------- */

// Each PCI slot supports one root port per function.
#define PCI_FUNCTIONS_PER_SLOT 8

// Each downstream port occupies one slot on the switch bus.
#define PCI_MAX_DOWNSTREAM_PORTS 32

// Q35 reserves root bus slots 0 and 31.
#define Q35_AVAILABLE_SLOTS 30

// PCI bus numbers range from 0x00 to 0xFF.
#define PCI_BUS_COUNT 0x100

// Start the first expander here unless the primary hierarchy needs more buses.
#define PCI_EXPANDER_START_BUS 0x20

// Allow extra primary ports for implicit controllers created by libvirt.
#define PCI_RESERVED_PORTS 9

// One root port leads to either a standalone device or a virtual switch.
struct PciPort
{
    vector<VectorAttribute *> devices;

    bool switched() const
    {
        return devices.size() > 1;
    }
};

using PciPortMap = map<int, vector<PciPort>>;

/**
 * Groups PCI devices by root port and guest NUMA node.
 *
 * Devices sharing a nonempty SWITCH label share a root port.
 * Devices with unique or empty labels attach directly to their own root port.
 *
 * Ports are grouped by guest NUMA node, preserving PCI_ID order.
 * The first device in PCI_ID order determines each switch's affinity.
 * Flat mode and ports without a unique guest node use -1 for no affinity.
 *
 * Each expander supports up to 8 root ports and each switch supports
 * up to 32 downstream ports.
 *
 * @return An empty string on success or an error message.
 */
static string collect_pci_ports(const HostShareCapacity& sr, bool numa,
        PciPortMap& ports_by_node)
{
    auto pci = sr.pci;

    std::ranges::stable_sort(pci, {}, [](const auto* device)
    {
        unsigned int id;

        device->vector_value("PCI_ID", id, 0u);

        return id;
    });

    vector<PciPort> ports;

    map<string, size_t> switch_ports;

    // Build one root port per switch or standalone PCI device.
    for (auto* device : pci)
    {
        if (device->vector_value("ROOT") == "dedicated")
        {
            return "PCI SWITCH cannot be combined with dedicated PCI root.";
        }

        const string label = device->vector_value("SWITCH");

        // Standalone PCI devices use their own root port.
        if (label.empty())
        {
            ports.push_back({{device}});
            continue;
        }

        // Reuse the root port for devices sharing the same SWITCH label.
        auto [it, inserted] = switch_ports.try_emplace(label, ports.size());

        if (inserted)
        {
            ports.push_back({{device}});
            continue;
        }

        auto& port = ports[it->second];

        if (port.devices.size() >= PCI_MAX_DOWNSTREAM_PORTS)
        {
            return "PCI SWITCH '" + label + "' supports at most 32 ports.";
        }

        port.devices.push_back(device);
    }

    // Map physical NUMA nodes to guest NUMA nodes.
    const auto node_map = numa ? map_pci_nodes(sr.nodes) : map<int, int>{};

    // Group completed ports by guest NUMA node (-1 for no affinity).
    // Each group shares one PCIe expander with up to 8 root ports.
    for (auto& port : ports)
    {
        int node = -1;

        if (numa)
        {
            int host_node;

            port.devices.front()->vector_value("NUMA_NODE", host_node, -1);

            if (auto it = node_map.find(host_node); it != node_map.end())
            {
                node = it->second;
            }
        }

        auto& node_ports = ports_by_node[node];

        if (node_ports.size() >= PCI_FUNCTIONS_PER_SLOT)
        {
            return "A shared PCIe expander cannot use more than eight ports.";
        }

        node_ports.push_back(std::move(port));
    }

    return {};
}


/* -------------------------------------------------------------------------- */

/**
 * Generates the PCIe controller topology for VMs using PCI switches.
 *
 * Each NUMA group gets a PCIe expander with one root port per switch
 * or standalone device.
 * Standalone PCI devices attach directly to a root port, while SWITCH
 * devices attach through upstream and downstream switch ports.
 *
 * Example with two guest NUMA nodes. Each port contains its devices.
 * @code
 * ports_by_node[0] = {PciPort{{gpu0, ib0}}, PciPort{{nic0}}};
 * ports_by_node[1] = {PciPort{{gpu1, ib1}}};
 * @endcode
 * Each node gets an expander with one root port for the PCIe switch shared
 * by its GPU and InfiniBand adapter. Node 0 uses a second root port for nic0.
 *
 * Controller indices and guest PCI addresses are assigned sequentially.
 * Reuse the initial expander bus when possible. Changes to the PCIe
 * topology can move devices to different guest addresses.
 *
 * Device addresses are updated only after all checks succeed.
 *
 * @return An empty string on success or an error message. The caller must
 *         discard the generated XML on error.
 */
static string write_pci_switch_topology(
        ostream&          xml,
        const PciPortMap& ports_by_node,
        int               base_ports,
        size_t            primary_ports)
{
    // Tracks assignments until the full topology is validated.
    struct PciGuestAddress
    {
        VectorAttribute* device;
        unsigned int     index;
        string           address;
    };

    vector<PciGuestAddress> assignments;

    unsigned int next_bus   = std::max<size_t>(PCI_EXPANDER_START_BUS, primary_ports + 2);
    unsigned int next_index = base_ports + 2;
    const size_t root_slots = (primary_ports + PCI_FUNCTIONS_PER_SLOT - 1) / PCI_FUNCTIONS_PER_SLOT;

    if (root_slots + ports_by_node.size() > Q35_AVAILABLE_SLOTS)
    {
        return "PCI SWITCH topology exhausted PCIe root slots.";
    }

    const auto& first_port   = ports_by_node.begin()->second.front();
    const auto* first_device = first_port.devices.front();

    const unsigned int first_offset = first_port.switched() ? 3 : 1;
    unsigned int saved_index;

    // Recover the expander bus only if the first device kept its controller index.
    if (first_device->vector_value("VM_BUS_INDEX", saved_index) == 0 &&
        saved_index == next_index + first_offset)
    {
        unsigned int endpoint_bus;

        istringstream iss(first_device->vector_value("VM_ADDRESS").substr(0, 2));

        if (!(iss >> hex >> endpoint_bus) ||
            endpoint_bus < first_offset + PCI_EXPANDER_START_BUS)
        {
            return "PCI SWITCH has an invalid saved guest PCI address.";
        }

        next_bus = std::max(next_bus, endpoint_bus - first_offset);
    }

    for (int index = 1; index <= base_ports; ++index)
    {
        write_pci_controller(xml, "pcie-root-port", index);
    }

    write_pci_controller(xml, "pcie-to-pci-bridge", base_ports + 1);

    // Create one expander per guest NUMA node used and one for any unbound ports.
    for (const auto& [node, ports] : ports_by_node)
    {
        const unsigned int expander = next_index++;
        const unsigned int bus      = next_bus++;

        write_pci_expander(xml, expander, bus, node);

        // Root ports share slot 0 on the expander, one function per port.
        for (unsigned int function = 0; function < ports.size(); ++function)
        {
            const auto& port = ports[function];
            const bool switched = port.switched();

            const unsigned int root_port = next_index;
            const unsigned int root_bus  = next_bus;

            unsigned int count = 1;

            if (switched)
            {
                count = 2 + port.devices.size();
            }

            if (next_bus + count > PCI_BUS_COUNT)
            {
                return "PCI SWITCH topology exhausted guest PCI buses.";
            }

            next_index += count;
            next_bus   += count;

            write_pci_controller(xml, "pcie-root-port",
                                 root_port, expander, 0, function);

            if (switched)
            {
                write_pci_controller(xml, "pcie-switch-upstream-port",
                                     root_port + 1, root_port);
            }

            // Assign each device to its root port or switch downstream port.
            for (unsigned int slot = 0; slot < port.devices.size(); ++slot)
            {
                ostringstream address;

                auto* device = port.devices[slot];

                const unsigned int offset = switched ? slot + 2 : 0;
                const unsigned int index  = root_port + offset;
                const unsigned int bus    = root_bus + offset;

                address << hex << setfill('0') << setw(2) << bus << ":00.0";

                assignments.push_back({device, index, address.str()});

                if (switched)
                {
                    write_pci_controller(xml, "pcie-switch-downstream-port",
                                         index, root_port + 1, slot);
                }
            }
        }
    }

    // Commit new addresses only after the complete topology passes validation.
    for (const auto& [device, index, address] : assignments)
    {
        device->replace("VM_BUS_INDEX", index);
        device->replace("VM_ADDRESS", address);
    }

    return {};
}

/* -------------------------------------------------------------------------- */

/**
 * Validates and generates the PCIe switch topology for a VM.
 *
 * Checks the machine configuration, determines whether NUMA-aware PCIe
 * topology is enabled, and calculates the required controller capacity.
 *
 * PCI devices are then grouped by root port and passed to the topology
 * generator, which creates the controllers and assigns guest PCI addresses.
 *
 * @return An empty string on success or an error message. The caller must
 *         discard the generated XML on error.
 */
string LibVirtDriver::pci_switch_layout(const VirtualMachine& vm, const Host* host,
        const Cluster* cluster, HostShareCapacity& sr, ostream& xml) const
{
    if (sr.pci.empty())
    {
        return "PCI SWITCH requires at least one PCI device.";
    }

    // PCIe switches require Q35 on x86_64 or virt on AArch64.
    string arch, machine;

    get_attribute(&vm, host, cluster, "OS", "ARCH", arch);
    get_attribute(&vm, host, cluster, "OS", "MACHINE", machine);

    const bool q35 = arch == "x86_64" &&
                     (machine == "q35" || machine.starts_with("pc-q35-"));

    const bool virt = arch == "aarch64" &&
                      (machine == "virt" || machine.starts_with("virt-"));

    if ((!q35 && !virt) || (emulator != "kvm" && emulator != "qemu"))
    {
        return "PCI SWITCH requires a KVM x86_64 Q35 or AArch64 virt profile.";
    }

    // QEMU's generated Device Tree omits the extra PCIe roots used here.
    // ACPI describes them, and libvirt requires UEFI for AArch64 ACPI.
    if (virt)
    {
        string firmware;
        bool acpi = false;

        get_attribute(&vm, host, cluster, "OS", "FIRMWARE", firmware);
        get_attribute(&vm, host, cluster, "FEATURES", "ACPI", acpi);

        if (firmware.empty() || one_util::icasecmp(firmware, "BIOS") || !acpi)
        {
            return "PCI SWITCH on AArch64 virt requires UEFI firmware and ACPI.";
        }
    }

    // Use NUMA-aware PCIe topology only when NUMA is enabled and configured.
    bool numa = true;
    get_attribute(nullptr, host, cluster, "Q35_NUMA_PCIE", numa);

    numa = numa && sr.topology && !sr.nodes.empty();

    // NUMA topology uses one base root port; flat topology uses the configured count.
    int configured_ports = 0;
    get_attribute(nullptr, host, cluster, "Q35_ROOT_PORTS", configured_ports);

    const int flat_root_ports = configured_ports == 0
                              ? Q35_ROOT_DEFAULT_PORTS : configured_ports;

    const int base_ports = numa ? 1 : flat_root_ports;

    if (base_ports < 1 || base_ports >= PCI_BUS_COUNT - 2)
    {
        return "Q35_ROOT_PORTS leaves no PCI bus space for SWITCH.";
    }

    // Reserve bus space for disks, NICs and the implicit controllers that
    // libvirt places in the primary hierarchy.
    vector<const VectorAttribute*> primary_devices;

    vm.get_template_attribute("DISK", primary_devices);
    vm.get_template_attribute("NIC", primary_devices);

    const size_t primary_ports =
        std::max<size_t>(base_ports, primary_devices.size() + PCI_RESERVED_PORTS);

    // Group PCI devices by root port before generating the controller XML.
    PciPortMap ports_by_node;

    if (auto error = collect_pci_ports(sr, numa, ports_by_node);
        !error.empty())
    {
        return error;
    }

    return write_pci_switch_topology(xml, ports_by_node,
                                     base_ports, primary_ports);
}

/* -------------------------------------------------------------------------- */

int LibVirtDriver::deployment_description_kvm(
        const VirtualMachine *  vm,
        const string&           file_name) const
{
    ofstream  file;

    int       num;

    int     cgversion;

    string  vcpu;
    string  vcpu_max;
    float   cpu;
    int     memory;
    int     memory_max;

    string  emulator_path;

    string  kernel;
    string  initrd;
    string  root;
    string  kernel_cmd;
    string  bootloader;
    string  arch;
    string  machine;

    vector<string> boots;

    string  cpu_model;
    string  cpu_mode;
    string  cpu_evc_mode;

    vector<const VectorAttribute *> disk;
    const VectorAttribute * context;

    string type;
    string disk_type;
    string target;
    string bus;
    string ro;
    string driver;
    string cache;
    string disk_io;
    string discard;
    string source;
    string clone;
    string serial;
    string blk_queues;
    string shareable;
    string ceph_host;
    string ceph_secret;
    string ceph_user;
    string iscsi_host;
    string iscsi_user;
    string iscsi_usage;
    string iscsi_iqn;
    string pool_name;
    string sheepdog_host;
    string gluster_host;
    string gluster_volume;
    string luks_secret;
    string mount_tag;

    string total_bytes_sec;
    string total_bytes_sec_max_length;
    string total_bytes_sec_max;
    string read_bytes_sec;
    string read_bytes_sec_max_length;
    string read_bytes_sec_max;
    string write_bytes_sec;
    string write_bytes_sec_max_length;
    string write_bytes_sec_max;
    string total_iops_sec;
    string total_iops_sec_max_length;
    string total_iops_sec_max;
    string read_iops_sec;
    string read_iops_sec_max_length;
    string read_iops_sec_max;
    string write_iops_sec;
    string write_iops_sec_max_length;
    string write_iops_sec_max;
    string size_iops_sec;
    string iothreadid;

    string default_total_bytes_sec;
    string default_total_bytes_sec_max_length;
    string default_total_bytes_sec_max;
    string default_read_bytes_sec;
    string default_read_bytes_sec_max_length;
    string default_read_bytes_sec_max;
    string default_write_bytes_sec;
    string default_write_bytes_sec_max_length;
    string default_write_bytes_sec_max;
    string default_total_iops_sec;
    string default_total_iops_sec_max_length;
    string default_total_iops_sec_max;
    string default_read_iops_sec;
    string default_read_iops_sec_max_length;
    string default_read_iops_sec_max;
    string default_write_iops_sec;
    string default_write_iops_sec_max_length;
    string default_write_iops_sec_max;
    string default_size_iops_sec;

    int    disk_id;
    int    order;
    string default_driver;
    string default_driver_cache;
    string default_driver_disk_io;
    string default_driver_discard;
    string default_blk_queues;
    bool   readonly;

    vector<const VectorAttribute *> nic;

    string mac;
    string bridge;
    string script;
    string model;
    string ip;
    string vrouter_ip;
    string filter;
    string virtio_queues;
    string bridge_type;
    string net_mode;
    string nic_id;

    string i_avg_bw;
    string i_peak_bw;
    string i_peak_kb;
    string o_avg_bw;
    string o_peak_bw;
    string o_peak_kb;

    string default_filter;
    string default_model;
    string default_virtio_queues;

    const VectorAttribute * graphics;

    const VectorAttribute * video;

    const VectorAttribute * input;

    const VectorAttribute * iommu;

    vector<const VectorAttribute *> pci;

    string domain;
    /* bus is already defined for disks */
    string slot;
    string func;

    string vm_domain;
    string vm_bus;
    string vm_slot;
    string vm_func;
    string vm_index;

    bool is_fs       = false;
    bool pae         = false;
    bool acpi        = false;
    bool apic        = false;
    bool hyperv      = false;
    bool localtime   = false;
    bool guest_agent = false;
    bool ras         = false;
    string gic;

    int  iothreads        = 0;
    int  iothread_actual  = 1;

    unsigned long long pcihole64  = 0;

    string virtio_scsi_queues;
    string hyperv_options;

    vector<const VectorAttribute *> memory_encryption;

    vector<const VectorAttribute *> raw;
    string default_raw;
    string data;

    const VectorAttribute * topology;
    vector<const VectorAttribute *> nodes;

    std::string numa_tune;
    std::string mbacking;

    std::string sd_bus;
    std::string disk_bus;

    string  vm_xml;

    Nebula& nd = Nebula::instance();
    auto host_ptr    = nd.get_hpool()->get_ro(vm->get_hid());
    auto cluster_ptr = nd.get_clpool()->get_ro(vm->get_cid());

    auto host    = host_ptr.get();
    auto cluster = cluster_ptr.get();

    // ------------------------------------------------------------------------

    file.open(file_name.c_str(), ios::out);

    if (file.fail() == true)
    {
        vm->log("VMM", Log::ERROR, "Could not open KVM deployment file.");
        return -1;
    }

    // ------------------------------------------------------------------------
    // Starting XML document
    // ------------------------------------------------------------------------

    file << "<domain type=" << one_util::escape_xml_attr(emulator)
         << " xmlns:qemu='http://libvirt.org/schemas/domain/qemu/1.0'>"
         << endl;

    // ------------------------------------------------------------------------
    // Domain name
    // ------------------------------------------------------------------------

    file << "\t<name>one-" << vm->get_oid() << "</name>" << endl;

    // ------------------------------------------------------------------------
    // Title name
    // ------------------------------------------------------------------------

    file << "\t<title>" << vm->get_name() << "</title>" << endl;

    auto os = vm->get_template_attribute("OS");
    if (os)
    {
        const string& uuid = os->vector_value("UUID");
        if (!uuid.empty())
        {
            file << "\t<uuid>" << uuid << "</uuid>" << endl;
        }
    }

    // ------------------------------------------------------------------------
    // CPU & Memory
    // ------------------------------------------------------------------------

    get_attribute(vm, host, cluster, "VCPU", vcpu);
    get_attribute(vm, host, cluster, "VCPU_MAX", vcpu_max);

    if (vcpu.empty() && !vcpu_max.empty())
    {
        vcpu = "1";
    }

    if (!vcpu_max.empty())
    {
        file << "\t<vcpu current=" << one_util::escape_xml_attr(vcpu) << ">"
             << one_util::escape_xml(vcpu_max) << "</vcpu>" << endl;
    }
    else if (!vcpu.empty())
    {
        file << "\t<vcpu>" << one_util::escape_xml(vcpu) << "</vcpu>" << endl;
    }

    // Defaults to cgroups version 1 scaling for shares/weight
    // cpu.weight/cpu.shares are scaled based on CPU value and defaults share
    cpu = 1;
    vm->get_template_attribute("CPU", cpu);

    topology = vm->get_template_attribute("TOPOLOGY");
    vm->get_template_attribute("NUMA_NODE", nodes);

    get_attribute(nullptr, host, cluster, "CGROUPS_VERSION", cgversion);

    int  base = 1024;
    int  min  = 2;
    long max  = 262144;

    if (cgversion == 2)
    {
        base = 100;
        min  = 1;
        max  = 10000;
    }

    long shares = ceil(base * cpu);

    if (shares < min)
    {
        shares = min;
    }
    else if (shares > max)
    {
        shares = max;
    }

    file << "\t<cputune>\n";
    file << "\t\t<shares>"<< shares << "</shares>\n";

    string emulator_cpus;

    get_attribute(nullptr, host, cluster, "EMULATOR_CPUS", emulator_cpus);

    pin_cpu(file, emulator_cpus, topology, nodes);

    file << "\t</cputune>\n";

    // Memory must be expressed in Kb
    if (!vm->get_template_attribute("MEMORY", memory))
    {
        vm->log("VMM", Log::ERROR, "No MEMORY defined and no default provided.");
        return -1;
    }

    // Check for memory resize settings
    string mem_mode;

    bool memory_hotplug = false;
    bool has_memory_max = vm->get_template_attribute("MEMORY_MAX", memory_max);

    has_memory_max = has_memory_max && memory < memory_max;

    vm->get_template_attribute("MEMORY_RESIZE_MODE", mem_mode);

    if (!has_memory_max)
    {
        file << "\t<memory>" << memory * 1024 << "</memory>" << endl;
    }
    else if (mem_mode == "HOTPLUG")
    {
        memory_hotplug = true;

        file << "\t<memory>" << memory * 1024 << "</memory>" << endl;

        if (!topology)
        {
            int slots = 0;
            get_attribute(vm, host, cluster, "MEMORY_SLOTS", slots);

            file << "\t<maxMemory slots='" << slots
                 << "'>" << memory_max * 1024 << "</maxMemory>" << endl;
        }
    }
    else //(mem_mode == "BALLOONING" || mem_mode.empty())
    {
        file << "\t<memory>" << memory_max * 1024 << "</memory>" << endl;
        file << "\t<currentMemory>" << memory * 1024 << "</currentMemory>" << endl;
    }

    // ------------------------------------------------------------------------
    //  OS and boot options
    // ------------------------------------------------------------------------

    // Check if firmware is set to auto for autoselection
    string firmware;
    string firmware_format = "raw";
    bool boot_secure = false;

    get_attribute(vm, host, cluster, "OS", "FIRMWARE", firmware);

    get_attribute(vm, host, cluster, "OS", "FIRMWARE_FORMAT", firmware_format);

    get_attribute(vm, host, cluster, "OS", "FIRMWARE_SECURE", boot_secure);

    bool is_efi_auto = one_util::icasecmp(firmware, "UEFI");
    bool is_uefi     = !firmware.empty() && !one_util::icasecmp(firmware, "BIOS") && !is_efi_auto;

    if (is_efi_auto)
    {
        file << "\t<os firmware='efi'>" << endl;
    }
    else
    {
        file << "\t<os>" << endl;
    }

    get_attribute(vm, host, cluster, "OS", "ARCH", arch);
    get_attribute(vm, host, cluster, "OS", "MACHINE", machine);
    get_attribute(vm, host, cluster, "OS", "KERNEL", kernel);
    get_attribute(vm, host, cluster, "OS", "INITRD", initrd);
    get_attribute(vm, host, cluster, "OS", "BOOTLOADER", bootloader);
    get_attribute(vm, host, cluster, "OS", "ROOT", root);
    get_attribute(vm, host, cluster, "OS", "KERNEL_CMD", kernel_cmd);
    get_attribute(vm, host, cluster, "OS", "SD_DISK_BUS", sd_bus);

    if (arch.empty())
    {
        vm->log("VMM", Log::ERROR, "No ARCH defined and no default provided.");
        return -1;
    }

    file << "\t\t<type arch=" << one_util::escape_xml_attr(arch);

    if (!machine.empty())
    {
        file << " machine=" << one_util::escape_xml_attr(machine);
    }

    file << ">hvm</type>" << endl;

    // Start writing to the file with the info we got

    if ( !kernel.empty() )
    {
        file << "\t\t<kernel>" << one_util::escape_xml(kernel) << "</kernel>\n";

        if ( !initrd.empty() )
        {
            file << "\t\t<initrd>" << one_util::escape_xml(initrd) << "</initrd>\n";
        }

        if ( !root.empty() )
        {
            kernel_cmd = "root=/dev/" + root + " " + kernel_cmd;
        }

        if (!kernel_cmd.empty())
        {
            file << "\t\t<cmdline>" << one_util::escape_xml(kernel_cmd)
                 << "</cmdline>\n";
        }
    }
    else if ( !bootloader.empty() )
    {
        file << "\t\t<bootloader>" << one_util::escape_xml(bootloader)
             << "</bootloader>\n";
    }

    if ( is_efi_auto || is_uefi )
    {
        std::string nvram_format;

        if (one_util::icasecmp(firmware_format, "qcow2"))
        {
            nvram_format = " format=\"qcow2\"";
        }

        if ( is_efi_auto )
        {
            // Check if secure boot is enabled
            file << "\t\t<firmware>\n";

            if (boot_secure)
            {
                file << "\t\t\t<feature enabled='yes' name='secure-boot'/>\n";
            }
            else
            {
                file << "\t\t\t<feature enabled='no' name='secure-boot'/>\n";
            }

            file << "\t\t</firmware>\n";
        }
        else
        {
            string firmware_secure = "no";

            if (boot_secure)
            {
                firmware_secure = "yes";
            }

            file << "\t\t<loader readonly=\"yes\" type=\"pflash\" "
                 << "secure=\"" << firmware_secure << "\">"
                 << firmware
                 << "</loader>\n";
        }

        file << "\t\t<nvram" << nvram_format << ">"
            << vm->get_system_dir() << "/" << vm->get_name() << "_VARS.fd"
            << "</nvram>\n";
    }

    file << "\t</os>" << endl;

    // ------------------------------------------------------------------------
    // POWER MANAGEMENT SECTION
    // ------------------------------------------------------------------------
    if ( is_uefi && arch != "aarch64" )
    {
        // Suspend to mem and disk disabled to avoid boot problems with UEFI
        // firmware in x86 arch
        file << "\t<pm>\n"
             << "\t\t<suspend-to-disk enabled=\"no\"/>\n"
             << "\t\t<suspend-to-mem enabled=\"no\"/>\n"
             << "\t</pm>\n";
    }

    // ------------------------------------------------------------------------
    // CPU SECTION
    // ------------------------------------------------------------------------
    int hpsz_kb = 0;

    get_attribute(vm, host, cluster, "CPU_MODEL", "MODEL", cpu_model);
    get_attribute(nullptr, nullptr, cluster, "EVC_MODE", cpu_evc_mode);

    if (!cpu_evc_mode.empty())
    {
        cpu_model = cpu_evc_mode;
    }

    if (cpu_model == "host-passthrough")
    {
        cpu_mode = "host-passthrough";
    }
    else
    {
        cpu_mode = "custom";
    }

    if ( !cpu_model.empty() || topology != 0 || memory_hotplug )
    {
        file << "\t<cpu";

        if (!cpu_model.empty())
        {
            file << " mode=" << one_util::escape_xml_attr(cpu_mode) << ">\n";

            if ( cpu_mode == "custom" )
            {
                file << "\t\t<model fallback='forbid'>"
                     << one_util::escape_xml(cpu_model) << "</model>\n";
            }

            struct CpuFeature
            {
                const char * attribute;
                const char * policy;
            };

            const CpuFeature cpu_features[] = {
                { "FEATURES",          "require" },
                { "FEATURES_DISABLED", "disable" }
            };

            for (const auto& f : cpu_features)
            {
                string f_list;

                get_attribute(vm, host, cluster, "CPU_MODEL", f.attribute, f_list);

                if (f_list.empty())
                {
                    continue;
                }

                vector<string> features;

                one_util::split(f_list, ',', features);

                for (const auto& feature : features)
                {
                    file << "\t\t<feature policy='" << f.policy << "' name="
                         << one_util::escape_xml_attr(one_util::xml_escape(feature)) << "/>\n";
                }
            }
        }
        else
        {
            file << ">\n";
        }

        if (nodes.empty() && memory_hotplug)
        {
            int cpus = to_int(vcpu) - 1;
            if (cpus < 0)
            {
                cpus = 0;
            }

            file << "\t\t<numa>\n\t\t\t<cell id='0' cpus='0-" << cpus
                 << "' memory=" << one_util::escape_xml_attr(memory * 1024)
                 << " unit='KiB'/>\n\t\t</numa>" << endl;
        }

        vtopol(file, topology, nodes, numa_tune, mbacking, hpsz_kb);

        file << "\t</cpu>\n";
    }

    if (!numa_tune.empty())
    {
        file << numa_tune;
    }

    get_attribute(vm, host, cluster, "FEATURES", "IOTHREADS", iothreads);

    if ( iothreads > 0 )
    {
        file << "\t<iothreads>" << iothreads << "</iothreads>" << endl;
    }

    // ------------------------------------------------------------------------
    // DEVICES SECTION
    // ------------------------------------------------------------------------
    file << "\t<devices>" << endl;

    get_attribute(vm, host, cluster, "EMULATOR", emulator_path);

    if (emulator_path.empty())
    {
        emulator_path = "/usr/bin/qemu-kvm-one";
    }

    file << "\t\t<emulator>" << one_util::escape_xml(emulator_path)
         << "</emulator>\n";

    // ------------------------------------------------------------------------
    // Disks
    // ------------------------------------------------------------------------
    get_attribute(nullptr, host, cluster, "DISK", "DRIVER", default_driver);

    if (default_driver.empty())
    {
        default_driver = "raw";
    }

    get_attribute(nullptr, host, cluster, "DISK", "CACHE", default_driver_cache);

    if (default_driver_cache.empty())
    {
        default_driver_cache = "default";
    }

    get_attribute(nullptr, host, cluster, "DISK", "IO", default_driver_disk_io);
    get_attribute(nullptr, host, cluster, "DISK", "DISCARD", default_driver_discard);

    get_attribute(nullptr, host, cluster, "DISK", "TOTAL_BYTES_SEC", default_total_bytes_sec);
    get_attribute(nullptr, host, cluster, "DISK", "TOTAL_BYTES_SEC_MAX", default_total_bytes_sec_max);
    get_attribute(nullptr, host, cluster, "DISK", "TOTAL_BYTES_SEC_MAX_LENGTH", default_total_bytes_sec_max_length);

    get_attribute(nullptr, host, cluster, "DISK", "READ_BYTES_SEC", default_read_bytes_sec);
    get_attribute(nullptr, host, cluster, "DISK", "READ_BYTES_SEC_MAX", default_read_bytes_sec_max);
    get_attribute(nullptr, host, cluster, "DISK", "READ_BYTES_SEC_MAX_LENGTH", default_read_bytes_sec_max_length);

    get_attribute(nullptr, host, cluster, "DISK", "WRITE_BYTES_SEC", default_write_bytes_sec);
    get_attribute(nullptr, host, cluster, "DISK", "WRITE_BYTES_SEC_MAX", default_write_bytes_sec_max);
    get_attribute(nullptr, host, cluster, "DISK", "WRITE_BYTES_SEC_MAX_LENGTH", default_write_bytes_sec_max_length);

    get_attribute(nullptr, host, cluster, "DISK", "TOTAL_IOPS_SEC", default_total_iops_sec);
    get_attribute(nullptr, host, cluster, "DISK", "TOTAL_IOPS_SEC_MAX", default_total_iops_sec_max);
    get_attribute(nullptr, host, cluster, "DISK", "TOTAL_IOPS_SEC_MAX_LENGTH", default_total_iops_sec_max_length);

    get_attribute(nullptr, host, cluster, "DISK", "READ_IOPS_SEC", default_read_iops_sec);
    get_attribute(nullptr, host, cluster, "DISK", "READ_IOPS_SEC_MAX", default_read_iops_sec_max);
    get_attribute(nullptr, host, cluster, "DISK", "READ_IOPS_SEC_MAX_LENGTH", default_read_iops_sec_max_length);

    get_attribute(nullptr, host, cluster, "DISK", "WRITE_IOPS_SEC", default_write_iops_sec);
    get_attribute(nullptr, host, cluster, "DISK", "WRITE_IOPS_SEC_MAX", default_write_iops_sec_max);
    get_attribute(nullptr, host, cluster, "DISK", "WRITE_IOPS_SEC_MAX_LENGTH", default_write_iops_sec_max_length);

    get_attribute(nullptr, host, cluster, "DISK", "SIZE_IOPS_SEC", default_size_iops_sec);

    get_attribute(vm, host, cluster, "FEATURES", "VIRTIO_BLK_QUEUES", default_blk_queues);

    // -------------------------------------------------------------------------

    num = vm->get_template_attribute("DISK", disk);

    int    sata_index = 0;
    string sata_controllers;

    bool is_q35 = machine.find("q35")  != std::string::npos ||
                  machine.find("virt") != std::string::npos;

    if (is_q35)
    {
        sata_index = 1;
    }

    for (int i=0; i < num ; i++)
    {
        type      = disk[i]->vector_value("TYPE");
        disk_type = disk[i]->vector_value("DISK_TYPE");
        target    = disk[i]->vector_value("TARGET");
        ro        = disk[i]->vector_value("READONLY");
        driver    = disk[i]->vector_value("DRIVER");
        cache     = disk[i]->vector_value("CACHE");
        disk_io   = disk[i]->vector_value("IO");
        discard   = disk[i]->vector_value("DISCARD");
        source    = disk[i]->vector_value("SOURCE");
        clone     = disk[i]->vector_value("CLONE");
        serial    = disk[i]->vector_value("SERIAL");
        blk_queues= disk[i]->vector_value("VIRTIO_BLK_QUEUES");
        shareable = disk[i]->vector_value("SHAREABLE");

        ceph_host   = disk[i]->vector_value("CEPH_HOST");
        ceph_secret = disk[i]->vector_value("CEPH_SECRET");
        ceph_user   = disk[i]->vector_value("CEPH_USER");
        pool_name   = disk[i]->vector_value("POOL_NAME");

        iscsi_host  = disk[i]->vector_value("ISCSI_HOST");
        iscsi_user  = disk[i]->vector_value("ISCSI_USER");
        iscsi_usage = disk[i]->vector_value("ISCSI_USAGE");
        iscsi_iqn   = disk[i]->vector_value("ISCSI_IQN");

        gluster_host   = disk[i]->vector_value("GLUSTER_HOST");
        gluster_volume = disk[i]->vector_value("GLUSTER_VOLUME");

        luks_secret = disk[i]->vector_value("LUKS_SECRET");

        mount_tag = disk[i]->vector_value("MOUNT_TAG");

        sheepdog_host   = disk[i]->vector_value("SHEEPDOG_HOST");
        total_bytes_sec = disk[i]->vector_value("TOTAL_BYTES_SEC");

        total_bytes_sec            = disk[i]->vector_value("TOTAL_BYTES_SEC");
        total_bytes_sec_max        = disk[i]->vector_value("TOTAL_BYTES_SEC_MAX");
        total_bytes_sec_max_length = disk[i]->vector_value("TOTAL_BYTES_SEC_MAX_LENGTH");

        read_bytes_sec             = disk[i]->vector_value("READ_BYTES_SEC");
        read_bytes_sec_max         = disk[i]->vector_value("READ_BYTES_SEC_MAX");
        read_bytes_sec_max_length  = disk[i]->vector_value("READ_BYTES_SEC_MAX_LENGTH");

        write_bytes_sec            = disk[i]->vector_value("WRITE_BYTES_SEC");
        write_bytes_sec_max        = disk[i]->vector_value("WRITE_BYTES_SEC_MAX");
        write_bytes_sec_max_length = disk[i]->vector_value("WRITE_BYTES_SEC_MAX_LENGTH");

        total_iops_sec             = disk[i]->vector_value("TOTAL_IOPS_SEC");
        total_iops_sec_max         = disk[i]->vector_value("TOTAL_IOPS_SEC_MAX");
        total_iops_sec_max_length  = disk[i]->vector_value("TOTAL_IOPS_SEC_MAX_LENGTH");

        read_iops_sec              = disk[i]->vector_value("READ_IOPS_SEC");
        read_iops_sec_max          = disk[i]->vector_value("READ_IOPS_SEC_MAX");
        read_iops_sec_max_length   = disk[i]->vector_value("READ_IOPS_SEC_MAX_LENGTH");

        write_iops_sec             = disk[i]->vector_value("WRITE_IOPS_SEC");
        write_iops_sec_max         = disk[i]->vector_value("WRITE_IOPS_SEC_MAX");
        write_iops_sec_max_length  = disk[i]->vector_value("WRITE_IOPS_SEC_MAX_LENGTH");

        size_iops_sec              = disk[i]->vector_value("SIZE_IOPS_SEC");
        iothreadid                 = disk[i]->vector_value("IOTHREAD");

        set_sec_default(read_bytes_sec, default_read_bytes_sec);
        set_sec_default(read_bytes_sec_max, default_read_bytes_sec_max);
        set_sec_default(read_bytes_sec_max_length, default_read_bytes_sec_max_length);

        set_sec_default(write_bytes_sec, default_write_bytes_sec);
        set_sec_default(write_bytes_sec_max, default_write_bytes_sec_max);
        set_sec_default(write_bytes_sec_max_length, default_write_bytes_sec_max_length);

        set_sec_default(total_bytes_sec, default_total_bytes_sec);
        set_sec_default(total_bytes_sec_max, default_total_bytes_sec_max);
        set_sec_default(total_bytes_sec_max_length, default_total_bytes_sec_max_length);

        set_sec_default(read_iops_sec, default_read_iops_sec);
        set_sec_default(read_iops_sec_max, default_read_iops_sec_max);
        set_sec_default(read_iops_sec_max_length, default_read_iops_sec_max_length);

        set_sec_default(write_iops_sec, default_write_iops_sec);
        set_sec_default(write_iops_sec_max, default_write_iops_sec_max);
        set_sec_default(write_iops_sec_max_length, default_write_iops_sec_max_length);

        set_sec_default(total_iops_sec, default_total_iops_sec);
        set_sec_default(total_iops_sec_max, default_total_iops_sec_max);
        set_sec_default(total_iops_sec_max_length, default_total_iops_sec_max_length);

        set_sec_default(size_iops_sec, default_size_iops_sec);

        disk[i]->vector_value_str("DISK_ID", disk_id);

        if (target.empty() && type != "FILESYSTEM")
        {
            vm->log("VMM", Log::ERROR, "Wrong target value in DISK.");
            return -1;
        }

        readonly = false;

        if ( !ro.empty() )
        {
            one_util::toupper(ro);

            if ( ro == "YES" )
            {
                readonly = true;
            }
        }

        if (vm->get_disk(disk_id)->is_volatile())
        {
            // For volatile disk the type attribute is used to define if it is SWAP or FS,
            // For non-volatile disk it is set as subtype of disk_type (check Image::disk_attribute method)
            type = disk_type;
        }

        // ---- Disk type and source for the image ----

        if ( type == "BLOCK" || type == "BLOCK_CDROM" )
        {
            ostringstream dev;

            dev << vm->get_system_dir() << "/disk." << disk_id;

            if (type == "BLOCK_CDROM")
            {
                file << "\t\t<disk type='block' device='cdrom'>" << endl;
            }
            else
            {
                file << "\t\t<disk type='block' device='disk'>" << endl;
            }

            file << "\t\t\t<source dev=" << one_util::escape_xml_attr(dev.str())
                 << "/>" << endl;
        }
        else if ( type == "ISCSI" )
        {
            file << "\t\t<disk type='network' device='disk'>" << endl;

            file << "\t\t\t<source protocol='iscsi' name=";

            if ( !iscsi_iqn.empty() )
            {
                file << one_util::escape_xml_attr(iscsi_iqn);
            }
            else
            {
                file << one_util::escape_xml_attr(source);
            }

            do_network_hosts(file, iscsi_host, "", ISCSI_DEFAULT_PORT);

            if ( !iscsi_user.empty() && !iscsi_usage.empty() )
            {
                file << "\t\t\t<auth username="
                     << one_util::escape_xml_attr(iscsi_user) << ">\n"
                     << "\t\t\t\t<secret type='iscsi' usage="
                     << one_util::escape_xml_attr(iscsi_usage)<< "/>\n"
                     << "\t\t\t</auth>\n";
            }
        }
        else if ( type == "RBD" || type == "RBD_CDROM" || disk_type == "RBD" )
        {
            if (type == "RBD_CDROM")
            {
                file << "\t\t<disk type='network' device='cdrom'>" << endl;
            }
            else
            {
                file << "\t\t<disk type='network' device='disk'>" << endl;
            }

            file << "\t\t\t<source protocol='rbd' name=";

            ostringstream rbd_name;

            if ( !source.empty() )
            {
                rbd_name << source;
            }
            else
            {
                if ( !pool_name.empty() )
                {
                    rbd_name << pool_name;
                }
                else
                {
                    rbd_name << "one";
                }

                rbd_name << "/one-sys";
            }

            if ( clone == "YES" || source.empty() )
            {
                rbd_name << "-" << vm->get_oid() << "-" << disk_id;
            }

            file << one_util::escape_xml_attr(rbd_name.str());

            do_network_hosts(file, ceph_host, "", CEPH_DEFAULT_PORT);

            if ( !ceph_secret.empty() && !ceph_user.empty())
            {
                file << "\t\t\t<auth username="
                     << one_util::escape_xml_attr(ceph_user) << ">\n"
                     << "\t\t\t\t<secret type='ceph' uuid="
                     << one_util::escape_xml_attr(ceph_secret) <<"/>\n"
                     << "\t\t\t</auth>\n";
            }
        }
        else if ( type == "SHEEPDOG" || type == "SHEEPDOG_CDROM" )
        {
            if (type == "SHEEPDOG")
            {
                file << "\t\t<disk type='network' device='disk'>" << endl;
            }
            else
            {
                file << "\t\t<disk type='network' device='cdrom'>" << endl;
            }

            file << "\t\t\t<source protocol='sheepdog' name=";

            ostringstream sheep_name;

            sheep_name << source;

            if ( clone == "YES" )
            {
                sheep_name << "-" << vm->get_oid() << "-" << disk_id;
            }

            file << one_util::escape_xml_attr(sheep_name.str());

            do_network_hosts(file, sheepdog_host, "tcp", -1);
        }
        else if ( type == "GLUSTER" || type == "GLUSTER_CDROM" )
        {
            if ( type == "GLUSTER" )
            {
                file << "\t\t<disk type='network' device='disk'>" << endl;
            }
            else
            {
                file << "\t\t<disk type='network' device='cdrom'>" << endl;
            }

            file << "\t\t\t<source protocol='gluster' name=";

            ostringstream gluster_name;

            gluster_name << gluster_volume << "/";

            if ( clone == "YES" )
            {
                gluster_name << vm->get_oid() << "/disk." << disk_id;
            }
            else
            {
                gluster_name << one_util::split(source, '/').back();
            }

            file << one_util::escape_xml_attr(gluster_name.str());

            do_network_hosts(file, gluster_host, "tcp", GLUSTER_DEFAULT_PORT);
        }
        else if ( type == "CDROM" )
        {
            ostringstream cd_name;
            string cd_type   = "file";
            string cd_source = "file";

            cd_name << vm->get_system_dir() << "/disk." << disk_id;

            if ( disk_type == "BLOCK" )
            {
                cd_type   = "block";
                cd_source = "dev";
            }

            file << "\t\t<disk type='" << cd_type << "' device='cdrom'>\n"
                 << "\t\t\t<source " << cd_source << "="
                 << one_util::escape_xml_attr(cd_name.str())<< "/>\n";
        }
        else if ( type == "FILESYSTEM" )
        {
            string uid_map, gid_map;

            is_fs = true;

            file << "\t\t<filesystem type='mount' accessmode='passthrough'>\n"
                 << "\t\t\t<driver type='virtiofs' queue='1024'/>\n"
                 << "\t\t\t<binary path='/var/lib/one-remotes/vmm/kvm/virtiofsd.sh' xattr='on'>\n"
                 << "\t\t\t\t<cache mode='always'/>\n"
                 << "\t\t\t\t<sandbox mode='namespace'/>\n"
                 << "\t\t\t</binary>\n"
                 << "\t\t\t<source dir="
                 << one_util::escape_xml_attr(one_util::xml_escape(source)) << "/>\n"
                 << "\t\t\t<target dir=" << one_util::escape_xml_attr(mount_tag) << "/>\n";

            if (readonly)
            {
                file << "\t\t\t<readonly/>" << endl;
            }

            get_attribute(nullptr, host, cluster, "DISK", "UID_MAP", uid_map);
            get_attribute(nullptr, host, cluster, "DISK", "GID_MAP", gid_map);

            if (uid_map.empty())
            {
                uid_map = "100000";
            }

            if (gid_map.empty())
            {
                gid_map = "100000";
            }

            file << "\t\t\t<idmap>\n"
                 << "\t\t\t\t<uid start='0' target='" << uid_map << "' count='65536'/>\n"
                 << "\t\t\t\t<gid start='0' target='" << gid_map << "' count='65536'/>\n"
                 << "\t\t\t</idmap>\n";

            file << "\t\t</filesystem>\n";

            // Skip the rest of disk processing for SharedFS
            continue;
        }
        else
        {
            ostringstream fname;

            fname << vm->get_system_dir() << "/disk." << disk_id;

            file << "\t\t<disk type='file' device='disk'>\n"
                 << "\t\t\t<source file="
                 << one_util::escape_xml_attr(fname.str()) << "/>\n";
        }

        // ---- target device to map the disk ----

        file << "\t\t\t<target dev=" << one_util::escape_xml_attr(target);

        disk_bus = get_disk_bus(type, is_q35, target, sd_bus);

        if (!disk_bus.empty())
        {
            file << " bus="<< one_util::escape_xml_attr(disk_bus);
        }

        file <<"/>\n";

        // ---- luks secret for target ----
        if ( !luks_secret.empty())
        {
            file << "\t\t\t<encryption format='luks'>\n"
                 << "\t\t\t\t<secret type='passphrase' uuid="
                 << one_util::escape_xml_attr(luks_secret) <<"/>\n"
                 << "\t\t\t</encryption>\n";
        }

        // ---- boot order for this device ----

        if ( disk[i]->vector_value("ORDER", order) == 0 )
        {
            file << "\t\t\t<boot order=" << one_util::escape_xml_attr(order)
                 << "/>\n";
        }

        // ---- readonly attribute for the disk ----

        if (readonly)
        {
            file << "\t\t\t<readonly/>" << endl;
        }

        // ---- shareable attribute for the disk ----

        if (shareable == "YES")
        {
            file << "\t\t\t<shareable/>" << endl;
        }

        // ---- serial attribute for the disk ----

        if (!serial.empty())
        {
            if (type == "BLOCK" && disk_bus == "scsi")
            {
                vm->log("VMM", Log::WARNING, "Serial attribute ignored: not supported for SCSI block devices.");
            }
            else
            {
                file << "\t\t\t<serial>" << serial << "</serial>" << endl;
            }
        }

        // ---- Image Format using qemu driver ----

        file << "\t\t\t<driver name='qemu' type=";

        if ( type == "CDROM" ) // Use driver raw for CD's
        {
            file << one_util::escape_xml_attr("raw");
        }
        else if ( !driver.empty() )
        {
            file << one_util::escape_xml_attr(driver);
        }
        else
        {
            file << one_util::escape_xml_attr(default_driver);
        }

        file << " cache=";

        if ( !cache.empty() )
        {
            file << one_util::escape_xml_attr(cache);
        }
        else
        {
            file << one_util::escape_xml_attr(default_driver_cache);
        }

        if ( !disk_io.empty() )
        {
            file << " io=" << one_util::escape_xml_attr(disk_io);
        }
        else if ( !default_driver_disk_io.empty() )
        {
            file << " io=" << one_util::escape_xml_attr(default_driver_disk_io);
        }

        if ( !discard.empty() )
        {
            file << " discard=" << one_util::escape_xml_attr(discard);
        }
        else if ( !default_driver_discard.empty() )
        {
            file << " discard=" << one_util::escape_xml_attr(default_driver_discard);
        }

        if ( iothreads > 0 && disk_bus == "virtio" )
        {
            int iothreadid_i = to_int(iothreadid);
            if (iothreadid_i > 0 && iothreadid_i <= iothreads)
            {
                file << " iothread=" << one_util::escape_xml_attr(iothreadid_i);
            }
            else
            {
                file << " iothread=" << one_util::escape_xml_attr(iothread_actual);

                iothread_actual = (iothread_actual % iothreads) + 1;
            }
        }

        if (!blk_queues.empty())
        {
            set_queues(blk_queues, vcpu);
        }
        else if (!default_blk_queues.empty())
        {
            set_queues(default_blk_queues, vcpu);

            blk_queues = default_blk_queues;
        }

        if (!blk_queues.empty() && disk_bus == "virtio")
        {
            file << " queues=" << one_util::escape_xml_attr(blk_queues);
        }

        file << "/>" << endl;

        // ---- I/O Options ----
        // - total cannot be set if read or write
        // - max_length cannot be set if no max
        // - max has to be greater than value
        // ---------------------
        if (!(total_bytes_sec.empty() &&
              total_bytes_sec_max.empty() &&
              read_bytes_sec.empty() &&
              read_bytes_sec_max.empty() &&
              write_bytes_sec.empty() &&
              write_bytes_sec_max.empty() &&
              total_iops_sec.empty() &&
              total_iops_sec_max.empty() &&
              read_iops_sec.empty() &&
              read_iops_sec_max.empty() &&
              write_iops_sec.empty() &&
              write_iops_sec_max.empty()))
        {
            file << "\t\t\t<iotune>" << endl;

            if ( total_bytes_sec.empty() && total_bytes_sec_max.empty() )
            {
                insert_sec<unsigned long long>(file, "read_bytes", read_bytes_sec,
                                               read_bytes_sec_max, read_bytes_sec_max_length);

                insert_sec<unsigned long long>(file, "write_bytes", write_bytes_sec,
                                               write_bytes_sec_max, write_bytes_sec_max_length);
            }
            else
            {
                insert_sec<unsigned long long>(file, "total_bytes", total_bytes_sec,
                                               total_bytes_sec_max, total_bytes_sec_max_length);
            }

            if ( total_iops_sec.empty() && total_iops_sec_max.empty() )
            {
                insert_sec<unsigned int>(file, "read_iops", read_iops_sec,
                                         read_iops_sec_max, read_iops_sec_max_length);

                insert_sec<unsigned int>(file, "write_iops", write_iops_sec,
                                         write_iops_sec_max, write_iops_sec_max_length);
            }
            else
            {
                insert_sec<unsigned int>(file, "total_iops", total_iops_sec,
                                         total_iops_sec_max, total_iops_sec_max_length);
            }

            if ( !size_iops_sec.empty() && !(total_iops_sec.empty()
                                             && read_iops_sec.empty() && write_iops_sec.empty()))
            {
                insert_sec<unsigned int>(file, "size_iops", size_iops_sec, "", "");
            }

            file << "\t\t\t</iotune>" << endl;
        }

        // ---- Disk target ----
        // * SATA bus
        //   - requires a controller per disk as it requires bus=0 and target=0
        //   - q35 adds ACHI controller in slot 0x1f function 2 (used for context)
        //   - A controller will be added for each disk starting from 1 if q35/virt
        // * SCSI bus
        //   - target is based on dev target to have a predictable order
        if ( target[0] == 's' && target[1] == 'd' )
        {
            string suffix        = target.substr(2);
            int    target_number = 0;

            for (char ch : suffix)
            {
                target_number = target_number * 26 + (ch - 'a' + 1);
            }

            target_number--;

            if ( disk_bus == "sata" )
            {
                sata_controllers += ("\t\t<controller type='sata' index='" +
                                     to_string(sata_index) + "'/>\n");

                file << "\t\t\t<address type='drive' controller='" << sata_index
                     << "' bus='0' target='0' unit='0'/>" << endl;

                sata_index++;
            }
            else if ( target_number >= 0 && target_number < 256 )
            {
                file << "\t\t\t<address type='drive' controller='0' bus='0'"
                     << " target='" << target_number << "' unit='0'/>"
                     << endl;
            }
        }

        file << "\t\t</disk>" << endl;
    }

    // Add SATA controllers if needed
    if (!sata_controllers.empty())
    {
        file << sata_controllers;
    }

    // ------------------------------------------------------------------------
    // Context Device
    // ------------------------------------------------------------------------
    context = vm->get_template_attribute("CONTEXT");

    if ( context != 0 )
    {
        target  = context->vector_value("TARGET");
        driver  = context->vector_value("DRIVER");

        context->vector_value_str("DISK_ID", disk_id);

        if ( !target.empty() )
        {
            ostringstream   fname;
            Image::DiskType ctxt_disk_type = Image::FILE;

            string s_cdt;
            string s_cst;

            if (auto ds = nd.get_dspool()->get_ro(vm->get_ds_id()))
            {
                ctxt_disk_type = ds->context_disk_type();
            }

            switch (ctxt_disk_type)
            {
                case Image::BLOCK:
                    s_cdt = "block";
                    s_cst = "dev";
                    break;
                default:
                    s_cdt = "file";
                    s_cst = "file";
                    break;
            }

            fname << vm->get_system_dir() << "/disk." << disk_id;

            file << "\t\t<disk type='" << s_cdt << "' device='cdrom'>\n"
                 << "\t\t\t<source " << s_cst << "="
                 << one_util::escape_xml_attr(fname.str())  << "/>\n"
                 << "\t\t\t<target dev=" << one_util::escape_xml_attr(target);

            disk_bus = get_disk_bus("CDROM", is_q35, target, sd_bus);

            if (!disk_bus.empty())
            {
                file << " bus="<< one_util::escape_xml_attr(disk_bus);
            }

            file <<"/>\n"
                 << "\t\t\t<readonly/>\n"
                 << "\t\t\t<driver name='qemu' type='raw' cache='none'/>\n"
                 << "\t\t</disk>\n";
        }
        else
        {
            vm->log("VMM", Log::WARNING, "Could not find target device to"
                    " attach context, will continue without it.");
        }
    }

    // -------------------------------------------------------------------------
    // Controllers:
    //   - virtio-scsi, for non SCSI disk domains allows hotplug of new disks
    // -------------------------------------------------------------------------
    get_attribute(vm, host, cluster, "FEATURES", "VIRTIO_SCSI_QUEUES", virtio_scsi_queues);

    set_queues(virtio_scsi_queues, vcpu);

    file << "\t\t<controller type='scsi' index='0' model='virtio-scsi'>" << endl
         << "\t\t\t<driver";

    if ( !virtio_scsi_queues.empty() )
    {
        file << " queues=" << one_util::escape_xml_attr(virtio_scsi_queues);
    }
    else
    {
        file << " queues='1'";
    }

    if ( iothreads > 0 )
    {
        file << " iothread=" << one_util::escape_xml_attr(iothread_actual);
    }

    file << "/>" << endl
         << "\t\t</controller>" << endl;

    // ------------------------------------------------------------------------
    // Network interfaces
    // ------------------------------------------------------------------------
    get_attribute(nullptr, host, cluster, "NIC", "FILTER", default_filter);

    get_attribute(nullptr, host, cluster, "NIC", "MODEL", default_model);

    get_attribute(nullptr, host, cluster, "NIC", "VIRTIO_QUEUES", default_virtio_queues);

    num = vm->get_template_attribute("NIC", nic);

    for (int i=0; i<num; i++)
    {
        nic_id        = nic[i]->vector_value("NIC_ID");
        bridge        = nic[i]->vector_value("BRIDGE");
        mac           = nic[i]->vector_value("MAC");
        target        = nic[i]->vector_value("TARGET");
        script        = nic[i]->vector_value("SCRIPT");
        model         = nic[i]->vector_value("MODEL");
        ip            = nic[i]->vector_value("IP");
        filter        = nic[i]->vector_value("FILTER");
        virtio_queues = nic[i]->vector_value("VIRTIO_QUEUES");
        bridge_type   = nic[i]->vector_value("BRIDGE_TYPE");
        net_mode      = nic[i]->vector_value("NETWORK_MODE");

        vrouter_ip = nic[i]->vector_value("VROUTER_IP");

        i_avg_bw  = nic[i]->vector_value("INBOUND_AVG_BW");
        i_peak_bw = nic[i]->vector_value("INBOUND_PEAK_BW");
        i_peak_kb = nic[i]->vector_value("INBOUND_PEAK_KB");

        o_avg_bw  = nic[i]->vector_value("OUTBOUND_AVG_BW");
        o_peak_bw = nic[i]->vector_value("OUTBOUND_PEAK_BW");
        o_peak_kb = nic[i]->vector_value("OUTBOUND_PEAK_KB");

        if ( bridge.empty() || one_util::icasecmp(net_mode, "DUMMY") )
        {
            file << "\t\t<interface type='ethernet'>" << endl;
        }
        else
        {
            switch (VirtualNetwork::str_to_bridge_type(bridge_type))
            {
                case VirtualNetwork::UNDEFINED:
                case VirtualNetwork::LINUX:
                case VirtualNetwork::BRNONE:
                    file << "\t\t<interface type='bridge'>\n"
                         << "\t\t\t<source bridge="
                         << one_util::escape_xml_attr(bridge) << "/>\n";
                    break;

                case VirtualNetwork::OPENVSWITCH:
                    file << "\t\t<interface type='bridge'>\n"
                         << "\t\t\t<virtualport type='openvswitch'/>\n"
                         << "\t\t\t<source bridge="
                         << one_util::escape_xml_attr(bridge) << "/>\n";
                    break;

                case VirtualNetwork::OPENVSWITCH_DPDK:
                    file << "\t\t<interface type='vhostuser'>\n"
                         << "\t\t\t<source type='unix' mode='server' path='"
                         << VirtualNetwork::VHOST_DIR << "/" << target << "' />\n";
                    break;
            }
        }

        if (!mac.empty())
        {
            file << "\t\t\t<mac address=" << one_util::escape_xml_attr(mac)
                 << "/>\n";
        }

        if (!target.empty())
        {
            file << "\t\t\t<target dev=" << one_util::escape_xml_attr(target)
                 << "/>\n";
        }

        if (nic[i]->vector_value("ORDER", order) == 0)
        {
            file << "\t\t\t<boot order=" << one_util::escape_xml_attr(order)
                 << "/>\n";
        }

        if (!script.empty())
        {
            file << "\t\t\t<script path=" << one_util::escape_xml_attr(script)
                 << "/>\n";
        }

        string * the_model = 0;

        if (!model.empty())
        {
            the_model = &model;
        }
        else if (!default_model.empty())
        {
            the_model = &default_model;
        }

        if (the_model != 0)
        {
            file << "\t\t\t<model type="
                 << one_util::escape_xml_attr(*the_model) << "/>\n";

            if (!virtio_queues.empty())
            {
                set_queues(virtio_queues, vcpu);
            }
            else if (!default_virtio_queues.empty())
            {
                set_queues(default_virtio_queues, vcpu);

                virtio_queues = default_virtio_queues;
            }

            if (!virtio_queues.empty() && *the_model == "virtio")
            {
                file << "\t\t\t<driver name='vhost' queues="
                     << one_util::escape_xml_attr(virtio_queues)
                     << "/>\n";
            }
        }

        if (!ip.empty() )
        {
            string * the_filter = 0;

            if (!filter.empty())
            {
                the_filter = &filter;
            }
            else if (!default_filter.empty())
            {
                the_filter = &default_filter;
            }

            if ( the_filter != 0 )
            {
                file << "\t\t\t<filterref filter="
                     << one_util::escape_xml_attr(*the_filter) << ">\n"
                     << "\t\t\t\t<parameter name='IP' value="
                     << one_util::escape_xml_attr(ip) << "/>\n";

                if ( !vrouter_ip.empty() )
                {
                    file << "\t\t\t\t<parameter name='IP' value="
                         << one_util::escape_xml_attr(vrouter_ip) << "/>\n";
                }

                file << "\t\t\t</filterref>\n";
            }
        }

        if (!i_avg_bw.empty() || !i_peak_bw.empty() || !i_peak_kb.empty() ||
            !o_avg_bw.empty() || !o_peak_bw.empty() || !o_peak_kb.empty())
        {
            file << "\t\t\t<bandwidth>\n";

            if (!i_avg_bw.empty() || !i_peak_bw.empty() || !i_peak_kb.empty())
            {
                file << "\t\t\t\t<inbound";

                if (!i_avg_bw.empty())
                {
                    file << " average=" << one_util::escape_xml_attr(i_avg_bw);
                }

                if (!i_peak_bw.empty())
                {
                    file << " peak=" << one_util::escape_xml_attr(i_peak_bw);
                }

                if (!i_peak_kb.empty())
                {
                    file << " burst=" << one_util::escape_xml_attr(i_peak_kb);
                }

                file <<"/>\n";
            }

            if (!o_avg_bw.empty() || !o_peak_bw.empty() || !o_peak_kb.empty())
            {
                file << "\t\t\t\t<outbound";

                if (!o_avg_bw.empty())
                {
                    file << " average=" << one_util::escape_xml_attr(o_avg_bw);
                }

                if (!o_peak_bw.empty())
                {
                    file << " peak=" << one_util::escape_xml_attr(o_peak_bw);
                }

                if (!o_peak_kb.empty())
                {
                    file << " burst=" << one_util::escape_xml_attr(o_peak_kb);
                }

                file <<"/>\n";
            }

            file << "\t\t\t</bandwidth>\n";
        }

        file << "\t\t</interface>" << endl;
    }

    // ------------------------------------------------------------------------
    // Graphics
    // ------------------------------------------------------------------------
    graphics = vm->get_template_attribute("GRAPHICS");

    if ( graphics != 0 )
    {
        string  listen;
        string  port;
        string  passwd;
        string  keymap;
        string  spice_options;
        bool    random_passwrd;

        get_attribute(vm, host, cluster, "GRAPHICS", "TYPE", type);
        get_attribute(vm, host, cluster, "GRAPHICS", "LISTEN", listen);
        get_attribute(vm, host, cluster, "GRAPHICS", "PASSWD", passwd);
        get_attribute(vm, host, cluster, "GRAPHICS", "KEYMAP", keymap);
        get_attribute(vm, host, cluster, "GRAPHICS", "RANDOM_PASSWD", random_passwrd);

        port   = graphics->vector_value("PORT");

        one_util::tolower(type);

        if ( random_passwrd && passwd.empty())
        {
            passwd = one_util::random_password();

            if ( type == "spice" )
            {
                // Spice password must be 59 characters maximum
                passwd.resize(VirtualMachine::MAX_SPICE_PASSWD_LENGTH);
            }
            else if ( type == "vnc" )
            {
                // Vnc password must be 8 characters maximum
                passwd.resize(VirtualMachine::MAX_VNC_PASSWD_LENGTH);
            }

            const_cast<VectorAttribute*>(graphics)->replace("PASSWD", passwd);
        }

        if ( type == "vnc" || type == "spice" )
        {
            file << "\t\t<graphics type=" << one_util::escape_xml_attr(type);

            if ( !listen.empty() )
            {
                file << " listen=" << one_util::escape_xml_attr(listen);
            }

            if ( !port.empty() )
            {
                file << " port=" << one_util::escape_xml_attr(port);
            }

            if ( !passwd.empty() )
            {
                file << " passwd=" << one_util::escape_xml_attr(passwd);
            }

            if ( !keymap.empty() )
            {
                file << " keymap=" << one_util::escape_xml_attr(keymap);
            }

            file << "/>" << endl;

            if ( type == "spice" )
            {
                get_attribute(vm, host, cluster, "SPICE_OPTIONS", spice_options);

                if (!spice_options.empty())
                {
                    file << "\t\t" << spice_options << endl;
                }
            }
        }
        else
        {
            vm->log("VMM", Log::WARNING,
                    "Graphics not supported or undefined, ignored.");
        }
    }

    // ------------------------------------------------------------------------
    // Video
    // ------------------------------------------------------------------------

    video = vm->get_template_attribute("VIDEO");

    if ( video != 0 )
    {
        bool iommu;
        bool ats;
        int  vram;

        string resolution;

        get_attribute(vm, host, cluster, "VIDEO", "IOMMU", iommu);
        get_attribute(vm, host, cluster, "VIDEO", "ATS",   ats);
        get_attribute(vm, host, cluster, "VIDEO", "TYPE",  type);
        get_attribute(vm, host, cluster, "VIDEO", "VRAM",  vram);
        get_attribute(vm, host, cluster, "VIDEO", "RESOLUTION", resolution);

        file << "\t\t<video>\n";

        if ( type == "virtio"  && ( iommu || ats ) )
        {
            file << "\t\t\t<driver";

            if ( iommu )
            {
                file << " iommu='on'";
            }

            if ( ats )
            {
                file << " ats='on'";
            }

            file << "/>\n";
        }

        one_util::tolower(type);

        file << "\t\t\t<model type=" << one_util::escape_xml_attr(type);

        if ( vram >= 1024 && type != "none" )
        {
            file << " vram=" << one_util::escape_xml_attr(vram);
        }

        file << ">\n";

        if ( !resolution.empty() && type != "none" && type != "cirrus" )
        {
            vector<string> res_dims;

            res_dims = one_util::split(resolution, 'x');

            file << "\t\t\t\t<resolution"
                 << " x=" << one_util::escape_xml_attr(res_dims[0])
                 << " y=" << one_util::escape_xml_attr(res_dims[1])
                 << "/>\n";
        }

        file << "\t\t\t</model>\n";

        file << "\t\t</video>\n";
    }

    // ------------------------------------------------------------------------
    // Input
    // ------------------------------------------------------------------------
    input = vm->get_template_attribute("INPUT");

    if ( input != 0 )
    {
        type = input->vector_value("TYPE");
        bus  = input->vector_value("BUS");

        if ( !type.empty() )
        {
            file << "\t\t<input type=" << one_util::escape_xml_attr(type);

            if ( !bus.empty() )
            {
                file << " bus=" << one_util::escape_xml_attr(bus);
            }

            file << "/>" << endl;
        }
    }

    // ------------------------------------------------------------------------
    // IOMMU device
    // ------------------------------------------------------------------------
    iommu = vm->get_template_attribute("IOMMU");

    string iommu_opt;
    string iommu_mode;
    string iommu_model;

    if ( iommu != nullptr )
    {
        iommu_opt   = iommu->vector_value("OPTIONS");
        iommu_mode  = iommu->vector_value("MODE");
        iommu_model = iommu->vector_value("MODEL");

        ostringstream opt_parsed;
        std::map<std::string, std::string> opt_kv;

        one_util::string_to_options(iommu_opt, {}, opt_kv);

        for (const auto& kv : opt_kv)
        {
            opt_parsed << " " << kv.first << "='" << one_util::xml_escape(kv.second) << "'";
        }

        iommu_opt = opt_parsed.str();

        if ( iommu_mode == "single" )
        {
            file << "\t\t<iommu model='" << iommu_model << "'>\n"
                 << "\t\t\t<driver" << iommu_opt << "/>\n"
                 << "\t\t</iommu>\n";
        }
    }

    // ------------------------------------------------------------------------
    // PCI controllers
    // ------------------------------------------------------------------------

    num = vm->get_template_attribute("PCI", pci);

    const bool switched = HostSharePCI::has_switch(pci);

    if (switched || is_q35 || arch == "aarch64")
    {
        int  q35_root_ports = 0;
        bool q35_numa_topo  = true;

        get_attribute(nullptr, host, cluster, "Q35_ROOT_PORTS", q35_root_ports);

        if (!q35_root_ports)
        {
            q35_root_ports = Q35_ROOT_DEFAULT_PORTS;
        }

        get_attribute(nullptr, host, cluster, "Q35_NUMA_PCIE", q35_numa_topo);

        get_attribute(vm, host, cluster, "FEATURES", "PCIHOLE64", pcihole64);

        if ( pcihole64 > 0 )
        {
            file << "\t\t<controller index='0' type='pci' model='pcie-root'>" << endl;
            file << "\t\t\t<pcihole64 unit='KiB'>" << pcihole64 << "</pcihole64>" << endl;
            file << "\t\t</controller>" << endl;
        }
        else
        {
            file << "\t\t<controller index='0' type='pci' model='pcie-root'/>" << endl;
        }

        if (switched)
        {
            HostShareCapacity sr;

            vm->get_capacity(sr);

            const auto error = pci_switch_layout(*vm, host, cluster, sr, file);

            if (!error.empty())
            {
                vm->log("VMM", Log::ERROR, error);
                return -1;
            }
        }
        else if (nodes.empty() || !q35_numa_topo) //Flat PCI hierarchy
        {
            int idx;

            for (idx=1; idx<=q35_root_ports; ++idx)
            {
                file << "\t\t<controller type='pci' index='" << idx
                     << "' model='pcie-root-port'/>" << endl;
            }

            file << "\t\t<controller type='pci' index='" << idx
                 << "' model='pcie-to-pci-bridge'/>" << endl;
        }
        else //PCIe expander bus in each NUMA node
        {
            ostringstream to_h_s;
            unsigned int bus_i;
            int total_nodes = 0;

            file << "\t\t<controller type='pci' index='1' model='pcie-root-port'/>" << endl;

            file << "\t\t<controller type='pci' index='2' model='pcie-to-pci-bridge'/>" << endl;

            for (unsigned int i = 0; i < nodes.size(); i++)
            {
                int cpu = 0;
                int mem = 0;

                nodes[i]->vector_value("TOTAL_CPUS", cpu);
                nodes[i]->vector_value("MEMORY", mem);

                if ( cpu == 0 || mem == 0 ) //empty nodes does not have pci devices
                {
                    continue;
                }

                total_nodes++;

                bus_i = 3 + i * 9;

                to_h_s.str("");
                to_h_s.clear();

                to_h_s << showbase << setfill('0') << hex << setw(4)
                       << (0x20 + 0x10 * i);

                string bus_i_s = to_h_s.str();

                //PCIe expander bus in NUMA node i
                file << "\t\t<controller type='pci' index='"<< bus_i <<"'"
                     << " model='pcie-expander-bus'>" << endl
                     << "\t\t\t<target busNr='" << bus_i_s << "'>" << endl
                     << "\t\t\t\t<node>" << i << "</node>" << endl
                     << "\t\t\t</target>" << endl
                     << "\t\t</controller>" << endl;

                //8 PCIe root ports
                for (unsigned int j = 0; j < 8; j++)
                {
                    unsigned int root_i = bus_i + 1 + j;

                    file << "\t\t<controller type='pci' index='" << root_i << "'"
                         << " model='pcie-root-port'>" << endl
                         << "\t\t\t<address type='pci' bus='" << bus_i << "'"
                         << " slot='0' function='" << j << "'";

                    if ( j == 0) file << " multifunction='on'";

                    file << "/>" << endl;

                    file << "\t\t</controller>" << endl;
                }
            }

            int ddev = 0;

            bus_i = 3 + total_nodes * 9;

            for (auto &pci_dev: pci)
            {
                string root = pci_dev->vector_value("ROOT");

                if ( root.empty() || root != "dedicated")
                {
                    continue;
                }

                string numa_node = pci_dev->vector_value("NUMA_NODE");
                bool iommu       = false;

                pci_dev->vector_value("IOMMU", iommu);

                to_h_s.str("");
                to_h_s.clear();

                to_h_s << showbase << setfill('0') << hex << setw(4)
                       << (0xA0 + 0x08 * ddev);

                string bus_i_s = to_h_s.str();

                //dedicated bus, root port for the device
                file << "\t\t<controller type='pci' index='"<< bus_i <<"'"
                     << " model='pcie-expander-bus'>" << endl
                     << "\t\t\t<target busNr='" << bus_i_s << "'>" << endl
                     << "\t\t\t\t<node>" << numa_node << "</node>" << endl
                     << "\t\t\t</target>" << endl
                     << "\t\t</controller>" << endl;

                file << "\t\t<controller type='pci' index='" << bus_i+1 << "'"
                     << " model='pcie-root-port'>" << endl
                     << "\t\t\t<address type='pci' bus='" << bus_i << "'"
                     << " slot='0' function='0x0'/>" << endl
                     << "\t\t</controller>" << endl;

                //dedicated iommu for the device
                if ( iommu && iommu_mode == "device" )
                {
                    file << "\t\t<iommu model='" << iommu_model << "'>\n"
                         << "\t\t\t<driver pciBus='" << bus_i <<"'" << iommu_opt << "/>\n"
                         << "\t\t</iommu>\n";
                }

                bus_i += 2;
                ddev  += 1;
            }
        }
    }

    // ------------------------------------------------------------------------
    // PCI Passthrough
    // ------------------------------------------------------------------------
    string pci_devices;

    for (int i=0; i < num ; i++)
    {
        domain  = pci[i]->vector_value("DOMAIN");
        bus     = pci[i]->vector_value("BUS");
        slot    = pci[i]->vector_value("SLOT");
        func    = pci[i]->vector_value("FUNCTION");

        vm_domain  = pci[i]->vector_value("VM_DOMAIN");
        vm_bus     = pci[i]->vector_value("VM_BUS");
        vm_slot    = pci[i]->vector_value("VM_SLOT");
        vm_func    = pci[i]->vector_value("VM_FUNCTION");
        vm_index   = pci[i]->vector_value("VM_BUS_INDEX");

        string uuid = pci[i]->vector_value("UUID");
        string mdev = pci[i]->vector_value("MDEV_MODE");

        string acpi_nodes = pci[i]->vector_value("ACPI_NODES");

        bool iommufd = false;

        pci[i]->vector_value("IOMMUFD", iommufd);

        string _vendor = pci[i]->vector_value("VENDOR");
        one_util::tolower(_vendor);

        string _device = pci[i]->vector_value("DEVICE");
        one_util::tolower(_device);

        string _class = pci[i]->vector_value("CLASS");
        one_util::tolower(_class);

        string pci_device = _vendor + ":" + _device + ":" + _class;

        if (pci_devices.empty())
        {
            pci_devices = pci_device;
        }
        else
        {
            pci_devices += "," + pci_device;
        }

        one_util::tolower(mdev);

        if ( domain.empty() || bus.empty() || slot.empty() || func.empty() )
        {
            vm->log("VMM", Log::WARNING,
                    "DOMAIN, BUS, SLOT and FUNC must be defined for PCI "
                    "passthrough. Ignored.");
            continue;
        }

        if ( !uuid.empty() && (mdev == "legacy" || mdev.empty()) )
        {
            file << "\t\t<hostdev mode='subsystem' type='mdev' model='vfio-pci'>\n";
            file << "\t\t\t<source>\n";
            file << "\t\t\t\t<address "
                 << " uuid="   << one_util::escape_xml_attr(uuid)
                 << "/>\n";
            file << "\t\t\t</source>\n";
        }
        else
        {
            file << "\t\t<hostdev mode='subsystem' type='pci' ";

            if ( mdev == "nvidia" )
            {
                file << "managed='no'>\n";
            }
            else
            {
                file << "managed='yes'>\n";
            }

            file << "\t\t\t<source>\n";
            file << "\t\t\t\t<address "
                 << " domain="   << one_util::escape_xml_attr("0x" + domain)
                 << " bus="      << one_util::escape_xml_attr("0x" + bus)
                 << " slot="     << one_util::escape_xml_attr("0x" + slot)
                 << " function=" << one_util::escape_xml_attr("0x" + func)
                 << "/>\n";
            file << "\t\t\t</source>\n";
        }

        if (iommufd)
        {
            file << "\t\t\t<driver iommufd='yes'/>\n";
        }

        if (!acpi_nodes.empty())
        {
            file << "\t\t\t<acpi nodeset="
                 << one_util::escape_xml_attr(acpi_nodes) << "/>\n";
        }

        if (!vm_index.empty())
        {
            file << "\t\t\t<address type='pci'"
                 << " domain='0x0000' slot='0x00' function='0x0' "
                 << " bus=" << one_util::escape_xml_attr(vm_index)
                 << "/>\n";
        }
        else if (!vm_domain.empty() && !vm_bus.empty() && !vm_slot.empty() &&
             !vm_func.empty())
        {
            file << "\t\t\t<address type='pci'"
                 << " domain="   << one_util::escape_xml_attr(vm_domain)
                 << " bus="      << one_util::escape_xml_attr(vm_bus)
                 << " slot="     << one_util::escape_xml_attr(vm_slot)
                 << " function=" << one_util::escape_xml_attr(vm_func)
                 << "/>\n";
        }

        file << "\t\t</hostdev>" << endl;
    }

    string tpm_model;
    get_attribute(vm, host, cluster, "TPM", "MODEL", tpm_model);

    if (!tpm_model.empty())
    {
        file << "\t\t<tpm model='" << tpm_model << "'>\n"
             << "\t\t\t<backend type='emulator' version='2.0'/>\n"
             << "\t\t</tpm>\n";
    }

    file << "\t</devices>" << endl;

    // ------------------------------------------------------------------------
    // Write memory backing (may have been updated by disk processing, e.g. virtiofs)
    // Must be at domain level, not inside <devices>
    // ------------------------------------------------------------------------
    if (hpsz_kb != 0 || is_fs)
    {
        std::ostringstream mboss;

        mboss << "\t<memoryBacking>\n";

        if (hpsz_kb != 0)
        {
            mboss << "\t\t<hugepages>\n";
            mboss << "\t\t\t<page size=" << one_util::escape_xml_attr(hpsz_kb) << "/>\n";
            mboss << "\t\t</hugepages>\n";
        }
        else
        {
            mboss << "\t\t<source type='memfd'/>\n";
        }

        // Note: When a FileSystem disk is present MEMROY_ACCESS (if set) needs
        // to be shared (set in memAccess in each NUMA node). Default to shared
        // when a FileSystem disk is present.
        if (is_fs)
        {
            mboss << "\t\t<access mode='shared'/>\n";
        }

        mboss << "\t</memoryBacking>\n";

        file << mboss.str();
    }

    // ------------------------------------------------------------------------
    // Features
    // ------------------------------------------------------------------------

    get_attribute(vm, host, cluster, "FEATURES", "PAE", pae);
    get_attribute(vm, host, cluster, "FEATURES", "ACPI", acpi);
    get_attribute(vm, host, cluster, "FEATURES", "APIC", apic);
    get_attribute(vm, host, cluster, "FEATURES", "HYPERV", hyperv);
    get_attribute(vm, host, cluster, "FEATURES", "LOCALTIME", localtime);
    get_attribute(vm, host, cluster, "FEATURES", "GUEST_AGENT", guest_agent);
    get_attribute(vm, host, cluster, "FEATURES", "GIC", gic);
    get_attribute(vm, host, cluster, "FEATURES", "RAS", ras);

    if ( acpi || pae || apic || hyperv || boot_secure || !gic.empty())
    {
        file << "\t<features>" << endl;

        if ( pae )
        {
            file << "\t\t<pae/>" << endl;
        }

        if ( acpi && (arch != "aarch64" || is_uefi || is_efi_auto) )
        {
            file << "\t\t<acpi/>" << endl;
        }

        if ( apic )
        {
            file << "\t\t<apic/>" << endl;
        }

        if ( hyperv )
        {
            get_attribute(vm, host, cluster, "HYPERV_OPTIONS", hyperv_options);

            file << "\t\t<hyperv>" << endl;
            file << hyperv_options << endl;
            file << "\t\t</hyperv>" << endl;
        }

        if ( boot_secure )
        {
            file << "\t\t<smm state=\"on\"/>" << endl;
        }

        if (!gic.empty())
        {
            file << "\t\t<gic version=\"" << gic << "\"/>" << endl;
        }

        if (ras)
        {
            file << "\t\t<ras state=\"on\"/>" << endl;
        }

        file << "\t</features>" << endl;
    }

    if ( localtime || hyperv )
    {
        string htimers;

        get_attribute(vm, host, cluster, "HYPERV_TIMERS", htimers);

        file << "\t<clock";

        if ( localtime )
        {
            file << " offset='localtime'>" << endl;
        }
        else //UTC is set as the clock offset by default
        {
            file << " offset='utc'>" << endl;
        }

        if (!htimers.empty())
        {
            file << htimers << endl;
        }

        file << "\t</clock>" << endl;
    }

    if ( guest_agent )
    {
        file << "\t<devices>" << endl
             << "\t\t<channel type='unix'>" << endl
             << "\t\t\t<source mode='bind'/>"
             << "<target type='virtio' name='org.qemu.guest_agent.0'/>" << endl
             << "\t\t</channel>" << endl
             << "\t</devices>" << endl;
    }

    // ------------------------------------------------------------------------
    // Memory encryption
    // ------------------------------------------------------------------------

    num = vm->get_template_attribute("MEMORY_ENCRYPTION", memory_encryption);

    for (int i = 0; i < num; i++)
    {
        type = memory_encryption[i]->vector_value("TYPE");

        // AMD SEV/SEV-ES
        if (type.find("SEV") != string::npos && !one_util::icasecmp(type, "SEV-SNP"))
        {
            // https://libvirt.org/formatdomain.html#launch-security.
            // Setup policy bitmask, debug disallowed, key_sharing_disallowed
            uint32_t policy = POLICY_DEBUG_DISALLOWED | POLICY_KEY_SHARING_DISALLOWED;

            if (one_util::icasecmp(type, "SEV-ES"))
            {
                policy |= POLICY_SEV_ES_REQUIRED;
            }

            file << "\t<launchSecurity type='sev'>" << endl
                 << "\t\t<policy>0x"
                 << hex << setw(8) << setfill('0') << policy
                 << "</policy>" << endl
                 << "\t</launchSecurity>" << endl;

            // Prevent qemu failing to allocate memory
            int mem_tune_offset = 256;

            get_attribute(vm, nullptr, nullptr, "MEMORY_TUNE_OFFSET", mem_tune_offset);

            file << "\t<memtune>\n"
                 << "\t\t<hard_limit unit='MiB'>"
                 << (memory + mem_tune_offset)
                 << "</hard_limit>\n"
                 << "\t</memtune>\n";
        }
        else  // SEV-SNP, Intel TDX...
        {
            vm->log("VMM", Log::WARNING,
                "Memory encryption " + type + " is not supported or undefined, ignored.");
        }
    }

    // ------------------------------------------------------------------------
    // Raw KVM attributes
    // ------------------------------------------------------------------------
    num = vm->get_template_attribute("RAW", raw);

    for (int i=0; i<num; i++)
    {
        type = raw[i]->vector_value("TYPE");

        if ( one_util::icasecmp(type, "KVM") )
        {
            data = raw[i]->vector_value("DATA");
            file << "\t" << data << endl;
        }
    }

    get_attribute(nullptr, host, cluster, "RAW", default_raw);

    if ( !default_raw.empty() )
    {
        file << "\t" << default_raw << endl;
    }

    // ------------------------------------------------------------------------
    // Metadata used by drivers
    // ------------------------------------------------------------------------
    file << "\t<metadata>\n"
         << "\t\t<one:vm xmlns:one=\"http://opennebula.org/xmlns/libvirt/1.0\">\n"
         << "\t\t\t<one:system_datastore>"
         << one_util::escape_xml(vm->get_system_dir())
         << "</one:system_datastore>\n"
         << "\t\t\t<one:name>"
         << one_util::escape_xml(vm->get_name())
         << "</one:name>\n"
         << "\t\t\t<one:uname>"
         << one_util::escape_xml(vm->get_uname())
         << "</one:uname>\n"
         << "\t\t\t<one:uid>"
         << vm->get_uid()
         << "</one:uid>\n"
         << "\t\t\t<one:gname>"
         << one_util::escape_xml(vm->get_gname())
         << "</one:gname>\n"
         << "\t\t\t<one:gid>"
         << vm->get_gid()
         << "</one:gid>\n"
         << "\t\t\t<one:opennebula_version>"
         << Nebula::instance().code_version()
         << "</one:opennebula_version>\n"
         << "\t\t\t<one:stime>"
         << vm->get_stime()
         << "</one:stime>\n"
         << "\t\t\t<one:deployment_time>"
         << time(0)
         << "</one:deployment_time>\n"
         << "\t\t\t<one:pci_devices>"
         << pci_devices
         << "</one:pci_devices>\n"
         << "\t\t</one:vm>\n"
         // << "\t\t<opennebula>\n" << vm->to_xml(vm_xml) << "\t\t</opennebula>\n"
         << "\t</metadata>\n";

    file << "</domain>" << endl;

    return 0;
}
