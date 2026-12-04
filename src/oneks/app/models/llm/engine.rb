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

    class ModelDeployment < ODS::Document

        # Typed engine configuration embedded in a ModelDeployment document.
        class Engine

            attr_reader :type

            TYPES = ['vllm']

            def initialize(attributes)
                @attributes = attributes.dup
                @type = attributes[:type]
            end

            def validate!
                validation = self.class::SCHEMA.call(to_h)

                return OpenNebula::Error.new(
                    {
                        'message' => 'Error validating deployment engine',
                        'context' => validation.errors.to_h
                    },
                    OpenNebula::Error::ENOTDEFINED
                ) if validation.failure?
            end

            def inputs
                self.class::USER_INPUTS
            end

            # Describe an OpenAI-compatible server exposing /health on the given port.
            # The orchestrator supplies the artifact, transport and requested resources;
            # engines return image, command, args and environment without platform resources.
            def runtime(model_path:, model_names:, port:, tls:, gpu:)
                raise NotImplementedError
            end

            #------------------------------------------------------
            # Serialization
            #------------------------------------------------------

            def to_h
                @attributes.dup
            end

            def to_json(*args)
                to_h.to_json(*args)
            end

            def self.json_create(attributes)
                self.for(attributes)
            end

            def self.for(attributes)
                return attributes if attributes.is_a?(Engine)

                raise(
                    ArgumentError, 'Deployment engine must be a hash'
                ) unless attributes.is_a?(Hash)

                klass = case attributes[:type]
                        when VLLM::TYPE then VLLM
                        end

                raise(
                    ArgumentError, "Unsupported deployment engine type #{attributes[:type].inspect}"
                ) unless klass

                klass.new(attributes)
            end

        end

    end

end
