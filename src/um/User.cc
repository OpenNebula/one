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

#include "User.h"
#include "Nebula.h"
#include "Group.h"
#include "NebulaUtil.h"

#include <sstream>

using namespace std;

const string User::INVALID_NAME_CHARS = " :\t\n\v\f\r";
const string User::INVALID_PASS_CHARS = " \t\n\v\f\r";

namespace
{
    bool validate_password_length(const std::string& driver, const std::string& password, std::string& error_str)
    {
        static const std::unordered_map<std::string, size_t> max_length_constraints =
        {
            {"ssh", 16 * 1024},             // SSH private key (16 KB)
            {"x509", 64 * 1024},            // X.509 certificate (64 KB)
            {"ldap", 256},                  // LDAP password (256 characters)
            {"saml", 12 * 1024},            // SAML issuer URL (12 KB)
            {"server_cipher", 4096},        // Encrypted key (4 KB)
            {"server_x509", 64 * 1024},     // Server X.509 certificate (64 KB)
            {"core",  256},                 // Core authentication (256 characters)
            {"sunstone", 256}               // Sunstone authentication (256 characters)
        };

        if (max_length_constraints.find(driver) == max_length_constraints.end())
        {
            return true;
        }

        const auto max_len = max_length_constraints.at(driver);

        if (password.size() > max_len)
        {
            error_str = "Password is longer than max allowed length. Max allowed length for the driver " +
                        driver + " : " + std::to_string(max_len) + " bytes";

            return false;
        }

        return true;
    }
}

/* ************************************************************************** */
/* User :: Database Access Functions                                          */
/* ************************************************************************** */

int User::select(SqlDB * db)
{
    int rc;

    rc = PoolObjectSQL::select(db);

    if ( rc != 0 )
    {
        return rc;
    }

    return quota.select(oid, db->get_local_db());
}

/* -------------------------------------------------------------------------- */

