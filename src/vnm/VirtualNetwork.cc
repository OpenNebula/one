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

#include "VirtualMachineNic.h"
#include "VirtualMachineTemplate.h"
#include "VirtualNetwork.h"
#include "VirtualNetworkPool.h"
#include "VirtualNetworkTemplate.h"
#include "AddressRange.h"
#include "PoolObjectAuth.h"
#include "LifeCycleManager.h"

#include "NebulaLog.h"
#include "NebulaUtil.h"
#include "Nebula.h"

#include <arpa/inet.h>
#include <algorithm>
#include <regex>

using namespace std;

namespace
{
const set<string> MIRROR_ATTRIBUTES = {
    "MIRROR_ID",
    "NAME",
    "PORTS",
    "VLANS",
    "DIRECTION",
    "TYPE",
    "DESCRIPTION",
    "OUTPUT_VLAN",
    "REMOTE_IP",
    "LOCAL_IP",
    "ERSPAN_TYPE",
    "ERSPAN_KEY",
    "ERSPAN_INDEX",
    "ERSPAN_HWID"
};

int parse_mirror_list(const string& value, int minimum, int maximum,
                      set<int>& result, string& error)
{
    result.clear();

    if (value.empty())
    {
        return 0;
    }

    for (const auto& raw : one_util::split(value, ',', false))
    {
        const string item = one_util::trim(raw);
        int number;

        if (!one_util::str_cast(item, number) ||
            number < minimum || number > maximum)
        {
            error = "Invalid list member '" + item + "'";
            return -1;
        }

        result.insert(number);
    }

    return 0;
}

int parse_mirror_ports(const string& value, set<pair<int, int>>& result,
                       string& error)
{
    result.clear();

    if (value.empty())
    {
        return 0;
    }

    for (const auto& raw : one_util::split(value, ',', false))
    {
        int vm_id;
        int nic_id;

        const string item    = one_util::trim(raw);
        const auto separator = item.find(':');

        if (separator == string::npos ||
            !one_util::str_cast(item.substr(0, separator), vm_id) ||
            !one_util::str_cast(item.substr(separator + 1), nic_id) ||
            vm_id < 0 || nic_id < 0)
        {
            error = "Invalid mirror port '" + item + "', expected VM_ID:NIC_ID";
            return -1;
        }

        result.emplace(vm_id, nic_id);
    }

    return 0;
}

string join_mirror_ports(const set<pair<int, int>>& ports)
{
    ostringstream oss;
    const char * separator = "";

    for (const auto& port : ports)
    {
        oss << separator << port.first << ':' << port.second;
        separator = ",";
    }

    return oss.str();
}

bool valid_ipv4(const string& address)
{
    in_addr parsed;
    return inet_pton(AF_INET, address.c_str(), &parsed) == 1;
}
}

/* ************************************************************************** */
/* Virtual Network :: Constructor/Destructor                                  */
/* ************************************************************************** */

