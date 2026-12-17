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

#include "PkiXRPC.h"

using namespace std;

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void PkiInitXRPC::request_execute(xmlrpc_c::paramList const& paramList,
                                  RequestAttributesXRPC& att)
{
    string ca_pem;

    auto ec = init(paramList.getString(1),  // key type
                   paramList.getBoolean(2), // force
                   ca_pem,
                   att);

    response(ec, ca_pem, att);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void PkiCaXRPC::request_execute(xmlrpc_c::paramList const& paramList,
                                RequestAttributesXRPC& att)
{
    string ca_pem;

    auto ec = ca(ca_pem, att);

    response(ec, ca_pem, att);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void PkiSignXRPC::request_execute(xmlrpc_c::paramList const& paramList,
                                  RequestAttributesXRPC& att)
{
    string cert_pem;

    auto ec = sign(paramList.getString(1), // csr
                   paramList.getString(2), // service
                   paramList.getString(3), // target
                   cert_pem,
                   att);

    response(ec, cert_pem, att);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void PkiListXRPC::request_execute(xmlrpc_c::paramList const& paramList,
                                  RequestAttributesXRPC& att)
{
    string xml;

    auto ec = list(xml, att);

    response(ec, xml, att);
}