int User::select(SqlDB * db, const string& name, int uid)
{
    int rc;

    rc = PoolObjectSQL::select(db, name, uid);

    if ( rc != 0 )
    {
        return rc;
    }

    return quota.select(oid, db->get_local_db());
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int User::drop(SqlDB * db)
{
    int rc;

    rc = PoolObjectSQL::drop(db);

    if ( rc == 0 )
    {
        rc += quota.drop(db->get_local_db());
    }

    return rc;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int User::insert(SqlDB *db, string& error_str)
{
    int rc;

    rc = insert_replace(db, false, error_str);

    if (rc == 0)
    {
        rc = quota.insert(oid, db->get_local_db(), error_str);
    }

    return rc;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int User::insert_replace(SqlDB *db, bool replace, string& error_str)
{
    ostringstream   oss;

    int    rc;
    string xml_body;

    char * sql_username;
    char * sql_xml;

    // Set itself as the owner
    set_user(oid, name);

    // Update the User

    sql_username = db->escape_str(name);

    if ( sql_username == 0 )
    {
        goto error_username;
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
    if (replace)
    {
        oss << "UPDATE " << one_db::user_table << " SET "
            << "name = '"    <<   sql_username    << "', "
            << "body = '"    <<   sql_xml         << "', "
            << "uid = "      <<   uid             << ", "
            << "gid = "      <<   gid             << ", "
            << "owner_u = "  <<   owner_u         << ", "
            << "group_u = "  <<   group_u         << ", "
            << "other_u = "  <<   other_u
            << " WHERE oid = " << oid;
    }
    else
    {
        oss << "INSERT INTO " << one_db::user_table
            << " (" << one_db::user_db_names << ") VALUES ("
            <<          oid             << ","
            << "'" <<   sql_username    << "',"
            << "'" <<   sql_xml         << "',"
            <<          uid             << ","
            <<          gid             << ","
            <<          owner_u         << ","
            <<          group_u         << ","
            <<          other_u         << ")";
    }

    rc = db->exec_wr(oss);

    db->free_str(sql_username);
    db->free_str(sql_xml);

    return rc;

error_xml:
    db->free_str(sql_username);
    db->free_str(sql_xml);

    error_str = "Error transforming the User to XML.";

    goto error_common;

error_body:
    db->free_str(sql_username);
    goto error_generic;

error_username:
    goto error_generic;

error_generic:
    error_str = "Error inserting User in DB.";
error_common:
    return -1;
}

/* ************************************************************************** */
/* User :: Misc                                                               */
/* ************************************************************************** */

string& User::to_xml(string& xml) const
{
    return to_xml_extended(xml, false);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

string& User::to_xml_extended(string& xml) const
{
    return to_xml_extended(xml, true);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

string& User::to_xml_extended(string& xml, bool extended) const
{
    ostringstream oss;

    string template_xml;
    string collection_xml;
    string token_xml;

    int  enabled_int = enabled?1:0;

    oss <<
        "<USER>"
        "<ID>"          << oid         <<"</ID>"         <<
        "<GID>"         << gid         <<"</GID>"        <<
        groups.to_xml(collection_xml)  <<
        "<GNAME>"       << gname       <<"</GNAME>"      <<
        "<NAME>"        << name        <<"</NAME>"       <<
        "<PASSWORD>"    <<one_util::escape_xml(password)   <<"</PASSWORD>"   <<
        "<AUTH_DRIVER>" <<one_util::escape_xml(auth_driver)<<"</AUTH_DRIVER>"<<
        "<ENABLED>"     << enabled_int <<"</ENABLED>"    <<
        login_tokens.to_xml(token_xml) <<
        obj_template->to_xml(template_xml);

    if (extended)
    {
        string quota_xml;
        string def_quota_xml;

        oss << quota.to_xml(quota_xml)
            << Nebula::instance().get_default_user_quota().to_xml(def_quota_xml);
    }

    oss << "</USER>";

    xml = oss.str();

    return xml;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int User::from_xml(const string& xml)
{
    int rc = 0;

    int int_enabled;

    string error;

    vector<xmlNodePtr> content;

    // Initialize the internal XML object
    update_from_str(xml);

    rc += xpath(oid,        "/USER/ID",          -1);
    rc += xpath(gid,        "/USER/GID",         -1);
    rc += xpath(gname,      "/USER/GNAME",       "not_found");
    rc += xpath(name,       "/USER/NAME",        "not_found");
    rc += xpath(password,   "/USER/PASSWORD",    "not_found");
    rc += xpath(auth_driver, "/USER/AUTH_DRIVER", UserPool::CORE_AUTH);
    rc += xpath(int_enabled, "/USER/ENABLED",     0);

    enabled = int_enabled;

    // Set itself as the owner
    set_user(oid, name);

    ObjectXML::get_nodes("/USER/LOGIN_TOKEN", content);

    if (!content.empty())
    {
        login_tokens.from_xml_node(content);
    }

    ObjectXML::free_nodes(content);

    // Get associated metadata for the user
    ObjectXML::get_nodes("/USER/TEMPLATE", content);

    if (content.empty())
    {
        return -1;
    }

    rc += obj_template->from_xml_node(content[0]);

    ObjectXML::free_nodes(content);

    rc += vm_actions.set_auth_ops(*obj_template, error);

    rc += groups.from_xml(this, "/USER/");

    if (rc != 0)
    {
        return -1;
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int User::split_secret(const string& secret, string& user, string& pass)
{
    size_t pos;
    int    rc = -1;

    pos = secret.find(":");

    if (pos != string::npos)
    {
        user = secret.substr(0, pos);
        pass = secret.substr(pos+1);

        rc = 0;
    }

    return rc;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int User::set_auth_driver(const string& new_auth,
                          const string& new_passwd,
                          string& error_str)
{
    if (!pass_can_change(new_auth))
    {
        if (!new_passwd.empty())
        {
            error_str = "Password cannot be set for authentication driver " + new_auth + ".";
            return -1;
        }
    }
    else
    {
        bool password_required = true;

        if (Nebula::instance().get_auth_conf_attribute(
                new_auth, "PASSWORD_REQUIRED", password_required) != 0)
        {
            password_required = true;
        }

        if (password_required && new_passwd.empty())
        {
            error_str = "Invalid password, it cannot be empty.";
            return -1;
        }
    }

    const string old_auth = auth_driver;
    auth_driver = new_auth;

    if (!new_passwd.empty() && set_password(new_passwd, error_str) != 0)
    {
        auth_driver = old_auth;
        return -1;
    }

    session->reset();

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int User::set_password(const string& passwd, string& error_str)
{
    int rc = 0;

    if (pass_is_valid(passwd, auth_driver, error_str))
    {
        if (auth_driver == UserPool::CORE_AUTH)
        {
            password = one_util::sha256_digest(passwd);
        }
        else
        {
            password = passwd;
        }

        session->reset();

        login_tokens.reset();
    }
    else
    {
        rc = -1;
    }

    return rc;
};

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

bool User::pass_is_valid(const string& pass, const std::string& auth_driver, string& error_str)
{
    if ( pass.empty() )
    {
        error_str = "Invalid password, it cannot be empty";
        return false;
    }

    if (!validate_password_length(auth_driver, pass, error_str))
    {
        return false;
    }

    size_t pos = pass.find_first_of(INVALID_PASS_CHARS);

    if ( pos != string::npos )
    {
        ostringstream oss;
        oss << "Invalid password, character '" << pass.at(pos) << "' is not allowed";

        error_str = oss.str();
        return false;
    }

    return true;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int User::get_umask() const
{
    string umask_st;
    int umask;

    istringstream iss;

    get_template_attribute("UMASK", umask_st);

    if (umask_st.empty())
    {
        Nebula::instance().get_configuration_attribute("DEFAULT_UMASK", umask_st);
    }

    iss.str(umask_st);

    iss >> oct >> umask;

    return (umask & 0777);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int User::get_default_umask()
{
    string umask_st;
    int umask;

    istringstream iss;

    Nebula::instance().get_configuration_attribute("DEFAULT_UMASK", umask_st);

    iss.str(umask_st);

    iss >> oct >> umask;

    return (umask & 0777);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int User::post_update_template(string& error, Template *_old_tmpl)
{
    return vm_actions.set_auth_ops(*obj_template, error);
}
