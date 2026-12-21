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

#ifndef PKI_API_H
#define PKI_API_H

#include "Request.h"
#include "SharedAPI.h"

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

/**
 *  Zone certificate authority (one.pki.*). None of these calls returns the
 *  CA private key. It is stored in clear in the pki table, anyone who can
 *  read the database (its backups, one.system.sqlquery for oneadmin) can
 *  read it.
 */
class PkiAPI: public SharedAPI
{
protected:
    PkiAPI(Request &r) : SharedAPI(r)
    {
        request.auth_op(AuthRequest::ADMIN);
    };

    ~PkiAPI() override = default;

    /* API calls */
    static Request::ErrorCode init(const std::string& key_type,
                                   bool force,
                                   std::string& ca_pem,
                                   RequestAttributes& att);

    static Request::ErrorCode ca(std::string& ca_pem, RequestAttributes& att);

    static Request::ErrorCode sign(const std::string& csr_pem,
                                   const std::string& service,
                                   const std::string& target,
                                   std::string& cert_pem,
                                   RequestAttributes& att);

    static Request::ErrorCode list(std::string& xml, RequestAttributes& att);
};

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

/**
 *  The CA certificate is public and can be read from any server of the zone
 */
class PkiCaAPI : public PkiAPI
{
protected:
    PkiCaAPI(Request &r) : PkiAPI(r)
    {
        request.auth_op(AuthRequest::USE);
        request.leader_only(false);
        request.zone_disabled(true);
    }
};

#endif
