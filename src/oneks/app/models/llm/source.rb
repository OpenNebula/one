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

    class Model < ODS::Document

        # Base class for model artifact sources embedded in a Model document
        class Source

            attr_reader :type, :size, :credentials

            SENSITIVE_ATTRS = [:credentials]
            TYPES           = ['huggingface']

            def initialize(type, credentials = {})
                @type        = type
                @credentials = credentials || {}
            end

            def validate!
                validation = self.class::SCHEMA.call(to_h)

                return OpenNebula::Error.new(
                    {
                        'message' => 'Error validating model source',
                        'context' => validation.errors.to_h
                    },
                    OpenNebula::Error::ENOTDEFINED
                ) if validation.failure?
            end

            def resolve!
                raise NotImplementedError
            end

            def identity
                raise NotImplementedError
            end

            def artifact_uri
                raise NotImplementedError
            end

            def artifact_credentials
                raise NotImplementedError
            end

            def inputs
                self.class::USER_INPUTS
            end

            #------------------------------------------------------
            # Serialization
            #------------------------------------------------------

            def to_h
                attributes = identity
                attributes[:size] = size if size
                attributes[:credentials] = credentials unless credentials.empty?

                attributes
            end

            def to_json(*args)
                to_h.to_json(*args)
            end

            def self.json_create(attributes)
                self.for(attributes)
            end

            def self.for(attributes)
                return attributes if attributes.is_a?(Source)
                raise ArgumentError, 'Model source must be a hash' unless attributes.is_a?(Hash)

                klass = case attributes[:type]
                        when HuggingFace::TYPE then HuggingFace
                        end

                raise(
                    ArgumentError,
                    "Unsupported model source type #{attributes[:type].inspect}"
                ) unless klass

                klass.new(attributes)
            end

        end

    end

end