VirtualNetwork::VirtualNetwork(int                      _uid,
                               int                      _gid,
                               const string&            _uname,
                               const string&            _gname,
                               int                      _umask,
                               int                      _pvid,
                               int                      _template_id,
                               const set<int>           &_cluster_ids,
                               unique_ptr<VirtualNetworkTemplate> _vn_template):
    PoolObjectSQL(-1, NET, "", _uid, _gid, _uname, _gname, one_db::vn_table),
    Clusterable(_cluster_ids),
    state(LOCK_CREATE),
    prev_state(INIT),
    bridge(""),
    vlan_id_automatic(false),
    outer_vlan_id_automatic(false),
    parent_vid(_pvid),
    template_id(_template_id),
    ar_pool(-1),
    vrouters("VROUTERS"),
    updated("UPDATED_VMS"),
    outdated("OUTDATED_VMS"),
    updating("UPDATING_VMS"),
    error("ERROR_VMS")
{
    if (_vn_template)
    {
        obj_template = std::move(_vn_template);
    }
    else
    {
        obj_template = make_unique<VirtualNetworkTemplate>();
    }

    set_umask(_umask);

    //-------------------- Init search xpath routes ---------------------------
    ObjectXML::paths = {
        "/VNET/TEMPLATE/",
        "/VNET/"
    };
};

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void VirtualNetwork::get_permissions(PoolObjectAuth& auths)
{
    PoolObjectSQL::get_permissions(auths);

    if (parent_vid != -1)
    {
        auths.disable_cluster_acl = true;
        auths.disable_all_acl     = true;
    }
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void VirtualNetwork::parse_vlan_id(const char * id_name, const char * auto_name,
                                   string& id, bool& auto_id)
{
    int int_id;

    if ( PoolObjectSQL::get_template_attribute(id_name, int_id))
    {
        id = to_string(int_id);

        replace_template_attribute(id_name, id);

        remove_template_attribute(auto_name);

        auto_id = false;
    }
    else
    {
        erase_template_attribute(auto_name, auto_id);
    }
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void VirtualNetwork::check_vlan_consistency() const
{
    int vlan;
    string trunks;

    if (!one_util::str_cast(vlan_id, vlan) ||
        !obj_template->get("VLAN_TAGGED_ID", trunks))
    {
        return;
    }

    bool includes_vlan = false;

    for (const auto& trunk : one_util::split(trunks, ','))
    {
        auto range = one_util::split(trunk, '-', false);

        int first;
        int last;

        if (!one_util::str_cast(one_util::trim(range[0]), first))
        {
            return;
        }

        if (range.size() == 1)
        {
            last = first;
        }
        else if (range.size() != 2 ||
                 !one_util::str_cast(one_util::trim(range[1]), last))
        {
            return;
        }

        if (first > last)
        {
            swap(first, last);
        }

        if (vlan >= first && vlan <= last)
        {
            includes_vlan = true;
        }
    }

    if (includes_vlan)
    {
        ostringstream oss;

        oss << "Virtual Network " << oid << " has access VLAN_ID " << vlan_id
            << " included in VLAN_TAGGED_ID. The access VLAN cannot also be "
            << "a tagged trunk VLAN.";

        NebulaLog::log("VNM", Log::WARNING, oss);
    }
}

//-------------------------------------------------------------------------------
//-------------------------------------------------------------------------------
/*
LIST OF MANDATORY ARGUMENTS FOR NETWORK DEFINITION

+----------------+---------+--------+--------------------------+----------------+
|    Driver      | PHYDEV  | BRIDGE |         VLAN_ID          |      OTHER     |
+----------------+---------+--------+--------------------------+----------------+
| dummy          | no      | yes    | no                       |                |
| bridge         | no      | no     | no                       |                |
| fw             | no      | no     | no                       |                |
| 802.1q         | yes     | no     | yes or AUTOMATIC         |                |
| vxlan          | yes     | no     | yes or AUTOMATIC         |                |
| ovswitch       | no      | no     | no                       |                |
| ovswitch_vxlan | yes     | no     | OUTER or AUTOMATIC_OUTER |                |
+----------------+---------+--------+--------------------------+----------------+
*/
int VirtualNetwork::parse_phydev_vlans(const Template* tmpl, const string& vn_mad, const string& phydev,
                                       const string& bridge, const bool auto_id, const string& vlan_id,
                                       const bool auto_outer, const string& outer_id, string& estr)
{
    bool check_phydev = false;
    bool check_bridge = false;
    bool check_vlan   = false;
    bool check_outer  = false;

    switch (VirtualNetwork::str_to_driver(vn_mad))
    {
        case VirtualNetwork::DUMMY:
            check_bridge = true;
            break;

        case VirtualNetwork::VXLAN:
        case VirtualNetwork::VLAN:
            check_phydev = true;
            check_vlan   = true;
            break;

        case VirtualNetwork::OVSWITCH_VXLAN:
            check_outer  = true;

        case VirtualNetwork::BRIDGE:
        case VirtualNetwork::OVSWITCH:
        case VirtualNetwork::FW:
            break;

        case VirtualNetwork::NONE:
            return 0;
    }

    if ( check_phydev && phydev.empty())
    {
        estr = "PHYDEV is mandatory for driver " + vn_mad;
        return -1;
    }

    if ( check_bridge && bridge.empty())
    {
        estr = "BRIDGE is mandatory for driver " + vn_mad;
        return -1;
    }

    if ( check_vlan && !auto_id && vlan_id.empty() )
    {
        estr = "VLAN_ID (or AUTOMATIC_VLAN_ID) is mandatory for driver " + vn_mad;
        return -1;
    }

    if ( check_outer && !auto_outer && outer_id.empty() )
    {
        estr = "OUTER_VLAN_ID (or AUTOMATIC) is mandatory for driver " + vn_mad;
        return -1;
    }

    return 0;
}

/* ************************************************************************** */
/* Virtual Network :: Database Access Functions                               */
/* ************************************************************************** */

int VirtualNetwork::insert(SqlDB * db, string& error_str)
{
    string sg_str;

    string value;
    string name;
    string prefix;

    int rc;

    ostringstream oss;

    // ------------------------------------------------------------------------
    // Set a name if the VN has not got one (and is created via template)
    // ------------------------------------------------------------------------

    obj_template->erase("TEMPLATE_ID");

    obj_template->get("NAME", name);
    obj_template->erase("NAME");

    obj_template->get("TEMPLATE_NAME", prefix);
    obj_template->erase("TEMPLATE_NAME");

    if (prefix.empty() && name.empty())
    {
        goto error_name;
    }

    if (name.empty() == true)
    {
        oss.str("");
        oss << prefix << "-" << oid;
        name = oss.str();
    }

    if ( !PoolObjectSQL::name_is_valid(name, error_str) )
    {
        goto error_common;
    }

    this->name = name;

    //--------------------------------------------------------------------------
    // VirtualNetwork Attributes from the template
    // NAME
    // VN_MAD
    // PHYDEV
    // BRIDGE
    // VLAN_ID / AUTOMATIC_VLAN_ID
    // OUTER_VLAN_ID / AUTOMATIC_OUTER_VLAN_ID
    //
    // Note: VLAN_IDs if not set will be allocated in VirtualNetworkPool
    //--------------------------------------------------------------------------

    erase_template_attribute("VN_MAD", vn_mad);

    if (vn_mad.empty())
    {
        goto error_vn_mad;
    }

    add_template_attribute("VN_MAD", vn_mad);

    erase_template_attribute("PHYDEV", phydev);

    add_template_attribute("PHYDEV", phydev);

    erase_template_attribute("BRIDGE", bridge);

    if (one_util::icasecmp(bridge, "switchdev"))
    {
        if (vn_mad != "ovswitch")
        {
            error_str = "BRIDGE=switchdev requires ovswitch";
            goto error_common;
        }

        bridge = "switchdev";
    }

    parse_vlan_id("VLAN_ID", "AUTOMATIC_VLAN_ID", vlan_id, vlan_id_automatic);

    parse_vlan_id("OUTER_VLAN_ID", "AUTOMATIC_OUTER_VLAN_ID", outer_vlan_id,
                  outer_vlan_id_automatic);

    // -------------------------------------------------------------------------
    // Check consistency for PHYDEV, BRIDGE and VLAN_IDs based on the driver
    // -------------------------------------------------------------------------
    rc = parse_phydev_vlans(obj_template.get(), vn_mad, phydev, bridge,
                            vlan_id_automatic, vlan_id,
                            outer_vlan_id_automatic, outer_vlan_id, error_str);

    if (rc != 0)
    {
        goto error_parse;
    }

    erase_template_attribute("BRIDGE_TYPE", value);

    rc = parse_bridge_type(vn_mad, value, error_str);

    if (rc != 0)
    {
        goto error_common;
    }

    add_template_attribute("BRIDGE_TYPE", bridge_type);

    if (bridge.empty() && bridge_type != "none")
    {
        oss.str("");

        oss << "onebr";

        if (!vlan_id.empty())
        {
            oss << "." << vlan_id;
        }
        else
        {
            oss << oid;
        }

        bridge = oss.str();
    }

    add_template_attribute("BRIDGE", bridge);

    //--------------------------------------------------------------------------
    // Validate internal Address Ranges. All ranges are parsed and added after
    // the vnet_create action completes.
    //--------------------------------------------------------------------------

    ar_pool.set_vnet_id(oid);

    if (parse_ars(true, error_str) != 0)
    {
        goto error_ar;
    }

    //--------------------------------------------------------------------------
    // Add default Security Group
    //--------------------------------------------------------------------------

    erase_template_attribute("SECURITY_GROUPS", sg_str);

    if (sg_str.empty())
    {
        sg_str = "0";
    }
    else
    {
        set<int> sgs;

        sg_str.append(",0");

        one_util::split_unique(sg_str, ',', sgs);

        sg_str = one_util::join(sgs.begin(), sgs.end(), ',');
    }

    add_template_attribute("SECURITY_GROUPS", sg_str);

    // Encrypt all the secrets
    encrypt();

    //--------------------------------------------------------------------------
    // Insert the Virtual Network
    //--------------------------------------------------------------------------

    if ( insert_replace(db, false, error_str) != 0 )
    {
        goto error_db;
    }

    return 0;

error_name:
    error_str = "No NAME in template for Virtual Network.";
    goto error_common;

error_vn_mad:
    error_str = "No VN_MAD in template for Virtual Network.";
    goto error_common;

error_parse:
error_db:
error_ar:
error_common:
    ar_pool.release_mac_ids();

    NebulaLog::log("VNM", Log::ERROR, error_str);
    return -1;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::post_update_template(string& error, Template *_old_tmpl)
{
    string new_bridge, new_br_type, new_vn_mad;
    string sg_str;

    remove_template_attribute("TEMPLATE_ID");

    /* ---------------------------------------------------------------------- */
    /* Update Configuration Attributes (class & template)                     */
    /*  - VN_MAD                                                              */
    /*  - PHYDEV                                                              */
    /*  - VLAN_ID                                                             */
    /*  - BRIDGE                                                              */
    /*  - BRIDGE_TYPE                                                         */
    /*  - SECURITY_GROUPS                                                     */
    /* ---------------------------------------------------------------------- */
    erase_template_attribute("VN_MAD", new_vn_mad);

    if (new_vn_mad.empty())
    {
        add_template_attribute("VN_MAD", vn_mad);
        error = "No VN_MAD in template for Virtual Network.";

        return -1;
    }

    erase_template_attribute("BRIDGE", new_bridge);

    if (new_bridge.empty())
    {
        new_bridge = bridge;
    }

    if (one_util::icasecmp(new_bridge, "switchdev"))
    {
        if (new_vn_mad != "ovswitch")
        {
            add_template_attribute("VN_MAD", vn_mad);
            error = "BRIDGE=switchdev requires ovswitch";

            return -1;
        }

        new_bridge = "switchdev";
    }

    erase_template_attribute("BRIDGE_TYPE", new_br_type);

    if (new_vn_mad != vn_mad)
    {
        if (new_br_type == bridge_type)
        {
           new_br_type = "";
        }
    }

    auto rc = parse_bridge_type(new_vn_mad, new_br_type, error);

    if (rc != 0)
    {
        add_template_attribute("VN_MAD", vn_mad);
        add_template_attribute("BRIDGE_TYPE", bridge_type);

        return rc;
    }

    vn_mad = new_vn_mad;

    add_template_attribute("VN_MAD", vn_mad);

    add_template_attribute("BRIDGE_TYPE", bridge_type);

    erase_template_attribute("PHYDEV", phydev);

    add_template_attribute("PHYDEV", phydev);

    remove_template_attribute("AUTOMATIC_VLAN_ID");

    remove_template_attribute("AUTOMATIC_OUTER_VLAN_ID");

    if (!vlan_id_automatic)
    {
        erase_template_attribute("VLAN_ID", vlan_id);
        add_template_attribute("VLAN_ID", vlan_id);
    }
    else
    {
        remove_template_attribute("VLAN_ID");
    }

    if (!outer_vlan_id_automatic)
    {
        erase_template_attribute("OUTER_VLAN_ID", outer_vlan_id);
        add_template_attribute("OUTER_VLAN_ID", outer_vlan_id);
    }
    else
    {
        remove_template_attribute("OUTER_VLAN_ID");
    }

    bridge = new_bridge;

    add_template_attribute("BRIDGE", bridge);

    security_groups.clear();

    obj_template->get("SECURITY_GROUPS", sg_str);

    one_util::split_unique(sg_str, ',', security_groups);

    obj_template->replace("SECURITY_GROUPS", one_util::join(security_groups, ','));

    check_vlan_consistency();

    if (obj_template->get("VNET_UPDATE"))
    {
        commit(false);

        if (state == VirtualNetwork::UPDATE_FAILURE)
        {
            set_state(VirtualNetwork::READY);
        }

        Nebula::instance().get_lcm()->trigger_updatevnet(get_oid());
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void VirtualNetwork::set_updated_attributes(Template* new_tmpl, bool removed)
{
    static const set<string> UPDATE_ATTRIBUTES =
    {
        "PHYDEV",
        "MTU",
        "VLAN_ID",
        "QINQ_TYPE",
        "CVLANS",
        "VLAN_TAGGED_ID",
        "OUTER_VLAN_ID",
        "INBOUND_AVG_BW",
        "INBOUND_PEAK_BW",
        "INBOUND_PEAK_KB",
        "OUTBOUND_AVG_BW",
        "OUTBOUND_PEAK_BW",
        "OUTBOUND_PEAK_KB",
        //SRIOV
        "SPOOFCHK",
        "TRUST"
    };

    // Adds list of updated values to "VNET_UPDATE" attribute in the
    // form attribute_name=attribute_old_value
    VectorAttribute* update_attr = new VectorAttribute("VNET_UPDATE");

    // Preserve pending mirror reconciliation across generic template updates.
    const auto pending = obj_template->get("VNET_UPDATE");

    if (pending && pending->vector_value("MIRRORS") == "YES")
    {
        update_attr->replace("MIRRORS", "YES");
    }

    // Detect new and modified attributes
    new_tmpl->each_attribute([&](const Attribute* att)
    {
        if ( att->type() == Attribute::SIMPLE )
        {
            const SingleAttribute* sa = static_cast<const SingleAttribute*>(att);

            string old_value;

            if ( UPDATE_ATTRIBUTES.count(sa->name()) == 1
                 && (!obj_template->get(sa->name(), old_value)
                     || sa->value() != old_value))
            {
                update_attr->replace(sa->name(), old_value);
            }
        }
    });

    if (removed)
    {
        // Detect removed attributes
        obj_template->each_attribute([&](const Attribute* att)
        {
            if ( att->type() == Attribute::SIMPLE )
            {
                const SingleAttribute* sa = static_cast<const SingleAttribute*>(att);

                string new_value;

                if ( UPDATE_ATTRIBUTES.count(sa->name()) == 1
                     && !new_tmpl->get(sa->name(), new_value)
                     && !sa->value().empty())
                {
                    update_attr->replace(sa->name(), sa->value());
                }
            }
        });
    }

    //Remove VNET_UPDATE from user input template
    new_tmpl->erase("VNET_UPDATE");

    if (!update_attr->empty())
    {
        new_tmpl->set(update_attr);
    }
    else
    {
        delete update_attr;
    }
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::insert_replace(SqlDB *db, bool replace, string& error_str)
{
    ostringstream   oss;
    int             rc;

    string xml_body;

    char * sql_name;
    char * sql_xml;


    sql_name = db->escape_str(name);

    if ( sql_name == 0 )
    {
        goto error_name;
    }

    sql_xml = db->escape_str(to_xml(xml_body));

    if ( sql_xml == 0 )
    {
        goto error_body;
    }

    if ( validate_xml(sql_xml) != 0 )
    {
        goto error_xml;
    }

    // Construct the SQL statement to Insert or Replace
    if(replace)
    {
        oss << "UPDATE " << one_db::vn_table << " SET "
            << "name = '"    <<   sql_name    << "', "
            << "body = '"    <<   sql_xml     << "', "
            << "uid = "      <<   uid         << ", "
            << "gid = "      <<   gid         << ", "
            << "owner_u = "  <<   owner_u     << ", "
            << "group_u = "  <<   group_u     << ", "
            << "other_u = "  <<   other_u     << ", "
            << "pid = "      <<   parent_vid
            << " WHERE oid = " << oid;
    }
    else
    {
        oss << "INSERT INTO " << one_db::vn_table
            << " (" << one_db::vn_db_names << ") VALUES ("
            <<          oid         << ","
            << "'" <<   sql_name    << "',"
            << "'" <<   sql_xml     << "',"
            <<          uid         << ","
            <<          gid         << ","
            <<          owner_u     << ","
            <<          group_u     << ","
            <<          other_u     << ","
            <<          parent_vid  << ")";
    }

    rc = db->exec_wr(oss);

    db->free_str(sql_name);
    db->free_str(sql_xml);

    return rc;

error_xml:
    db->free_str(sql_name);
    db->free_str(sql_xml);

    error_str = "Error transforming the Virtual Network to XML.";

    goto error_common;

error_body:
    db->free_str(sql_name);
    goto error_generic;

error_name:
    goto error_generic;

error_generic:
    error_str = "Error inserting Virtual Network in DB.";
error_common:
    return -1;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */
int VirtualNetwork::bootstrap(SqlDB * db)
{
    ostringstream oss_vnet(one_db::vn_db_bootstrap);

    return db->exec_local_wr(oss_vnet);
};

/* ************************************************************************** */
/* Virtual Network :: Misc                                                    */
/* ************************************************************************** */

string& VirtualNetwork::to_xml(string& xml) const
{
    const vector<int> empty;

    return to_xml_extended(xml, false, empty, empty, empty);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

string& VirtualNetwork::to_xml_extended(string& xml, const vector<int>& vms,
                                        const vector<int>& vnets, const vector<int>& vrs) const
{
    return to_xml_extended(xml, true, vms, vnets, vrs);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

string& VirtualNetwork::to_xml_extended(string& xml, bool extended_and_check,
                                        const vector<int>& vms, const vector<int>& vnets,
                                        const vector<int>& vrs) const
{
    ostringstream   os;

    string clusters_xml;
    string vrouters_xml;
    string template_xml;
    string leases_xml;
    string perm_str;
    string lock_str;
    string tmp_xml;

    int int_vlan_id_automatic = vlan_id_automatic ? 1 : 0;
    int int_outer_vlan_id_automatic = outer_vlan_id_automatic ? 1 : 0;

    os <<
       "<VNET>" <<
       "<ID>"     << oid      << "</ID>"    <<
       "<UID>"    << uid      << "</UID>"   <<
       "<GID>"    << gid      << "</GID>"   <<
       "<UNAME>"  << uname    << "</UNAME>" <<
       "<GNAME>"  << gname    << "</GNAME>" <<
       "<NAME>"   << name     << "</NAME>"  <<
       lock_db_to_xml(lock_str) <<
       perms_to_xml(perm_str) <<
       Clusterable::to_xml(clusters_xml)    <<
       "<BRIDGE>" << one_util::escape_xml(bridge) << "</BRIDGE>"
       "<BRIDGE_TYPE>" << one_util::escape_xml(bridge_type) << "</BRIDGE_TYPE>"
       "<STATE>" << one_util::escape_xml(state) << "</STATE>"
       "<PREV_STATE>" << one_util::escape_xml(prev_state) << "</PREV_STATE>";

    if (parent_vid != -1)
    {
        os << "<PARENT_NETWORK_ID>" << parent_vid << "</PARENT_NETWORK_ID>";
    }
    else
    {
        os << "<PARENT_NETWORK_ID/>";
    }

    if (template_id != -1)
    {
        os << "<TEMPLATE_ID>" << template_id << "</TEMPLATE_ID>";
    }
    else
    {
        os << "<TEMPLATE_ID/>";
    }

    if (!vn_mad.empty())
    {
        os << "<VN_MAD>" << one_util::escape_xml(vn_mad) << "</VN_MAD>";
    }
    else
    {
        os << "<VN_MAD/>";
    }

    if (!phydev.empty())
    {
        os << "<PHYDEV>" << one_util::escape_xml(phydev) << "</PHYDEV>";
    }
    else
    {
        os << "<PHYDEV/>";
    }

    if (!vlan_id.empty())
    {
        os << "<VLAN_ID>" << one_util::escape_xml(vlan_id) << "</VLAN_ID>";
    }
    else
    {
        os << "<VLAN_ID/>";
    }

    if (!outer_vlan_id.empty())
    {
        os << "<OUTER_VLAN_ID>" << one_util::escape_xml(outer_vlan_id)
           << "</OUTER_VLAN_ID>";
    }
    else
    {
        os << "<OUTER_VLAN_ID/>";
    }

    os << "<VLAN_ID_AUTOMATIC>" << int_vlan_id_automatic <<"</VLAN_ID_AUTOMATIC>";

    os << "<OUTER_VLAN_ID_AUTOMATIC>" << int_outer_vlan_id_automatic
       << "</OUTER_VLAN_ID_AUTOMATIC>";

    os << "<USED_LEASES>"<< ar_pool.get_used_addr() << "</USED_LEASES>";

    if (((vrs.size() == 1) && vrs[0] == -1) || !extended_and_check)
    {
        os << vrouters.to_xml(vrouters_xml);
    }
    else
    {
        os << "<VROUTERS>";

        for (auto vr_id : vrs)
        {
            if (vrouters.contains(vr_id))
            {
                os << "<ID>" << vr_id << "</ID>";
            }
        }

        os << "</VROUTERS>";
    }

    os << updated.to_xml(tmp_xml);
    os << outdated.to_xml(tmp_xml);
    os << updating.to_xml(tmp_xml);
    os << error.to_xml(tmp_xml);

    os << obj_template->to_xml(template_xml);

    os << ar_pool.to_xml(leases_xml, extended_and_check, vms, vnets, vrs);

    os << "</VNET>";

    xml = os.str();

    return xml;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::from_xml(const string &xml_str)
{
    vector<xmlNodePtr> content;

    int rc = 0;

    int int_state;
    int int_vlan_id_automatic;
    int int_outer_vlan_id_automatic;

    // Initialize the internal XML object
    update_from_str(xml_str);

    // Get class base attributes
    rc += xpath(oid,    "/VNET/ID",  -1);
    rc += xpath(uid,    "/VNET/UID", -1);
    rc += xpath(gid,    "/VNET/GID", -1);
    rc += xpath(uname,  "/VNET/UNAME", "not_found");
    rc += xpath(gname,  "/VNET/GNAME", "not_found");
    rc += xpath(name,   "/VNET/NAME",  "not_found");
    rc += xpath(bridge, "/VNET/BRIDGE", "not_found");
    rc += xpath(int_state, "/VNET/STATE", 0);

    state = static_cast<VirtualNetworkState>(int_state);

    rc += xpath(int_state, "/VNET/PREV_STATE", 0);

    prev_state = static_cast<VirtualNetworkState>(int_state);

    rc += lock_db_from_xml();

    // Permissions
    rc += perms_from_xml();

    xpath(vn_mad, "/VNET/VN_MAD", "");
    xpath(phydev, "/VNET/PHYDEV", "");
    xpath(bridge_type, "/VNET/BRIDGE_TYPE", "");

    xpath(vlan_id, "/VNET/VLAN_ID", "");
    xpath(outer_vlan_id, "/VNET/OUTER_VLAN_ID", "");

    xpath(int_vlan_id_automatic, "/VNET/VLAN_ID_AUTOMATIC", 0);
    xpath(int_outer_vlan_id_automatic, "/VNET/OUTER_VLAN_ID_AUTOMATIC", 0);

    xpath(parent_vid, "/VNET/PARENT_NETWORK_ID", -1);
    xpath(template_id, "/VNET/TEMPLATE_ID", -1);

    vlan_id_automatic = int_vlan_id_automatic;
    outer_vlan_id_automatic = int_outer_vlan_id_automatic;

    // Set of cluster IDs
    rc += Clusterable::from_xml(this, "/VNET/");

    // VRouter IDs
    rc += vrouters.from_xml(this, "/VNET/");

    // Virtual Network template
    ObjectXML::get_nodes("/VNET/TEMPLATE", content);

    if (content.empty())
    {
        return -1;
    }

    rc += obj_template->from_xml_node(content[0]);

    ObjectXML::free_nodes(content);

    //Security groups internal attribute (from /VNET/TEMPLATE/SECURITY_GROUPS)
    string sg_str;

    obj_template->get("SECURITY_GROUPS", sg_str);

    one_util::split_unique(sg_str, ',', security_groups);

    // Address Range Pool
    ar_pool.set_vnet_id(oid);

    ObjectXML::get_nodes("/VNET/AR_POOL", content);

    if (content.empty())
    {
        return -1;
    }

    // Address Ranges of the Virtual Network
    rc += ar_pool.from_xml_node(content[0]);

    ObjectXML::free_nodes(content);

    // todo Create a migrator, which add all VMs to updated
    updated.from_xml(this, "/VNET/");
    outdated.from_xml(this, "/VNET/");
    updating.from_xml(this, "/VNET/");
    error.from_xml(this, "/VNET/");

    if (rc != 0)
    {
        return -1;
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::nic_update(VirtualMachineNic *nic, int vm_id,
                               unique_ptr<VectorAttribute>& update_attr) const
{
    //--------------------------------------------------------------------------
    //  Set updated values from the Virtual Network to NIC
    //--------------------------------------------------------------------------
    // Attribute 'VNET_UPDATE' holds modified attributes with old values
    //
    // If the NIC->attribute->value == VNET_UPDATE->attribute->value
    // the value in NIC was set from VNET, we need to updated it.
    //
    // Otherwise it was value was specified by NIC, we don't want to update
    //--------------------------------------------------------------------------
    int num_updated = 0;
    int ar_id       = -1;

    auto vnet_update = obj_template->get("VNET_UPDATE");

    if (!vnet_update)
    {
        return 0;
    }

    update_attr = unique_ptr<VectorAttribute>(vnet_update->clone());

    nic->vector_attribute()->vector_value("AR_ID", ar_id);

    for (auto update : update_attr->value())
    {
        if (VirtualMachineTemplate::is_auto_nic_attr(update.first, false))
        {
            continue;
        }

        if (update.first == "MIRRORS")
        {
            mirror_set_nic(nic->vector_attribute(), vm_id);
            ++num_updated;
            continue;
        }

        string nic_value;

        if (nic->vector_value(update.first, nic_value) < 0
            || nic_value == update.second)
        {
            string new_value;

            if (ar_pool.get_attribute(update.first, new_value, ar_id) == 0 ||
                obj_template->get(update.first, new_value))
            {
                nic->replace(update.first, new_value);
            }
            else
            {
                nic->remove(update.first);
            }

            ++num_updated;
        }
    }

    return num_updated;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void VirtualNetwork::mirror_set_nic(VectorAttribute * nic, int vm_id) const
{
    nic->remove("MIRROR_IDS");

    vector<const VectorAttribute *> mirrors;
    obj_template->get("MIRROR", mirrors);

    set<int> ids;
    int nic_id = -1;

    nic->vector_value("NIC_ID", nic_id);

    for (const auto mirror : mirrors)
    {
        int mirror_id;

        if (mirror->vector_value("MIRROR_ID", mirror_id) != 0)
        {
            continue;
        }

        set<pair<int, int>> ports;
        string error_msg;

        if (parse_mirror_ports(mirror->vector_value("PORTS"), ports, error_msg) != 0)
        {
            continue;
        }

        if (ports.count({vm_id, nic_id}) == 0)
        {
            continue;
        }

        ids.insert(mirror_id);
    }

    if (!ids.empty())
    {
        nic->replace("MIRROR_IDS", one_util::join(ids, ','));
    }
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::nic_attribute(
        VirtualMachineNic *     nic,
        int                     vid,
        const set<string>&      inherit_attrs)
{
    string inherit_val;
    string target;

    ostringstream oss;

    set<int> nic_sgs;
    int      ar_id;

    //--------------------------------------------------------------------------
    //  Set default values from the Virtual Network
    //--------------------------------------------------------------------------

    nic->replace("NETWORK", name);
    nic->replace("NETWORK_ID", oid);
    nic->replace("BRIDGE", bridge);

    if (!vn_mad.empty())
    {
        nic->replace("VN_MAD", vn_mad);
    }

    if (!phydev.empty())
    {
        nic->replace("PHYDEV", phydev);
    }

    if (!vlan_id.empty())
    {
        nic->replace("VLAN_ID", vlan_id);
    }

    if (!outer_vlan_id.empty())
    {
        nic->replace("OUTER_VLAN_ID", outer_vlan_id);
    }

    if (parent_vid != -1)
    {
        nic->replace("PARENT_NETWORK_ID", parent_vid);
    }

    target = nic->vector_value("TARGET");

    if (target.empty())
    {
        oss << "one-" << vid << "-" << nic->vector_value("NIC_ID");
        nic->replace("TARGET", oss.str());
    }

    const set<int>& cluster_ids = get_cluster_ids();

    nic->replace("CLUSTER_ID", one_util::join(cluster_ids, ','));


    if (!bridge_type.empty())
    {
        nic->replace("BRIDGE_TYPE", bridge_type);
    }

    //--------------------------------------------------------------------------
    //  Get the lease from the Virtual Network
    //--------------------------------------------------------------------------
    int rc;

    string ip6 = nic->vector_value("IP6");
    string ip  = nic->vector_value("IP");
    string mac = nic->vector_value("MAC");

    int ip_ne  = ip.empty() ? 0 : 1;
    int ip6_ne = ip6.empty() ? 0 : 1;
    int mac_ne = mac.empty() ? 0 : 1;

    if ( ip_ne + ip6_ne + mac_ne > 1 )
    {
        return -1;
    }

    if (nic->is_floating_only())
    {
        // Floating-only NICs skip allocation, which normally applies the AR VLAN.
        string ar_vlan;

        if (nic->vector_value("AR_ID", ar_id) == 0 &&
            ar_pool.get_attribute("VLAN_ID", ar_vlan, ar_id) == 0 && !ar_vlan.empty())
        {
            nic->replace("VLAN_ID", ar_vlan);
        }

        rc = AddressRange::allocate_random_addr(nic->vector_attribute());
    }
    else if (ip_ne == 1)
    {
        rc = allocate_by_ip(PoolObjectSQL::VM, vid, ip, nic->vector_attribute(),
                            inherit_attrs);
    }
    else if (ip6_ne == 1)
    {
        rc = allocate_by_ip6(PoolObjectSQL::VM, vid, ip6, nic->vector_attribute(),
                             inherit_attrs);
    }
    else if (mac_ne == 1)
    {
        rc = allocate_by_mac(PoolObjectSQL::VM, vid, mac, nic->vector_attribute(),
                             inherit_attrs);
    }
    else
    {
        rc = allocate_addr(PoolObjectSQL::VM, vid, nic->vector_attribute(),
                           inherit_attrs);
    }

    for (const auto& inherit : inherit_attrs)
    {
        if (VirtualMachineTemplate::is_auto_nic_attr(inherit, false))
        {
            continue;
        }

        if (auto va = PoolObjectSQL::get_template_attribute(inherit))
        {
            // Vector attribute, inherit all its values
            const auto& values = va->value();

            for (const auto& val : values)
            {
                if (VirtualMachineTemplate::is_auto_nic_attr(val.first, false))
                {
                    continue;
                }

                string current_val = nic->vector_value(val.first);

                if (current_val.empty() && !val.second.empty())
                {
                    nic->replace(val.first, val.second);
                }
            }
        }
        else
        {
            // Simple attribute, inherit value
            string current_val = nic->vector_value(inherit);
            PoolObjectSQL::get_template_attribute(inherit, inherit_val);

            if (current_val.empty() && !inherit_val.empty())
            {
                nic->replace(inherit, inherit_val);
            }
        }
    }

    //--------------------------------------------------------------------------
    //  Copy the security group IDs
    //--------------------------------------------------------------------------

    one_util::split_unique(nic->vector_value("SECURITY_GROUPS"), ',', nic_sgs);

    nic_sgs.insert(security_groups.begin(), security_groups.end());

    if (nic->vector_value("AR_ID", ar_id) == 0)
    {
        const set<int> ar_sgs = ar_pool.get_security_groups(ar_id);

        nic_sgs.insert(ar_sgs.begin(), ar_sgs.end());
    }

    nic->replace("SECURITY_GROUPS",
                 one_util::join(nic_sgs.begin(), nic_sgs.end(), ','));

    mirror_set_nic(nic->vector_attribute(), vid);

    updated.add(vid);

    return rc;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::vrouter_nic_attribute(
        VirtualMachineNic *     nic,
        int                     vrid,
        const set<string>&      inherit_attrs)
{
    int     rc = 0;
    bool    floating;

    //--------------------------------------------------------------------------
    //  Set default values from the Virtual Network
    //--------------------------------------------------------------------------

    nic->replace("NETWORK", name);
    nic->replace("NETWORK_ID", oid);

    //--------------------------------------------------------------------------
    //  Get the lease from the Virtual Network
    //--------------------------------------------------------------------------
    nic->vector_value("FLOATING_IP", floating);

    if (floating)
    {
        string ip6 = nic->vector_value("IP6");
        string ip  = nic->vector_value("IP");
        string mac = nic->vector_value("MAC");

        int ip_ne  = ip.empty() ? 0 : 1;
        int ip6_ne = ip6.empty() ? 0 : 1;
        int mac_ne = mac.empty() ? 0 : 1;

        if ( ip_ne + ip6_ne + mac_ne > 1 )
        {
            return -1;
        }

        if (ip_ne == 1)
        {
            rc = allocate_by_ip(PoolObjectSQL::VROUTER, vrid, ip,
                                nic->vector_attribute(), inherit_attrs);
        }
        else if (ip6_ne == 1)
        {
            rc = allocate_by_ip6(PoolObjectSQL::VROUTER, vrid, ip6,
                                 nic->vector_attribute(), inherit_attrs);
        }
        else if (mac_ne == 1)
        {
            rc = allocate_by_mac(PoolObjectSQL::VROUTER, vrid, mac,
                                 nic->vector_attribute(), inherit_attrs);
        }
        else
        {
            rc = allocate_addr(PoolObjectSQL::VROUTER, vrid,
                               nic->vector_attribute(), inherit_attrs);
        }
    }

    if (rc == 0)
    {
        vrouters.add(vrid);
    }

    return rc;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void VirtualNetwork::process_security_rule(
        VectorAttribute *        rule,
        vector<VectorAttribute*> &new_rules)
{
    ar_pool.process_security_rule(rule, new_rules);
};

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::parse_ars(bool validate_only, string& error_msg)
{
    int rc = 0;
    string ipam_mad;
    PoolObjectSQL::get_template_attribute("IPAM_MAD", ipam_mad);

    AddressRangePool validation_pool(oid);
    AddressRangePool& target_pool = validate_only ? validation_pool : ar_pool;

    vector<VectorAttribute *> ars;
    obj_template->get("AR", ars);

    for (auto ar : ars)
    {
        string ar_ipam_mad = ar->vector_value("IPAM_MAD");

        if (ar_ipam_mad.empty())
        {
            ar_ipam_mad = ipam_mad;
        }

        bool external_ipam = !ar_ipam_mad.empty() && ar_ipam_mad != "internal";

        if (validate_only && external_ipam)
        {
            // Keep validation AR IDs aligned with the final ordered parse.
            delete validation_pool.allocate_ar(ar_ipam_mad);
            continue;
        }

        VectorAttribute * parsed_ar = ar->clone();

        if (!ipam_mad.empty() && parsed_ar->vector_value("IPAM_MAD").empty())
        {
            parsed_ar->replace("IPAM_MAD", ipam_mad);
        }

        if (target_pool.from_vattr(parsed_ar, error_msg) != 0)
        {
            delete parsed_ar;
            rc = -1;
        }

        if (!validate_only)
        {
            delete obj_template->remove(ar);
        }
    }

    if (validate_only)
    {
        validation_pool.release_mac_ids();
    }

    return rc;
}

/* -------------------------------------------------------------------------- */

int VirtualNetwork::add_ar(VirtualNetworkTemplate * ars_tmpl, string& error_msg)
{
    const VectorAttribute * ar = ars_tmpl->get("AR");

    if ( ar == 0 )
    {
        error_msg = "Wrong AR definition. AR vector attribute is missing.";
        return -1;
    }

    VectorAttribute * nar = ar->clone();

    string ipam_mad_vnet;
    string ipam_mad_ar = nar->vector_value("IPAM_MAD");

    if (ipam_mad_ar.empty() &&
        PoolObjectSQL::get_template_attribute("IPAM_MAD", ipam_mad_vnet) &&
        !ipam_mad_vnet.empty())
    {
        nar->replace("IPAM_MAD", ipam_mad_vnet);
    }

    if (ar_pool.from_vattr(nar, error_msg) != 0)
    {
        delete nar;
        return -1;
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

static int mirror_validate(VectorAttribute * mirror, string& error_msg)
{
    for (const auto& value : mirror->value())
    {
        if (MIRROR_ATTRIBUTES.count(value.first) == 0)
        {
            error_msg = "Unknown MIRROR attribute " + value.first;
            return -1;
        }
    }

    string name = one_util::trim(mirror->vector_value("NAME"));
    string type = one_util::trim(mirror->vector_value("TYPE"));

    string direction = one_util::trim(mirror->vector_value("DIRECTION"));

    one_util::toupper(type);
    one_util::toupper(direction);

    if (name.empty())
    {
        error_msg = "MIRROR/NAME attribute is missing";
        return -1;
    }

    if (type != "RSPAN" && type != "GRE" && type != "ERSPAN")
    {
        error_msg = "MIRROR/TYPE must be RSPAN, GRE or ERSPAN";
        return -1;
    }

    if (direction.empty())
    {
        direction = "BOTH";
    }
    else if (direction != "IN" && direction != "OUT" && direction != "BOTH")
    {
        error_msg = "MIRROR/DIRECTION must be IN, OUT or BOTH";
        return -1;
    }

    set<pair<int, int>> ports;
    set<int> vlans;

    if (parse_mirror_ports(one_util::trim(mirror->vector_value("PORTS")),
                           ports, error_msg) != 0)
    {
        return -1;
    }

    if (parse_mirror_list(one_util::trim(mirror->vector_value("VLANS")),
                          0, 4094, vlans, error_msg) != 0)
    {
        error_msg = "Invalid MIRROR/VLANS: " + error_msg;
        return -1;
    }

    mirror->replace("NAME", name);
    mirror->replace("TYPE", type);
    mirror->replace("DIRECTION", direction);
    mirror->replace("PORTS", join_mirror_ports(ports));
    mirror->replace("VLANS", one_util::join(vlans, ','));

    const string remote_ip = one_util::trim(mirror->vector_value("REMOTE_IP"));
    const string local_ip  = one_util::trim(mirror->vector_value("LOCAL_IP"));

    auto forbidden = [&](initializer_list<const char *> fields)
    {
        for (const auto field : fields)
        {
            if (!mirror->vector_value(field).empty())
            {
                error_msg = "MIRROR/" + string(field) + " is not valid for " + type;
                return true;
            }
        }

        return false;
    };

    if (type == "RSPAN")
    {
        int output_vlan;

        if (mirror->vector_value("OUTPUT_VLAN", output_vlan) != 0 ||
            output_vlan < 1 || output_vlan > 4094)
        {
            error_msg = "RSPAN requires OUTPUT_VLAN in the range 1-4094";
            return -1;
        }

        mirror->replace("OUTPUT_VLAN", to_string(output_vlan));

        if (forbidden({"REMOTE_IP",
                       "LOCAL_IP",
                       "ERSPAN_TYPE",
                       "ERSPAN_KEY",
                       "ERSPAN_INDEX",
                       "ERSPAN_HWID"}))
        {
            return -1;
        }
    }
    else if (type == "GRE")
    {
        if (!valid_ipv4(remote_ip))
        {
            error_msg = "GRE requires REMOTE_IP to be an IPv4 literal";
            return -1;
        }

        if (forbidden({"OUTPUT_VLAN",
                       "ERSPAN_TYPE",
                       "ERSPAN_KEY",
                       "ERSPAN_INDEX",
                       "ERSPAN_HWID"}))
        {
            return -1;
        }

        mirror->replace("REMOTE_IP", remote_ip);
    }
    else //ERSPAN
    {
        string erspan_type = one_util::trim(mirror->vector_value("ERSPAN_TYPE"));
        int key;

        one_util::toupper(erspan_type);

        if (!valid_ipv4(remote_ip))
        {
            error_msg = "ERSPAN requires REMOTE_IP to be an IPv4 literal";
            return -1;
        }

        mirror->replace("REMOTE_IP", remote_ip);

        if (erspan_type != "II" && erspan_type != "III")
        {
            error_msg = "MIRROR/ERSPAN_TYPE must be II or III";
            return -1;
        }

        if (mirror->vector_value("ERSPAN_KEY", key) != 0 || key < 0 || key > 1023)
        {
            error_msg = "MIRROR/ERSPAN_KEY must be in the range 0-1023";
            return -1;
        }

        mirror->replace("ERSPAN_TYPE", erspan_type);
        mirror->replace("ERSPAN_KEY", to_string(key));

        if (erspan_type == "II")
        {
            int index = 0;

            if (!mirror->vector_value("ERSPAN_HWID").empty())
            {
                error_msg = "MIRROR/ERSPAN_HWID is not valid for ERSPAN type II";
                return -1;
            }

            if (!mirror->vector_value("ERSPAN_INDEX").empty() &&
                (mirror->vector_value("ERSPAN_INDEX", index) != 0 ||
                 index < 0 || index > 1048575))
            {
                error_msg = "MIRROR/ERSPAN_INDEX must be in the range 0-1048575";
                return -1;
            }

            mirror->replace("ERSPAN_INDEX", to_string(index));
        }
        else
        {
            int hwid = 0;

            if (!mirror->vector_value("ERSPAN_INDEX").empty())
            {
                error_msg = "MIRROR/ERSPAN_INDEX is not valid for ERSPAN type III";
                return -1;
            }

            if (!mirror->vector_value("ERSPAN_HWID").empty() &&
                (mirror->vector_value("ERSPAN_HWID", hwid) != 0 ||
                 hwid < 0 || hwid > 63))
            {
                error_msg = "MIRROR/ERSPAN_HWID must be in the range 0-63";
                return -1;
            }

            mirror->replace("ERSPAN_HWID", to_string(hwid));
        }

        if (forbidden({"OUTPUT_VLAN"}))
        {
            return -1;
        }
    }

    if (!local_ip.empty())
    {
        static const regex interface_name("^[A-Za-z0-9_.:-]{1,15}$");

        if (local_ip.rfind("interface:", 0) == 0)
        {
            const string interface = local_ip.substr(10);

            if (!regex_match(interface, interface_name))
            {
                error_msg = "MIRROR/LOCAL_IP contains an invalid interface reference";
                return -1;
            }
        }
        else if (!valid_ipv4(local_ip))
        {
            error_msg = "MIRROR/LOCAL_IP must be an IPv4 literal or interface reference";
            return -1;
        }

        mirror->replace("LOCAL_IP", local_ip);
    }

    return 0;
}

/* -------------------------------------------------------------------------- */

const VectorAttribute * VirtualNetwork::get_mirror(int mirror_id) const
{
    vector<const VectorAttribute *> mirrors;
    obj_template->get("MIRROR", mirrors);

    for (const auto mirror : mirrors)
    {
        int current_id;

        if (mirror->vector_value("MIRROR_ID", current_id) == 0 &&
            current_id == mirror_id)
        {
            return mirror;
        }
    }

    return nullptr;
}

/* -------------------------------------------------------------------------- */

static VectorAttribute * mirror_get(VirtualNetwork& vn, int mirror_id)
{
    return const_cast<VectorAttribute *>(vn.get_mirror(mirror_id));
}

/* -------------------------------------------------------------------------- */

int VirtualNetwork::mirror_create(VirtualNetworkTemplate * mirror_tmpl,
                                  int& mirror_id, string& error_msg)
{
    vector<VectorAttribute *> mirrors;

    if (mirror_tmpl->get("MIRROR", mirrors) != 1)
    {
        error_msg = "Exactly one MIRROR vector is required";
        return -1;
    }

    unique_ptr<VectorAttribute> mirror(mirrors[0]->clone());

    vector<const VectorAttribute *> current;
    obj_template->get("MIRROR", current);

    mirror_id = 0;

    for (const auto item : current)
    {
        int current_id;

        if (item->vector_value("MIRROR_ID", current_id) == 0)
        {
            mirror_id = max(mirror_id, current_id + 1);
        }
    }

    mirror->replace("MIRROR_ID", to_string(mirror_id));

    if (mirror_validate(mirror.get(), error_msg) != 0)
    {
        return -1;
    }

    obj_template->set(mirror.release());
    return 0;
}

/* -------------------------------------------------------------------------- */

int VirtualNetwork::mirror_update(int mirror_id,
                                  VirtualNetworkTemplate * mirror_tmpl,
                                  int update_type, string& error_msg)
{
    vector<VectorAttribute *> requested;

    if (update_type < 0 || update_type > 1)
    {
        error_msg = "Wrong update type";
        return -1;
    }

    if (mirror_tmpl->get("MIRROR", requested) != 1)
    {
        error_msg = "Exactly one MIRROR vector is required";
        return -1;
    }

    auto mirror = mirror_get(*this, mirror_id);

    if (mirror == nullptr)
    {
        error_msg = "MIRROR_ID " + to_string(mirror_id) + " does not exist";
        return -1;
    }

    requested[0]->remove("PORTS");

    unique_ptr<VectorAttribute> replacement;

    if (update_type == 0)
    {
        replacement.reset(requested[0]->clone());
        replacement->replace("PORTS", mirror->vector_value("PORTS"));
    }
    else
    {
        replacement.reset(mirror->clone());
        replacement->merge(requested[0], true);
    }

    replacement->replace("MIRROR_ID", to_string(mirror_id));

    if (mirror_validate(replacement.get(), error_msg) != 0)
    {
        return -1;
    }

    delete obj_template->remove(mirror);

    obj_template->set(replacement.release());

    return 0;
}

/* -------------------------------------------------------------------------- */

int VirtualNetwork::mirror_update_ports(int mirror_id, const string& value,
                                        bool add, set<int>& affected_vms,
                                        string& error_msg)
{
    set<pair<int, int>> requested;

    affected_vms.clear();

    if (value.empty() || parse_mirror_ports(value, requested, error_msg) != 0)
    {
        if (value.empty())
        {
            error_msg = "Mirror port list cannot be empty";
        }

        return -1;
    }

    auto mirror = mirror_get(*this, mirror_id);

    if (mirror == nullptr)
    {
        error_msg = "MIRROR_ID " + to_string(mirror_id) + " does not exist";
        return -1;
    }

    set<pair<int, int>> ports;

    if (parse_mirror_ports(mirror->vector_value("PORTS"), ports, error_msg) != 0)
    {
        return -1;
    }

    if (add)
    {
        for (const auto& port : requested)
        {
            if (ports.insert(port).second)
            {
                affected_vms.insert(port.first);
            }
        }
    }
    else
    {
        for (const auto& port : requested)
        {
            if (ports.erase(port) == 0)
            {
                affected_vms.clear();

                error_msg = "Mirror port " + to_string(port.first) + ':' +
                            to_string(port.second) + " is not selected";
                return -1;
            }

            affected_vms.insert(port.first);
        }
    }

    mirror->replace("PORTS", join_mirror_ports(ports));

    return 0;
}

/* -------------------------------------------------------------------------- */

int VirtualNetwork::mirror_delete(int mirror_id, string& error_msg)
{
    auto mirror = mirror_get(*this, mirror_id);

    if (mirror == nullptr)
    {
        error_msg = "MIRROR_ID " + to_string(mirror_id) + " does not exist";
        return -1;
    }

    if (!mirror->vector_value("PORTS").empty())
    {
        error_msg = "Remove all mirror ports with mirror_delport before "
                    "deleting the mirror";
        return -1;
    }

    delete obj_template->remove(mirror);
    return 0;
}

/* -------------------------------------------------------------------------- */

void VirtualNetwork::mirror_release_port(int vm_id, int nic_id)
{
    vector<VectorAttribute *> mirrors;
    obj_template->get("MIRROR", mirrors);

    bool changed = false;

    for (auto mirror : mirrors)
    {
        set<pair<int, int>> ports;
        string error_msg;

        if (parse_mirror_ports(mirror->vector_value("PORTS"), ports, error_msg) == 0 &&
            ports.erase({vm_id, nic_id}) != 0)
        {
            mirror->replace("PORTS", join_mirror_ports(ports));
            changed = true;
        }
    }

    if (changed)
    {
        mirror_commit();
    }
}

/* -------------------------------------------------------------------------- */

void VirtualNetwork::mirror_commit(const set<int>& vm_ids)
{
    auto update = obj_template->get("VNET_UPDATE");

    if (update == nullptr)
    {
        update = new VectorAttribute("VNET_UPDATE");
        obj_template->set(update);
    }

    update->replace("MIRRORS", "YES");

    if (vm_ids.empty())
    {
        commit(false);
    }
    else
    {
        commit(vm_ids);
    }

    if (state == VirtualNetwork::UPDATE_FAILURE && error.size() == 0)
    {
        set_state(VirtualNetwork::READY);
    }

    Nebula::instance().get_lcm()->trigger_updatevnet(get_oid());
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::update_ar(
        VirtualNetworkTemplate* ars_tmpl,
        bool                    keep_restricted,
        string&                 error_msg)
{
    vector<VectorAttribute *> tmp_ars;

    std::unique_ptr<VectorAttribute> update_attr = std::make_unique<VectorAttribute>("VNET_UPDATE");
    std::set<int> update_ids;

    if (ars_tmpl->get("AR", tmp_ars) == 0)
    {
        error_msg = "Wrong AR definition. AR vector attribute is missing.";
        return -1;
    }

    auto rc = ar_pool.update_ar(tmp_ars, keep_restricted, update_ids,
                                update_attr, error_msg);

    if (rc == 0 && !update_attr->empty())
    {
        obj_template->set(update_attr.release());

        commit(update_ids);

        if (state == VirtualNetwork::UPDATE_FAILURE)
        {
            set_state(VirtualNetwork::READY);
        }

        Nebula::instance().get_lcm()->trigger_updatevnet(get_oid());
    }

    return rc;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::rm_ar(unsigned int ar_id, bool force, string& error_msg)
{
    return ar_pool.rm_ar(ar_id, force, error_msg);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::rm_ars(string& error_msg)
{
    return ar_pool.rm_ars(error_msg);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::hold_leases(VirtualNetworkTemplate * leases_template,
                                string&                  error_msg)
{
    const VectorAttribute * lease = leases_template->get("LEASES");

    if ( lease == 0 )
    {
        error_msg = "Empty lease description.";
        return -1;
    }

    int rc = -1;

    unsigned int ar_id;

    const string& ip  = lease->vector_value("IP");
    const string& ip6 = lease->vector_value("IP6");
    const string& mac = lease->vector_value("MAC");

    int ip_ne  = ip.empty() ? 0 : 1;
    int ip6_ne = ip6.empty() ? 0 : 1;
    int mac_ne = mac.empty() ? 0 : 1;

    int attr_ne = ip_ne + ip6_ne + mac_ne;

    if ( attr_ne == 0 )
    {
        error_msg = "Missing MAC, IP or IP6.";
        return -1;
    }
    else if ( attr_ne > 1 )
    {
        error_msg = "Only one attribute MAC, IP or IP6 can be set.";
        return -1;
    }

    if (lease->vector_value("AR_ID", ar_id) != 0) //No AR_ID hold all addresses
    {
        if (mac_ne == 1)
        {
            rc = ar_pool.hold_by_mac(mac);
        }
        else if (ip_ne == 1)
        {
            rc = ar_pool.hold_by_ip(ip);
        }
        else if (ip6_ne == 1)
        {
            rc = ar_pool.hold_by_ip6(ip6);
        }
    }
    else
    {
        if (mac_ne == 1)
        {
            rc = ar_pool.hold_by_mac(ar_id, mac);
        }
        else if (ip_ne == 1)
        {
            rc = ar_pool.hold_by_ip(ar_id, ip);
        }
        else if (ip6_ne == 1)
        {
            rc = ar_pool.hold_by_ip6(ar_id, ip6);
        }
    }

    if (rc!=0)
    {
        error_msg = "Address is not part of the address range or in use.";
    }

    return rc;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::free_leases(VirtualNetworkTemplate * leases_template,
                                string&                  error_msg)
{
    const VectorAttribute * lease = leases_template->get("LEASES");

    if ( lease == 0 )
    {
        error_msg = "Empty lease description.";
        return -1;
    }

    unsigned int ar_id;

    const string& ip  = lease->vector_value("IP");
    const string& ip6 = lease->vector_value("IP6");
    const string& mac = lease->vector_value("MAC");

    int ip_ne  = ip.empty() ? 0 : 1;
    int ip6_ne = ip6.empty() ? 0 : 1;
    int mac_ne = mac.empty() ? 0 : 1;

    int attr_ne = ip_ne + ip6_ne + mac_ne;

    if ( attr_ne == 0 )
    {
        error_msg = "Missing MAC, IP or IP6.";
        return -1;
    }
    else if ( attr_ne > 1 )
    {
        error_msg = "Only one attribute MAC, IP or IP6 can be set.";
        return -1;
    }

    if (lease->vector_value("AR_ID", ar_id) != 0) //No AR_ID free all addresses
    {
        if ( mac_ne == 1 )
        {
            ar_pool.free_addr(PoolObjectSQL::VM, -1, mac);
        }
        else if ( ip_ne == 1 )
        {
            ar_pool.free_addr_by_ip(PoolObjectSQL::VM, -1, ip);
        }
        else if ( ip6_ne == 1 )
        {
            ar_pool.free_addr_by_ip6(PoolObjectSQL::VM, -1, ip6);
        }
    }
    else
    {
        if ( mac_ne == 1 )
        {
            ar_pool.free_addr(ar_id, PoolObjectSQL::VM, -1, mac);
        }
        else if ( ip_ne == 1 )
        {
            ar_pool.free_addr_by_ip(ar_id, PoolObjectSQL::VM, -1, ip);
        }
        else if ( ip6_ne == 1 )
        {
            ar_pool.free_addr_by_ip6(ar_id, PoolObjectSQL::VM, -1, ip6);
        }
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void VirtualNetwork::free_addr(int arid, PoolObjectSQL::ObjectType ot, int oid,
                               const VirtualMachineNic * nic)
{
    const bool vrouter = ot == PoolObjectSQL::VROUTER;

    if (nic->is_shared())
    {
        auto ip = nic->vector_value(vrouter ? "VROUTER_IP" : "IP");

        if (!ip.empty())
        {
            if (arid < 0)
            {
                ar_pool.free_addr_by_ip(ot, oid, ip);
            }
            else
            {
                ar_pool.free_addr_by_ip(arid, ot, oid, ip);
            }
        }
        else
        {
            auto ip6 = nic->vector_value(vrouter ? "VROUTER_IP6" : "IP6");

            if (vrouter && ip6.empty())
            {
                ip6 = nic->vector_value("IP6"); // Older routers stored the IPv6 lease here.
            }

            if (ip6.empty())
            {
                return;
            }

            if (arid < 0)
            {
                ar_pool.free_addr_by_ip6(ot, oid, ip6);
            }
            else
            {
                ar_pool.free_addr_by_ip6(arid, ot, oid, ip6);
            }
        }
    }
    else
    {
        const auto& mac = nic->vector_value(vrouter ? "VROUTER_MAC" : "MAC");

        if (arid < 0)
        {
            ar_pool.free_addr(ot, oid, mac);
        }
        else
        {
            ar_pool.free_addr(arid, ot, oid, mac);
        }
    }
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void VirtualNetwork::remove_vm(int vmid, const VirtualMachineNics * remaining)
{
    if (remaining && remaining->has_floating_only_nic(oid))
    {
        return;
    }

    if (!ar_pool.has_vm(vmid))
    {
        clear_update_vm(vmid);
    }
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void VirtualNetwork::remove_vrouter(int vrid, const Template * remaining)
{
    // Non-floating NICs also keep the router associated with the network.
    if (remaining)
    {
        vector<const VectorAttribute *> nics;
        remaining->get("NIC", nics);

        for (const auto * nic : nics)
        {
            int vnid;

            if (nic->vector_value("NETWORK_ID", vnid) == 0 && vnid == oid)
            {
                return;
            }
        }
    }

    vrouters.del(vrid);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::replace_template(const std::string& tmpl_str,
                                     bool keep_restricted,
                                     std::string& error)
{
    string ra;

    unique_ptr<Template> new_tmpl = get_new_template();

    if ( !obj_template )
    {
        // This code should be unreachable
        error = "Trying to update uninitialized Virtual Network id="
                + to_string(get_oid());
        return -1;
    }

    if ( !new_tmpl )
    {
        error = "Cannot allocate a new template";
        return -1;
    }

    if ( new_tmpl->parse_str_or_xml(tmpl_str, error) != 0 )
    {
        return -1;
    }

    if ( keep_restricted &&
         new_tmpl->check_restricted(ra, obj_template.get(), false) )
    {
        error = "Tried to change restricted attribute: " + ra;

        return -1;
    }

    set_updated_attributes(new_tmpl.get(), true);

    obj_template = std::move(new_tmpl);

    if (post_update_template(error, nullptr) == -1)
    {
        return -1;
    }

    encrypt();

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::append_template(
        const string& tmpl_str, bool keep_restricted, string& error)
{
    unique_ptr<Template> new_tmpl = get_new_template();
    string rname;

    if ( !obj_template )
    {
        // This code should be unreachable
        error = "Trying to update uninitialized Virtual Network id="
                + to_string(get_oid());
        return -1;
    }

    if ( !new_tmpl )
    {
        error = "Cannot allocate a new template";
        return -1;
    }

    if ( new_tmpl->parse_str_or_xml(tmpl_str, error) != 0 )
    {
        return -1;
    }

    set_updated_attributes(new_tmpl.get(), false);

    if (keep_restricted &&
        new_tmpl->check_restricted(rname, obj_template.get(), true))
    {
        error ="User Template includes a restricted attribute " + rname;
        return -1;
    }

    obj_template->merge(new_tmpl.get());

    if (post_update_template(error, nullptr) == -1)
    {
        return -1;
    }

    encrypt();

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void VirtualNetwork::get_template_attribute(const string& name,
                                            string& value, int ar_id) const
{
    ar_pool.get_attribute(name, value, ar_id);

    if (value.empty())
    {
        PoolObjectSQL::get_template_attribute(name, value);
    }
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::get_template_attribute(const string& name, int& value,
                                           int ar_id) const
{
    int rc = ar_pool.get_attribute(name, value, ar_id);

    if (rc != 0)
    {
        if (PoolObjectSQL::get_template_attribute(name, value) == false)
        {
            rc = -1;
        }
    }

    return rc;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::reserve_addr(int rid, unsigned int rsize, AddressRange *rar,
                                 string& error_str)
{
    if (ar_pool.reserve_addr(rid, rsize, rar) != 0)
    {
        error_str = "Not enough free addresses in an address range";

        return -1;
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::reserve_addr(int rid, unsigned int rsize, unsigned int ar_id,
                                 AddressRange *rar, string& error_str)
{
    if (ar_pool.reserve_addr(rid, rsize, ar_id, rar) != 0)
    {
        ostringstream oss;

        oss << "Not enough free addresses in address range " << ar_id
            << ", or it does not exist";

        error_str = oss.str();

        return -1;
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::reserve_addr_by_ip(int rid, unsigned int rsize,
                                       unsigned int ar_id, const string& ip, AddressRange *rar, string& error_str)
{
    if (ar_pool.reserve_addr_by_ip(rid, rsize, ar_id, ip, rar)!=0)
    {
        ostringstream oss;

        oss << "Not enough free addresses in address range " << ar_id
            << ", or it does not exist";

        error_str = oss.str();

        return -1;
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::reserve_addr_by_ip6(int rid, unsigned int rsize,
                                        unsigned int ar_id, const string& ip, AddressRange *rar, string& error_str)
{
    if (ar_pool.reserve_addr_by_ip6(rid, rsize, ar_id, ip, rar)!=0)
    {
        ostringstream oss;

        oss << "Not enough free addresses in address range " << ar_id
            << ", or it does not exist";

        error_str = oss.str();

        return -1;
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::reserve_addr_by_mac(int rid, unsigned int rsize,
                                        unsigned int ar_id, const string& mac, AddressRange *rar, string& error_str)
{
    if (ar_pool.reserve_addr_by_mac(rid, rsize, ar_id, mac, rar)!=0)
    {
        ostringstream oss;

        oss << "Not enough free addresses in address range " << ar_id
            << ", or it does not exist";

        error_str = oss.str();

        return -1;
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

bool VirtualNetwork::is_reservation() const
{
    return parent_vid != -1;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void VirtualNetwork::get_security_groups(set<int> & sgs)
{
    for (auto sg_id : security_groups)
    {
        sgs.insert(sg_id);
    }

    ar_pool.get_all_security_groups(sgs);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int VirtualNetwork::parse_bridge_type(const string& vn_mad,
                                      const string& user_br_type,
                                      string& error_str)
{
    const VectorAttribute* vatt;
    std::vector<std::string> valid_br_types;

    std::string br_types;
    std::string req_br_type = one_util::trim(user_br_type);

    ostringstream oss;

    if ( Nebula::instance().get_vn_conf_attribute(vn_mad, vatt) != 0 )
    {
        goto error_conf;
    }

    if ( vatt->vector_value("BRIDGE_TYPE", br_types) == -1)
    {
        goto error;
    }

    for (const auto& raw_type : one_util::split(br_types, ','))
    {
        auto br_type = one_util::trim(raw_type);

        if (str_to_bridge_type(br_type) == UNDEFINED)
        {
            goto error;
        }

        valid_br_types.push_back(br_type);
    }

    if (valid_br_types.empty())
    {
        goto error;
    }

    if (req_br_type.empty())
    {
        bridge_type = valid_br_types.front();
        return 0;
    }

    for (const auto& br_type : valid_br_types)
    {
        if (br_type == req_br_type)
        {
            bridge_type = br_type;
            return 0;
        }
    }

    oss << "Attribute BRIDGE_TYPE has wrong value \"" << req_br_type
        << "\" for VN_MAD_CONF " << vn_mad << " in oned.conf";

    error_str = oss.str();

    return -1;

error_conf:
    oss << "VN_MAD named \"" << vn_mad << "\" is not defined in oned.conf";
    goto error_common;

error:
    oss << "Attribute bridge type in VN_MAD_CONF for "
        << vn_mad << " is missing or has wrong value in oned.conf";

error_common:
    error_str = oss.str();
    return -1;
}


/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void VirtualNetwork::encrypt()
{
    std::string one_key;
    Nebula::instance().get_configuration_attribute("ONE_KEY", one_key);

    obj_template->encrypt(one_key);
    ar_pool.encrypt(one_key);
}

void VirtualNetwork::decrypt()
{
    std::string one_key;
    Nebula::instance().get_configuration_attribute("ONE_KEY", one_key);

    obj_template->decrypt(one_key);
    ar_pool.decrypt(one_key);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void VirtualNetwork::commit(bool recover)
{
    if (!recover)
    {
        outdated << updated;
        updated.clear();
    }

    outdated << updating << error;

    updating.clear();
    error.clear();
}


void VirtualNetwork::commit(const std::set<int>& vm_ids)
{
    outdated << vm_ids;

    updated  -= vm_ids;
    updating -= vm_ids;
    error    -= vm_ids;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void VirtualNetwork::clear_update_vm(int vm_id)
{
    if ( updated.del(vm_id) == 0 )
    {
        return;
    }

    if ( updating.del(vm_id) == 0 )
    {
        return;
    }

    if ( error.del(vm_id) == 0 )
    {
        if (error.size() == 0 && state == UPDATE_FAILURE)
        {
            set_state(READY);
        }
        return;
    }

    outdated.del(vm_id);
}
