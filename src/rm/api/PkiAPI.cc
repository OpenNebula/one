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

#include "PkiAPI.h"
#include "Nebula.h"
#include "PKI.h"

using namespace std;

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

Request::ErrorCode PkiAPI::init(const string& key_type, bool force,
                                string& ca_pem, RequestAttributes& att)
{
    if (!att.is_admin())
    {
        att.resp_msg = "only the oneadmin group can manage the CA";
        return Request::AUTHORIZATION;
    }

    if (force && !att.is_oneadmin())
    {
        att.resp_msg = "only oneadmin can replace the CA";
        return Request::AUTHORIZATION;
    }

    PKI::KeyType kt;

    if (!PKI::str_to_key_type(key_type, kt))
    {
        att.resp_msg = "Unknown key type '" + key_type + "', use rsa or ec";
        return Request::ACTION;
    }

    string error;

    int rc = Nebula::instance().get_pki()->init(kt, force, ca_pem, error);

    if (rc != 0)
    {
        att.resp_msg = error;
        return Request::ACTION;
    }

    return Request::SUCCESS;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

Request::ErrorCode PkiAPI::ca(string& ca_pem, RequestAttributes& att)
{
    if (Nebula::instance().get_pki()->ca_certificate(ca_pem) != 0)
    {
        att.resp_msg = "No CA found, run 'onecert init' first";
        return Request::ACTION;
    }

    return Request::SUCCESS;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

Request::ErrorCode PkiAPI::sign(const string& csr_pem, const string& service,
                                const string& target, string& cert_pem,
                                RequestAttributes& att)
{
    if (!att.is_admin())
    {
        att.resp_msg = "only the oneadmin group can sign certificates";
        return Request::AUTHORIZATION;
    }

    if (service.empty())
    {
        att.resp_msg = "Service name cannot be empty";
        return Request::ACTION;
    }

    string error;

    int rc = Nebula::instance().get_pki()->sign(csr_pem, service, target,
                                                cert_pem, error);

    if (rc == -1)
    {
        att.resp_msg = "No CA found, run 'onecert init' first";
        return Request::ACTION;
    }
    else if (rc != 0)
    {
        att.resp_msg = error;
        return Request::ACTION;
    }

    return Request::SUCCESS;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

Request::ErrorCode PkiAPI::list(string& xml, RequestAttributes& att)
{
    if (!att.is_admin())
    {
        att.resp_msg = "only the oneadmin group can list issued certificates";
        return Request::AUTHORIZATION;
    }

    int rc = Nebula::instance().get_pki()->to_xml(xml);

    if (rc == -1)
    {
        att.resp_msg = "No CA found, run 'onecert init' first";
        return Request::ACTION;
    }
    else if (rc != 0)
    {
        att.resp_msg = "Cannot read the issuance log";
        return Request::ACTION;
    }

    return Request::SUCCESS;
}
