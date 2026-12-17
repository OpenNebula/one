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

#ifndef PKI_XRPC_H
#define PKI_XRPC_H

#include "RequestXRPC.h"
#include "PkiAPI.h"

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

class PkiInitXRPC : public RequestXRPC, public PkiAPI
{
public:
    PkiInitXRPC() :
        RequestXRPC("one.pki.init",
                    "Creates the zone certificate authority",
                    "A:ssb"),
        PkiAPI(static_cast<Request&>(*this))
    {}

    void request_execute(xmlrpc_c::paramList const& _paramList,
                         RequestAttributesXRPC& att) override;
};

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

class PkiCaXRPC : public RequestXRPC, public PkiCaAPI
{
public:
    PkiCaXRPC() :
        RequestXRPC("one.pki.ca",
                    "Returns the CA certificate",
                    "A:s"),
        PkiCaAPI(static_cast<Request&>(*this))
    {}

    void request_execute(xmlrpc_c::paramList const& _paramList,
                         RequestAttributesXRPC& att) override;
};

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

class PkiSignXRPC : public RequestXRPC, public PkiAPI
{
public:
    PkiSignXRPC() :
        RequestXRPC("one.pki.sign",
                    "Signs a certificate request with the CA",
                    "A:ssss"),
        PkiAPI(static_cast<Request&>(*this))
    {}

    void request_execute(xmlrpc_c::paramList const& _paramList,
                         RequestAttributesXRPC& att) override;
};

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

class PkiListXRPC : public RequestXRPC, public PkiAPI
{
public:
    PkiListXRPC() :
        RequestXRPC("one.pki.list",
                    "Returns the CA information and the issued certificates",
                    "A:s"),
        PkiAPI(static_cast<Request&>(*this))
    {}

    void request_execute(xmlrpc_c::paramList const& _paramList,
                         RequestAttributesXRPC& att) override;
};

#endif
