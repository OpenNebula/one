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
#include "VirtualMachine.h"
#include "VirtualMachineManager.h"
#include "LibVirtDriver.h"
#include "VirtualNetworkPool.h"
#include "DatastorePool.h"
#include "ImagePool.h"
#include "NebulaLog.h"
#include "NebulaUtil.h"
#include "Snapshots.h"
#include "HostShare.h"
#include "Nebula.h"

#include "vm_file_var_syntax.h"
#include "vm_var_syntax.h"
#include "vm_var_parser.h"

#include <array>
#include <sstream>

using namespace std;

/* -------------------------------------------------------------------------- */
/* Parser constanta                                                           */
/* -------------------------------------------------------------------------- */

const char*  VirtualMachine::VROUTER_ATTRIBUTES[] =
{
    "VROUTER_ID",
    "VROUTER_KEEPALIVED_ID",
    "VROUTER_KEEPALIVED_PASSWORD"
};
const int VirtualMachine::NUM_VROUTER_ATTRIBUTES = 3;

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */
/**
 *  Generates image attributes (DS_ID, TM_MAD, SOURCE...) for KERNEL and
 *  INITRD files.
 *    @param os attribute of the VM template
 *    @param base_name of the attribute "KERNEL", or "INITRD"
 *    @param base_type of the image attribute KERNEL, RAMDISK
 *    @param error_str Returns the error reason, if any
 *    @return 0 on succes
 */
int VirtualMachine::set_os_file(VectorAttribute* os, const string& base_name,
                                Image::ImageType base_type, string& error_str)
{
    vector<int>  img_ids;
    Nebula& nd = Nebula::instance();

    ImagePool * ipool = nd.get_ipool();

    int img_id;

    Image::ImageType  type;
    Image::ImageState st;

    DatastorePool * ds_pool = nd.get_dspool();
    int             ds_id;

    string attr;
    string base_name_ds     = base_name + "_DS";
    string base_name_id     = base_name + "_DS_ID";
    string base_name_source = base_name + "_DS_SOURCE";
    string base_name_ds_id  = base_name + "_DS_DSID";
    string base_name_tm     = base_name + "_DS_TM";
    string base_name_cluster= base_name + "_DS_CLUSTER_ID";

    string type_str;

    attr = os->vector_value(base_name_ds);

    if ( attr.empty() )
    {
        return 0;
    }

    if ( parse_file_attribute(attr, img_ids, error_str) != 0 )
    {
        return -1;
    }

    if ( img_ids.size() != 1 )
    {
        error_str = "Only one FILE variable can be used in: " + attr;
        return -1;
    }

    img_id = img_ids.back();

    auto img = ipool->get_ro(img_id);

    if ( img == nullptr )
    {
        error_str = "Image no longer exists in attribute: " + attr;
        return -1;
    }

    st = img->get_state();

    ds_id = img->get_ds_id();
    type  = img->get_type();

    os->remove(base_name);

    os->replace(base_name_id,     img->get_oid());
    os->replace(base_name_source, img->get_source());
    os->replace(base_name_ds_id,  img->get_ds_id());

    img.reset();

    type_str = Image::type_to_str(type);

    if ( type != base_type )
    {
        ostringstream oss;

        oss << base_name << " needs an image of type "
            << Image::type_to_str(base_type) << " and not "
            << type_str;

        error_str = oss.str();
        return -1;
    }

    if ( st != Image::READY )
    {
        ostringstream oss;

        oss << type_str << " Image '" << img_id << " 'not in READY state.";

        error_str = oss.str();
        return -1;
    }

    auto ds = ds_pool->get_ro(ds_id);

    if ( ds == nullptr )
    {
        error_str = "Associated datastore for image does not exist";
        return -1;
    }

    os->replace(base_name_tm, ds->get_tm_mad());

    const set<int>& cluster_ids = ds->get_cluster_ids();

    if (!cluster_ids.empty())
    {
        os->replace(base_name_cluster, one_util::join(cluster_ids, ','));
    }

    return 0;
}

/* -------------------------------------------------------------------------- */

