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

require 'opennebula/xml_element'

module OpenNebula

    # Client for the zone certificate authority (one.pki.*). oned owns the CA
    # private key, this class only sends certificate requests and reads the
    # CA certificate and the issuance log.
    class PKI

        PKI_METHODS = {
            :init  => 'pki.init',
            :ca    => 'pki.ca',
            :sign  => 'pki.sign',
            :list  => 'pki.list'
        }

        # @param client [OpenNebula::Client]
        def initialize(client)
            @client = client
        end

        # Creates the CA of the zone
        #
        # @param key_type [String] 'rsa' (4096 bits) or 'ec' (P-256)
        # @param force [Boolean] replace the existing CA, it is kept on error
        # @return [String, OpenNebula::Error] CA certificate PEM or error
        def init(key_type = 'rsa', force = false)
            @client.call(PKI_METHODS[:init], key_type.to_s, force)
        end

        # @return [String, OpenNebula::Error] CA certificate PEM or error
        def ca
            @client.call(PKI_METHODS[:ca])
        end

        # Signs a certificate request with the CA
        #
        # @param csr [String] certificate request PEM
        # @param service [String] name of the service the certificate is for
        # @param target [String] host holding the certificate
        # @return [String, OpenNebula::Error] certificate PEM or error
        def sign(csr, service, target = '')
            @client.call(PKI_METHODS[:sign], csr.to_s, service.to_s,
                         target.to_s)
        end

        # CA information and issuance log
        #
        # @return [OpenNebula::XMLElement, OpenNebula::Error] PKI document
        def list
            rc = @client.call(PKI_METHODS[:list])

            return rc if OpenNebula.is_error?(rc)

            xml = XMLElement.new
            xml.initialize_xml(rc, 'PKI')

            xml
        end

    end

end
