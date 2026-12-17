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

#ifndef PKI_SERVICE_GRPC_H
#define PKI_SERVICE_GRPC_H

#include "RequestGRPC.h"
#include "PkiAPI.h"

#include "pki.grpc.pb.h"

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

class PkiService final : public one::pki::PkiService::Service
{
public:
    grpc::Status Init(grpc::ServerContext* context,
                      const one::pki::InitRequest* request,
                      one::ResponseXML* response) override;

    grpc::Status Ca(grpc::ServerContext* context,
                    const one::pki::CaRequest* request,
                    one::ResponseXML* response) override;

    grpc::Status Sign(grpc::ServerContext* context,
                      const one::pki::SignRequest* request,
                      one::ResponseXML* response) override;

    grpc::Status List(grpc::ServerContext* context,
                      const one::pki::ListRequest* request,
                      one::ResponseXML* response) override;
};

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

class PkiInitGRPC : public RequestGRPC, public PkiAPI
{
public:
    PkiInitGRPC() :
        RequestGRPC("one.pki.init", "/one.pki.PkiService/Init"),
        PkiAPI(static_cast<Request&>(*this))
    {}

    void request_execute(const google::protobuf::Message* _request,
                         google::protobuf::Message*       _response,
                         RequestAttributesGRPC& att) override;
};

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

class PkiCaGRPC : public RequestGRPC, public PkiCaAPI
{
public:
    PkiCaGRPC() :
        RequestGRPC("one.pki.ca", "/one.pki.PkiService/Ca"),
        PkiCaAPI(static_cast<Request&>(*this))
    {}

    void request_execute(const google::protobuf::Message* _request,
                         google::protobuf::Message*       _response,
                         RequestAttributesGRPC& att) override;
};

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

class PkiSignGRPC : public RequestGRPC, public PkiAPI
{
public:
    PkiSignGRPC() :
        RequestGRPC("one.pki.sign", "/one.pki.PkiService/Sign"),
        PkiAPI(static_cast<Request&>(*this))
    {}

    void request_execute(const google::protobuf::Message* _request,
                         google::protobuf::Message*       _response,
                         RequestAttributesGRPC& att) override;
};

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

class PkiListGRPC : public RequestGRPC, public PkiAPI
{
public:
    PkiListGRPC() :
        RequestGRPC("one.pki.list", "/one.pki.PkiService/List"),
        PkiAPI(static_cast<Request&>(*this))
    {}

    void request_execute(const google::protobuf::Message* _request,
                         google::protobuf::Message*       _response,
                         RequestAttributesGRPC& att) override;
};

#endif