int VirtualMachine::parse_os(string& error_str)
{
    int num;
    int rc;

    vector<Attribute *> os_attr;
    VectorAttribute *   os;

    num = user_obj_template->remove("OS", os_attr);

    for (auto attr : os_attr)
    {
        obj_template->set(attr);
    }

    if ( num == 0 )
    {
        os = new VectorAttribute("OS");
        obj_template->set(os);
    }
    else if ( num > 1 )
    {
        error_str = "Only one OS attribute can be defined.";
        return -1;
    }
    else
    {
        os = dynamic_cast<VectorAttribute *>(os_attr[0]);
    }

    if ( os == 0 )
    {
        error_str = "Internal error parsing OS attribute.";
        return -1;
    }

    rc = set_os_file(os, "KERNEL", Image::KERNEL, error_str);

    if ( rc != 0 )
    {
        return -1;
    }

    rc = set_os_file(os, "INITRD", Image::RAMDISK, error_str);

    string uuid = os->vector_value("UUID");

    if (uuid.empty())
    {
        uuid = one_util::uuid();
        os->replace("UUID", uuid);
    }

    if ( rc != 0 )
    {
        return -1;
    }

    /**
     * Get default MACHINE from vmm_exec_kvm.conf
     */
    string machine = os->vector_value("MACHINE");

    if (machine.empty())
    {
        VirtualMachineManager * vmm = Nebula::instance().get_vmm();

        if ( vmm != nullptr )
        {
            const LibVirtDriver * vmmd = dynamic_cast<const LibVirtDriver *>(vmm->get("kvm"));

            if ( vmmd != nullptr )
            {
                string drv_machine;

                vmmd->get_default("OS", "MACHINE", drv_machine);

                if (!drv_machine.empty())
                {
                    os->replace("MACHINE", drv_machine);
                }
            }
        }
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualMachine::parse_features(Template * tmpl, string& err)
{
    VectorAttribute * features;

    if (tmpl == nullptr)
    {
        features = user_obj_template->get("FEATURES");
    }
    else
    {
        features = tmpl->get("FEATURES");
    }

    string value;
    bool   bvalue;

    if ( features == 0 )
    {
        return 0;
    }

    static constexpr std::array<const char *, 8> bool_features = {
        "PAE",
        "ACPI",
        "APIC",
        "HYPERV",
        "LOCALTIME",
        "GUEST_AGENT",
        "RAS",
        "MIGRATE_COMPRESSED"
    };

    for (const auto& name : bool_features)
    {
        if ( features->vector_value(name, bvalue) == 0 )
        {
            features->replace(name, bvalue);
        }
    }

    value = features->vector_value("GIC");

    if ( !value.empty() )
    {
        if ( value != "2" && value != "3" )
        {
            value = "host";
        }

        features->replace("GIC", value);
    }

    value = features->vector_value("MIGRATE_AUTO_CONVERGE");

    if ( !value.empty() )
    {
        string normalized;

        auto parts = one_util::split(value, ',', false);

        if ( parts.empty() || parts.size() > 2 )
        {
            err = "Wrong FEATURES/MIGRATE_AUTO_CONVERGE value: \"" + value +
                  "\". Expected initial[,increment]";
            return -1;
        }

        for (const auto& raw_part : parts)
        {
            auto part = one_util::trim(raw_part);

            if ( part.empty() || one_util::regex_match("^[0-9]+$", part.c_str()) != 0 )
            {
                err = "Wrong FEATURES/MIGRATE_AUTO_CONVERGE value: \"" + value +
                      "\". Expected initial[,increment]";

                return -1;
            }

            auto rate = one_util::string_to_unsigned<unsigned int>(part);

            if ( rate > 100 )
            {
                err = "Wrong FEATURES/MIGRATE_AUTO_CONVERGE value: \"" + value +
                      "\". Initial and increment values must be between 0 and 100";

                return -1;
            }

            if ( !normalized.empty() )
            {
                normalized += ",";
            }

            normalized += part;
        }

        features->replace("MIGRATE_AUTO_CONVERGE", normalized);
    }

    if ( tmpl == nullptr )
    {
        vector<Attribute *> features_attr;

        user_obj_template->remove("FEATURES", features_attr);

        obj_template->set(features_attr);
    }

    return 0;
}


/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualMachine::parse_defaults(string& error_str, Template * tmpl)
{
    vector<unique_ptr<VectorAttribute>> defaults;

    const int num = tmpl->remove("NIC_DEFAULT", defaults);

    if (num == 0)
    {
        return 0;
    }

    if (num > 1)
    {
        error_str = "Only one NIC_DEFAULT attribute can be defined.";
        return -1;
    }

    if (defaults.empty())
    {
        error_str = "Wrong format for NIC_DEFAULT attribute.";
        return -1;
    }

    // Keep network selection and PCI switch membership explicit on each NIC.
    static const vector<string> forbidden = {
        "NETWORK_ID", "NETWORK", "NETWORK_UID", "NETWORK_UNAME",
        "SWITCH", "PCIE_SWITCH"
    };

    auto& nic_default = defaults.front();

    for (const auto& name : forbidden)
    {
        if (!nic_default->vector_value(name).empty())
        {
            error_str = "Attribute " + name + " is not allowed inside NIC_DEFAULT.";
            return -1;
        }
    }

    obj_template->set(nic_default.release());

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualMachine::parse_vrouter(string& error_str, Template * tmpl)
{
    string st;

    for (int i = 0; i < NUM_VROUTER_ATTRIBUTES; i++)
    {
        tmpl->get(VROUTER_ATTRIBUTES[i], st);

        if (!st.empty())
        {
            obj_template->replace(VROUTER_ATTRIBUTES[i], st);
        }

        tmpl->erase(VROUTER_ATTRIBUTES[i]);
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualMachine::check_pci_attributes(VectorAttribute * pci, string& error_str)
{
    // regex for libvirt nodeset syntax e.g. 1,2-6,8
    const char* nodeset_pattern = "^[0-9]+(-[0-9]+)?(,[0-9]+(-[0-9]+)?)*$";

    static std::vector<std::string> attrs = {"VENDOR", "DEVICE", "CLASS"};
    bool   found = false;

    for (const auto& attr: attrs)
    {
        unsigned int val;
        int rc = HostSharePCI::get_pci_value(attr.c_str(), pci, val);

        if (rc == -1)
        {
            error_str = "Wrong Hex value for PCI attribute " + attr;
            return -1;
        }
        else if ( rc != 0 )
        {
            found = true;
        }
    }

    const string& saddr = pci->vector_value("SHORT_ADDRESS");
    const string& pf_ifname = pci->vector_value("PF_IFNAME");
    const string& pf_address = pci->vector_value("PF_ADDRESS");

    if (!pf_ifname.empty() && !pf_address.empty())
    {
        error_str = "PF_IFNAME and PF_ADDRESS cannot be set together";
        return -1;
    }

    int selectors = found + !saddr.empty() +
                    (!pf_ifname.empty() || !pf_address.empty());

    if (selectors == 0)
    {
        error_str = "SHORT_ADDRESS, DEVICE, VENDOR, CLASS, PF_IFNAME or "
                    "PF_ADDRESS must be defined for PCI.";
        return -1;
    }
    else if (selectors > 1)
    {
        error_str = "Only one of SHORT_ADDRESS, DEVICE/VENDOR/CLASS or "
                    "PF_IFNAME/PF_ADDRESS can be defined for PCI.";
        return -1;
    }

    string root = pci->vector_value("ROOT");

    if (!root.empty())
    {
        one_util::tolower(root);

        if ( root != "shared" && root != "dedicated" )
        {
            error_str = "Unknown PCI root mode, has to be SHARED or DEDICATED";
            return -1;
        }

        pci->replace("ROOT", root);
    }

    string acpi_nodes = pci->vector_value("ACPI_NODES");

    if (!acpi_nodes.empty())
    {
        if (one_util::regex_match(nodeset_pattern, acpi_nodes.c_str()) != 0)
        {
            error_str = "Invalid nodeset specification in ACPI_NODES";
            return -1;
        }

        pci->replace("ACPI_NODES", acpi_nodes);
    }

    // Save default passthrough bus in PCI if not set
    string bus = pci->vector_value("VM_BUS");

    if ( bus.empty() )
    {
        Nebula& nd = Nebula::instance();

        nd.get_configuration_attribute("PCI_PASSTHROUGH_BUS", bus);

        pci->replace("VM_BUS", bus);
    }
    else
    {
        unsigned int ibus;
        istringstream iss(bus);

        iss >> hex >> ibus;

        if (iss.fail() || !iss.eof())
        {
            error_str = "Wrong VM_BUS in PCI attribute";
            return -1;
        }
    }

    // Clear PCI allocation parameters
    static vector<string> rm_attr = {
        "DOMAIN",
        "BUS",
        "SLOT",
        "FUNCTION",
        "ADDRESS",
        "PREV_ADDRESS",
        "NUMA_NODE",
        "UUID",
        "MDEV_MODE",
        "PCIE_SWITCH"
    };

    for (const auto& attr : rm_attr)
    {
        pci->remove(attr);
    }

    return 0;
}

int VirtualMachine::parse_pci(string& error_str, Template * tmpl)
{
    vector<VectorAttribute *> array_pci;

    int pci_id = 0;

    tmpl->remove("PCI", array_pci);

    for (auto it = array_pci.begin(); it !=array_pci.end(); ++it, ++pci_id)
    {
        (*it)->replace("PCI_ID", pci_id);

        obj_template->set(*it);
    }

    const auto labels = HostSharePCI::switch_labels(array_pci);

    for (auto& attr : array_pci)
    {
        // Only devices sharing a switch need an exact physical address.
        if (labels.contains(attr->vector_value("SWITCH")) &&
            attr->vector_value("SHORT_ADDRESS").empty())
        {
            error_str = "PCI SWITCH requires SHORT_ADDRESS.";
            return -1;
        }

        if ( check_pci_attributes(attr, error_str) != 0 )
        {
            return -1;
        }
    }

    if (!labels.empty())
    {
        if (!test_machine_type(obj_template->get("OS"), {"q35", "virt"}))
        {
            error_str = "PCI SWITCH requires a Q35 or virt machine.";
            return -1;
        }

        for (auto * pci : array_pci)
        {
            if (pci->vector_value("ROOT") == "dedicated")
            {
                error_str = "PCI SWITCH cannot be combined with ROOT=dedicated in the same VM.";
                return -1;
            }
            if (pci->value().contains("VM_BUS_INDEX") || pci->value().contains("VM_ADDRESS"))
            {
                error_str = "VM_BUS_INDEX and VM_ADDRESS are assigned by PCI SWITCH.";
                return -1;
            }
        }
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualMachine::parse_graphics(string& error_str, Template * tmpl)
{
    vector<unique_ptr<VectorAttribute>> vgraphics;

    if (tmpl->remove("GRAPHICS", vgraphics) == 0 || vgraphics.empty())
    {
        return 0;
    }

    VectorAttribute * graphics = vgraphics.begin()->release();

    obj_template->erase("GRAPHICS");
    obj_template->set(graphics);

    if ( !graphics->vector_value("PORT").empty() )
    {
        unsigned int port;

        int rc = graphics->vector_value("PORT", port);

        if (rc == -1 || port > 65535 )
        {
            error_str = "Wrong PORT number in GRAPHICS attribute";
            return -1;
        }
    }

    bool random_passwd;
    graphics->vector_value("RANDOM_PASSWD", random_passwd);

    string password = graphics->vector_value("PASSWD");

    if ( random_passwd && password.empty() )
    {
        password = one_util::random_password();

        graphics->replace("PASSWD", password);
    }

    string type = graphics->vector_value("TYPE");
    one_util::tolower(type);

    if ( type == "spice" && password.size() > MAX_SPICE_PASSWD_LENGTH )
    {
        // Spice password must be 59 characters maximum
        graphics->replace("PASSWD", password.substr(0, MAX_SPICE_PASSWD_LENGTH));
    }
    else if ( type == "vnc" && password.size() > MAX_VNC_PASSWD_LENGTH )
    {
        // Vnc password must be 8 characters maximum
        graphics->replace("PASSWD", password.substr(0, MAX_VNC_PASSWD_LENGTH));
    }

    return 0;
}

int VirtualMachine::parse_video(string& error_str, Template * tmpl)
{
    vector<unique_ptr<VectorAttribute>> vvideo;

    if (tmpl->remove("VIDEO", vvideo) == 0 || vvideo.empty())
    {
        return 0;
    }

    VectorAttribute* video = vvideo.begin()->release();

    obj_template->erase("VIDEO");

    obj_template->set(video);

    string vtype = video->vector_value("TYPE");

    if ( vtype.empty() )
    {
        error_str = "Video TYPE is required";
        return -1;
    }

    one_util::tolower(vtype);

    if ( vtype != "vga" && vtype != "cirrus" && vtype != "none" && vtype != "virtio" )
    {
        error_str = "Invalid video TYPE, should be either: none, vga, cirrus, or virtio";
        return -1;
    }

    video->replace("TYPE", vtype);

    bool iommu = false;
    bool ats   = false;

    video->vector_value("IOMMU", iommu);
    video->vector_value("ATS", ats);

    if ((iommu || ats) && ( vtype != "virtio" ))
    {
        error_str = "IOMMU and ATS are only available for virtio TYPE";
        return -1;
    }

    const string& vram_s = video->vector_value("VRAM");

    if ( !vram_s.empty() )
    {
        unsigned int vram;

        int rc = video->vector_value("VRAM", vram);

        if ( vram < 1024 || rc == -1 )
        {
            error_str = "Invalid VRAM value in VIDEO attribute, must be >= 1024";
            return -1;
        }
    }

    string resolution = video->vector_value("RESOLUTION");

    if ( !resolution.empty() &&
         one_util::regex_match("^[0-9]+x[0-9]+$", resolution.c_str()) != 0)
    {
        error_str = "Invalid RESOLUTION string format";
        return -1;
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualMachine::parse_requirements(string& error_str)
{
    int rc, num;

    vector<Attribute *> array_reqs;
    SingleAttribute *   reqs;

    string              parsed;

    num = user_obj_template->remove("SCHED_REQUIREMENTS", array_reqs);

    if ( num == 0 ) // Compatibility with old REQUIREMENTS attribute
    {
        num = user_obj_template->remove("REQUIREMENTS", array_reqs);
    }
    else
    {
        user_obj_template->erase("REQUIREMENTS");
    }

    if ( num == 0 )
    {
        return 0;
    }
    else if ( num > 1 )
    {
        error_str = "Only one SCHED_REQUIREMENTS attribute can be defined.";
        goto error_cleanup;
    }

    reqs = dynamic_cast<SingleAttribute *>(array_reqs[0]);

    if ( reqs == 0 )
    {
        error_str = "Wrong format for SCHED_REQUIREMENTS attribute.";
        goto error_cleanup;
    }

    rc = parse_template_attribute(reqs->value(), parsed, error_str);

    if ( rc == 0 )
    {
        SingleAttribute * reqs_parsed;

        reqs_parsed = new SingleAttribute("SCHED_REQUIREMENTS", parsed);
        user_obj_template->set(reqs_parsed);
    }

    /* --- Delete old requirements attribute --- */

    delete array_reqs[0];

    return rc;

error_cleanup:
    for (int i = 0; i < num ; i++)
    {
        delete array_reqs[i];
    }

    return -1;
}

/* ------------------------------------------------------------------------ */
/* ------------------------------------------------------------------------ */

void VirtualMachine::parse_well_known_attributes()
{
    /*
     * List of meaningful attributes, used in other places and expected in
     * obj_template:
     *
     * DISK
     * NIC
     * VCPU
     * MEMORY
     * CPU
     * CONTEXT
     * OS
     * GRAPHICS
     * VIDEO
     *
     * INPUT
     * RAW
     * CLONING_TEMPLATE_ID
     * TOPOLOGY
     * NUMA_NODE
     */
    std::vector<std::string> names = {
        "INPUT",
        "RAW",
        "CLONING_TEMPLATE_ID",
        "TOPOLOGY",
        "NUMA_NODE",
        "HYPERV_OPTIONS",
        "SPICE_OPTIONS"
    };

    for (auto it = names.begin(); it != names.end() ; ++it)
    {
        vector<Attribute *> v_attr;

        user_obj_template->remove(*it, v_attr);

        for (auto jt=v_attr.begin(); jt != v_attr.end(); jt++)
        {
            obj_template->set(*jt);
        }
    }
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */
/* VirtualMachine Lex & YACC parser functions                                 */
/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualMachine::parse_template_attribute(const string& attribute,
                                             string&       parsed,
                                             string&       error_str)
{
    const char *  str;
    int           rc;
    ostringstream oss_parsed;
    char *        error_msg = 0;

    YY_BUFFER_STATE str_buffer = 0;
    yyscan_t        scanner = 0;

    vm_var_lex_init(&scanner);

    str        = attribute.c_str();
    str_buffer = vm_var__scan_string(str, scanner);

    if (str_buffer == 0)
    {
        log("VM", Log::ERROR, "Error setting scan buffer");
        return -1;
    }

    rc = vm_var_parse(this, &oss_parsed, &error_msg, scanner);

    vm_var__delete_buffer(str_buffer, scanner);

    vm_var_lex_destroy(scanner);

    if ( rc != 0 && error_msg != 0 )
    {
        ostringstream oss;

        oss << "Error parsing: " << attribute << ". " << error_msg;
        log("VM", Log::ERROR, oss);

        error_str = oss.str();

        free(error_msg);
    }

    parsed = oss_parsed.str();

    return rc;
}

/* -------------------------------------------------------------------------- */

int VirtualMachine::parse_file_attribute(string       attribute,
                                         vector<int>& img_ids,
                                         string&      error)
{
    const char *  str;
    int           rc;
    char *        error_msg = 0;

    size_t non_blank_pos;

    YY_BUFFER_STATE str_buffer = 0;
    yyscan_t        scanner = 0;

    //Removes leading blanks from attribute, these are not managed
    //by the parser as it is common to the other VM varibales
    non_blank_pos = attribute.find_first_not_of(" \t\n\v\f\r");

    if ( non_blank_pos != string::npos )
    {
        attribute.erase(0, non_blank_pos);
    }

    vm_var_lex_init(&scanner);

    str        = attribute.c_str();
    str_buffer = vm_var__scan_string(str, scanner);

    if (str_buffer == 0)
    {
        log("VM", Log::ERROR, "Error setting scan buffer");
        return -1;
    }

    rc = vm_file_var_parse(this, &img_ids, &error_msg, scanner);

    vm_var__delete_buffer(str_buffer, scanner);

    vm_var_lex_destroy(scanner);

    if ( rc != 0  )
    {
        ostringstream oss;

        if ( error_msg != 0 )
        {
            oss << "Error parsing: " << attribute << ". " << error_msg;
            free(error_msg);
        }
        else
        {
            oss << "Unknown error parsing: " << attribute << ".";
        }

        error = oss.str();
    }

    return rc;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualMachine::parse_cpu_model(Template * tmpl, string& error)
{
    vector<unique_ptr<VectorAttribute>> cm_attr;

    tmpl->remove("CPU_MODEL", cm_attr);

    if ( cm_attr.empty())
    {
        return 0;
    }

    if (VirtualMachineTemplate::validate_cpu_features(cm_attr.front().get(), error) != 0)
    {
        return -1;
    }

    obj_template->set(cm_attr.begin()->release());

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualMachine::parse_vector_attribute(const std::string& name,
                                           const std::vector<std::string>& required_keys,
                                           std::string& error)
{
    std::vector<VectorAttribute*> v_attr;
    bool fail = false;

    user_obj_template->remove(name, v_attr);

    for (auto& attr_ptr : v_attr)
    {
        for (const auto& key : required_keys)
        {
            if (attr_ptr->vector_value(key).empty())
            {
                error = name + " attribute is missing required key: " + key;
                fail  = true;
                break;
            }
        }

        if ( fail ) break;
    }

    if (fail)
    {
        for (VectorAttribute* p : v_attr)
        {
            delete p;
        }

        return -1;
    }

    for (VectorAttribute* attr_ptr : v_attr)
    {
        obj_template->set(attr_ptr);
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualMachine::parse_tpm(std::string& error)
{
    return parse_vector_attribute("TPM", {"MODEL"}, error);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualMachine::parse_memory_encryption(std::string& error)
{
    return parse_vector_attribute("MEMORY_ENCRYPTION", {"TYPE"}, error);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualMachine::parse_iommu(std::string &error, Template * tmpl)
{
    vector<unique_ptr<VectorAttribute>> viommu;

    if (tmpl->remove("IOMMU", viommu) == 0)
    {
        return 0;
    }

    VectorAttribute * iommu = (*viommu.begin()).release();

    obj_template->erase("IOMMU");
    obj_template->set(iommu);

    /* ---------------------------------------------------------------------- */
    /* IOMMU/MODEL                                                            */
    /* ---------------------------------------------------------------------- */
    string model = iommu->vector_value("MODEL");
    one_util::tolower(model);

    if (model != "intel" && model != "virtio" && model != "smmuv3" && model != "amd")
    {
        error = "Unknown IOMMU model; must be intel, virtio, smmuv3 or amd";
        return -1;
    }

    VectorAttribute * os = get_template_attribute("OS");
    string arch;
    bool   is_q35 = false;

    if ( os != nullptr )
    {
        arch   = os->vector_value("ARCH");
        is_q35 = test_machine_type(os, {"q35", "virt"});
    }

    if ((arch.empty() || arch != "aarch64") && model == "smmuv3" )
    {
        error = "IOMMU model smmuv3 requires ARM guests";
        return -1;
    }
    else if (!is_q35)
    {
        error = "IOMMU device requires a Q35/virt guest";
        return -1;
    }

    iommu->replace("MODEL", model);

    /* ---------------------------------------------------------------------- */
    /* IOMMU/MODE                                                             */
    /* ---------------------------------------------------------------------- */
    string mode = iommu->vector_value("MODE");
    one_util::tolower(mode);

    if (mode != "single" && mode != "device")
    {
        error = "Unknown IOMMU mode; must be single or device";
        return -1;
    }

    iommu->replace("MODE", mode);

    /* ---------------------------------------------------------------------- */
    /* IOMMU/OPTIONS                                                          */
    /* ---------------------------------------------------------------------- */
    static const std::set<std::string> IOMMU_DRIVER_KEYS = {
        "intremap",
        "caching_mode",
        "eim",
        "iotlb",
        "aw_bits",
        "dma_translation",
        "passthrough",
        "xtsup",
        "oas",
        "pasid",
        "ril",
        "ats",
        "accel",
        "cmdqv"
    };

    std::map<std::string, std::string> out;

    string options = iommu->vector_value("OPTIONS");

    if (!one_util::string_to_options(options, IOMMU_DRIVER_KEYS, out))
    {
        error = "Parse error in IOMMU options";
        return -1;
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualMachine::parse_topology(Template * tmpl, std::string &error)
{
    /**
     *   TOPOLOGY
     *      - NUMA_NODES: number of numa nodes
     *      - PIN_POLICY: CORE, THREAD, SHARED, NONE
     *      - THREADS
     *      - CORES
     *      - SOCKETS
     */
    std::vector<VectorAttribute *> numa_nodes;
    std::vector<VectorAttribute *> vtopol_a;

    VectorAttribute * vtopol = 0;

    tmpl->remove("TOPOLOGY", vtopol_a);

    if ( !vtopol_a.empty() )
    {
        auto it = vtopol_a.begin();
        vtopol  = *it;

        for ( ++it; it != vtopol_a.end(); ++it)
        {
            delete *it;
        }
    }

    tmpl->get("NUMA_NODE", numa_nodes);

    if ( vtopol == 0 && numa_nodes.empty() )
    {
        return 0;
    }

    if ( vtopol == 0 )
    {
        vtopol = new VectorAttribute("TOPOLOGY");
    }

    tmpl->set(vtopol);

    std::string pp_s = vtopol->vector_value("PIN_POLICY");

    HostShare::PinPolicy pp = HostShare::str_to_pin_policy(pp_s);

    int affinity;

    if (vtopol->vector_value("NODE_AFFINITY", affinity) == -1)
    {
        vtopol->remove("NODE_AFFINITY"); //remove in case of parse error
        affinity = -1;
    }

    if (pp != HostShare::PP_NONE && affinity != -1)
    {
        error = "NUMA node affinity cannot be set for pinned VMs";
        return -1;
    }

    /* ---------------------------------------------------------------------- */
    /* Set MEMORY, HUGEPAGE_SIZE, vCPU & update CPU for pinned VMS            */
    /* ---------------------------------------------------------------------- */
    unsigned long long memory;

    unsigned int vcpu = 0;
    unsigned int vcpu_max = 0;

    if (!tmpl->get("MEMORY", memory))
    {
        error = "VM has not MEMORY set";
        return -1;
    }

    if (!tmpl->get("VCPU", vcpu))
    {
        vcpu = 1;
        tmpl->replace("VCPU", 1);
    }

    if ( pp != HostShare::PP_NONE )
    {
        tmpl->replace("CPU", vcpu);
    }

    if (tmpl->get("VCPU_MAX", vcpu_max))
    {
        error = "VM with TOPOLOGY does not support CPU hotplug (VCPU_MAX)";
        return -1;
    }

    /* ---------------------------------------------------------------------- */
    /* Check topology for non pinned & pinned VMs                             */
    /*  - non-pinned VM needs to set SOCKETS, CORES and THREADS               */
    /*  - pinned VM                                                           */
    /*    1. Set sockets to number of NUMA_NODE or 1 if not given             */
    /*    2. core and thread given. Check consistency                         */
    /*    3. core given. Compute threads & check power of 2                   */
    /*    4. other combinations are set by the scheduler                      */
    /* ---------------------------------------------------------------------- */
    unsigned int s, c, t;

    s = c = t = 0;

    vtopol->vector_value("SOCKETS", s);
    vtopol->vector_value("CORES", c);
    vtopol->vector_value("THREADS", t);

    if ( pp == HostShare::PP_NONE )
    {
        if ( c == 0 && t == 0 && s == 0 )
        {
            //Generate a default topology
            vtopol->replace("SOCKETS", 1);
            vtopol->replace("CORES", vcpu);
            vtopol->replace("THREADS", 1);
        }
        else if ( c == 0 || t == 0 || s == 0 )
        {
            error = "Non-pinned VMs with a virtual topology needs to set "
                    " SOCKETS, CORES and THREADS numbers.";
            return -1;
        }
        else if ((s * c * t) != vcpu)
        {
            error = "Total threads per core and socket needs to match VCPU";
            return -1;
        }

        vtopol->replace("PIN_POLICY", "NONE");

        unsigned int hpsz = 0;

        vtopol->vector_value("HUGEPAGE_SIZE", hpsz);

        tmpl->erase("NUMA_NODE");

        if ( affinity != -1 || hpsz != 0) // Add a virtua NODE to set NUMA affinity
        {
            VectorAttribute * node = new VectorAttribute("NUMA_NODE");

            node->replace("TOTAL_CPUS", vcpu);
            node->replace("MEMORY", memory * 1024);

            tmpl->set(node);
        }

        return 0;
    }

    if ( s == 0 )
    {
        if ( numa_nodes.empty() )
        {
            s = 1;
        }
        else
        {
            s = numa_nodes.size();
        }

        vtopol->replace("SOCKETS", s);
    }

    if ( c != 0 && t != 0 && (s * c * t) != vcpu)
    {
        error = "Total threads per core and socket needs to match VCPU";
        return -1;
    }

    if ( t == 0 && c != 0 )
    {
        if ( vcpu%(c * s) != 0 )
        {
            error = "VCPU is not multiple of the total number of cores";
            return -1;
        }

        t = vcpu/(c * s);

        if ((t & (t - 1)) != 0 )
        {
            error = "Computed number of threads is not power of 2";
            return -1;
        }

        vtopol->replace("THREADS", t);
    }

    /* ---------------------------------------------------------------------- */
    /* Build NUMA_NODE stanzas for the given topology                         */
    /* ---------------------------------------------------------------------- */
    if (numa_nodes.empty()) // Automatic Homogenous Topology
    {
        if ( vcpu % s != 0 )
        {
            error = "VCPU is not multiple of the number of NUMA nodes";
            return -1;
        }

        if ( memory % s != 0 )
        {
            error = "MEMORY is not multiple of the number of NUMA nodes";
            return -1;
        }

        long long mem_node = memory / s;

        unsigned int cpu_node = vcpu / s;

        for (unsigned int i = 0 ; i < s ; ++i)
        {
            VectorAttribute * node = new VectorAttribute("NUMA_NODE");

            node->replace("TOTAL_CPUS", cpu_node);
            node->replace("MEMORY", mem_node * 1024);

            tmpl->set(node);
        }
    }
    else // Manual/Asymmetric Topology, NUMA_NODE array
    {
        // regex for NUMA nodeset distances e.g. 1:254,2-6:128,8:30
        const char* dst_pattern = "^[0-9]+(-[0-9]+)?:[0-9]+(,[0-9]+(-[0-9]+)?:[0-9]+)*$";

        unsigned long long node_mem = 0;
        unsigned int       node_cpu = 0;

        unsigned long long nmem;
        unsigned int       ncpu;

        string  dst;

        bool    distance_error = false;
        bool    capacity_error = false;

        std::vector<VectorAttribute *> new_nodes;

        for (auto it = numa_nodes.begin() ; it != numa_nodes.end() ; ++it)
        {
            ncpu = nmem = 0;

            (*it)->vector_value("TOTAL_CPUS", ncpu);
            (*it)->vector_value("MEMORY", nmem);

            dst = (*it)->vector_value("DISTANCE");

            if ((nmem == 0 && ncpu > 0) || (nmem > 0 && ncpu == 0))
            {
                capacity_error = true;
                break;
            }

            if (!dst.empty())
            {
                if ( one_util::regex_match(dst_pattern, dst.c_str()) != 0)
                {
                    distance_error = true;
                    break;
                }
            }

            VectorAttribute * node = new VectorAttribute("NUMA_NODE");

            node->replace("TOTAL_CPUS", ncpu);
            node->replace("MEMORY", nmem * 1024);

            if (!dst.empty()) node->replace("DISTANCE", dst);

            new_nodes.push_back(node);

            node_cpu += ncpu;
            node_mem += nmem;
        }

        tmpl->erase("NUMA_NODE");

        if (node_cpu != vcpu || node_mem != memory || distance_error || capacity_error)
        {
            for (auto it = new_nodes.begin(); it != new_nodes.end(); ++it)
            {
                delete *it;
            }
        }

        if (capacity_error)
        {
            error = "NUMA_NODE capacity cannot be MEMORY or CPU only";
            return -1;
        }

        if (distance_error)
        {
            error = "A NUMA_NODE includes a syntax error for DISTANCE attribute";
            return -1;
        }

        if (node_cpu != vcpu)
        {
            error = "Total CPUS of NUMA nodes is different from VM VCPU";
            return -1;
        }

        if (node_mem != memory)
        {
            error = "Total MEMORY of NUMA nodes is different from VM MEMORY";
            return -1;
        }

        tmpl->set(new_nodes);
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

bool VirtualMachine::is_pinned() const
{
    VectorAttribute * topology = obj_template->get("TOPOLOGY");

    if ( topology == 0 )
    {
        return false;
    }

    std::string pp_s = topology->vector_value("PIN_POLICY");

    HostShare::PinPolicy pp = HostShare::str_to_pin_policy(pp_s);

    return pp != HostShare::PP_NONE;
}
