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

#include "PkiServiceGRPC.h"

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

grpc::Status PkiService::Init(grpc::ServerContext* context,
                              const one::pki::InitRequest* request,
                              one::ResponseXML* response)
{
    return PkiInitGRPC().execute(context, request, response);
}

grpc::Status PkiService::Ca(grpc::ServerContext* context,
                            const one::pki::CaRequest* request,
                            one::ResponseXML* response)
{
    return PkiCaGRPC().execute(context, request, response);
}

grpc::Status PkiService::Sign(grpc::ServerContext* context,
                              const one::pki::SignRequest* request,
                              one::ResponseXML* response)
{
    return PkiSignGRPC().execute(context, request, response);
}

grpc::Status PkiService::List(grpc::ServerContext* context,
                              const one::pki::ListRequest* request,
                              one::ResponseXML* response)
{
    return PkiListGRPC().execute(context, request, response);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void PkiInitGRPC::request_execute(const google::protobuf::Message* _request,
                                  google::protobuf::Message*       _response,
                                  RequestAttributesGRPC& att)
{
    auto request = static_cast<const one::pki::InitRequest*>(_request);

    std::string ca_pem;

    auto ec = init(request->key_type(), request->force(), ca_pem, att);

    response(ec, ca_pem, att);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void PkiCaGRPC::request_execute(const google::protobuf::Message* _request,
                                google::protobuf::Message*       _response,
                                RequestAttributesGRPC& att)
{
    std::string ca_pem;

    auto ec = ca(ca_pem, att);

    response(ec, ca_pem, att);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void PkiSignGRPC::request_execute(const google::protobuf::Message* _request,
                                  google::protobuf::Message*       _response,
                                  RequestAttributesGRPC& att)
{
    auto request = static_cast<const one::pki::SignRequest*>(_request);

    std::string cert_pem;

    auto ec = sign(request->csr(),
                   request->service(),
                   request->target(),
                   cert_pem,
                   att);

    response(ec, cert_pem, att);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void PkiListGRPC::request_execute(const google::protobuf::Message* _request,
                                  google::protobuf::Message*       _response,
                                  RequestAttributesGRPC& att)
{
    std::string xml;

    auto ec = list(xml, att);

    response(ec, xml, att);
}
