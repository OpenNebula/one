# -------------------------------------------------------------------------- #
# Copyright 2002-2026, OpenNebula Project, OpenNebula Systems                #
#                                                                            #
# Licensed under the Apache License, Version 2.0 (the "License"); you may    #
# not use this file except in compliance with the License. You may obtain    #
# a copy of the License at                                                   #
#                                                                            #
# http://www.apache.org/licenses/LICENSE-2.0                                 #
#                                                                            #
# Unless required by applicable law or agreed to in writing, software        #
# distributed under the License is distributed on an "AS IS" BASIS,          #
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.   #
# See the License for the specific language governing permissions and        #
# limitations under the License.                                             #
#--------------------------------------------------------------------------- #

require 'opennebula/grpc/pki_services_pb'

module GRPCMappings

    PKI_MAP = {
        'pki.init' => lambda do |one_auth, endpoint, *args, options|
            stub = One::Pki::PkiService::Stub.new(endpoint, :this_channel_is_insecure)
            req  = One::Pki::InitRequest.new(:session_id => one_auth,
                                             :key_type   => args[0],
                                             :force      => args[1])
            stub.init(req, options)
        end,

        'pki.ca' => lambda do |one_auth, endpoint, *_args, options|
            stub = One::Pki::PkiService::Stub.new(endpoint, :this_channel_is_insecure)
            req  = One::Pki::CaRequest.new(:session_id => one_auth)
            stub.ca(req, options)
        end,

        'pki.sign' => lambda do |one_auth, endpoint, *args, options|
            stub = One::Pki::PkiService::Stub.new(endpoint, :this_channel_is_insecure)
            req  = One::Pki::SignRequest.new(:session_id => one_auth,
                                             :csr        => args[0],
                                             :service    => args[1],
                                             :target     => args[2])
            stub.sign(req, options)
        end,

        'pki.list' => lambda do |one_auth, endpoint, *_args, options|
            stub = One::Pki::PkiService::Stub.new(endpoint, :this_channel_is_insecure)
            req  = One::Pki::ListRequest.new(:session_id => one_auth)
            stub.list(req, options)
        end
    }.freeze

end
