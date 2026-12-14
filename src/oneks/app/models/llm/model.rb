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

module OneKS

    # Registered Model, independent from Kubernetes deployments
    class Model < ODS::Document

        attr_reader :client, :body, :tag

        COMP          = 'MDL'
        RESOURCE_NAME = 'Model'
        TEMPLATE_TAG  = 'MODEL_BODY'
        DOCUMENT_TYPE = 122

        DOCUMENT_ATTRS = [
            :name,
            :description,
            :source,
            :publisher,
            :registration_time
        ]

        UPDATE_ATTRS = [
            :name,
            :description,
            :publisher
        ]

        ATTRIBUTE_CLASSES = {
            :source => Source
        }

        # Creates and allocates a Model document
        # @param client [OpenNebula::Client] OpenNebula client
        # @param attributes [Hash] Model registration attributes
        # @return [Model, OpenNebula::Error] allocated Model or creation error
        def self.create(client, attributes)
            source = Source.for(attributes[:source])

            rc = source.resolve!
            return rc if OpenNebula.is_error?(rc)

            rc = source.validate!
            return rc if OpenNebula.is_error?(rc)

            model = new(client)
            rc    = model.allocate(attributes.merge(:source => source.to_h))

            return rc if OpenNebula.is_error?(rc)

            model
        rescue ArgumentError => e
            OpenNebula::Error.new(e.message, ODS::ResponseHelper::VALIDATION_EC)
        rescue StandardError => e
            OpenNebula::Error.new("Error creating model: #{e.message}", OpenNebula::Error::EACTION)
        end

        def self.schema
            ModelSchema.new
        end

        #------------------------------------------------------
        # Document operations
        #------------------------------------------------------

        def allocate(attributes)
            template = {
                :registration_time => Time.now.to_i
            }.merge(attributes)

            super(template)
        end

        # Check every owner's deployments before deleting the model
        def delete
            client = ModelDeployment.lcm.pool.impersonate(nil)
            ids    = ModelDeployment.ids_by_model(client, id)
            return ids if OpenNebula.is_error?(ids)

            return OpenNebula::Error.new(
                "Cannot delete Model #{id} with existing Model Deployments: " \
                "#{ids.join(', ')}. Delete them first",
                OpenNebula::Error::EACTION
            ) unless ids.empty?

            super
        end

        #------------------------------------------------------
        # Serialization
        #------------------------------------------------------

        def plain_body
            body = super
            body[:source] = source.to_h

            body
        end

        def to_h(opts = {})
            document = super(opts)
            body     = document['DOCUMENT']['TEMPLATE'][TEMPLATE_TAG]

            body[:source] = source.to_h
            redact_sensitive_attrs!(body) unless include_sensitive?(opts)

            document
        end

        def to_json(opts = {})
            to_h(opts).to_json
        end

        private

        def sensitive_attrs
            super + source.class::SENSITIVE_ATTRS.map {|attribute| [:source, *Array(attribute)] }
        end

    end

end
