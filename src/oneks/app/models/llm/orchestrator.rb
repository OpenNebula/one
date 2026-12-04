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

        # Typed orchestrator configuration embedded in a ModelDeployment document.
        class Orchestrator

            attr_reader :type

            TYPES = ['kserve']
            GROUP_FAMILY = 'onellm'

            def initialize(attributes)
                @attributes = attributes.dup
                @type = attributes[:type]
            end

            def validate!
                validation = self.class::SCHEMA.call(to_h)

                return OpenNebula::Error.new(
                    {
                        'message' => 'Error validating deployment orchestrator',
                        'context' => validation.errors.to_h
                    },
                    OpenNebula::Error::ENOTDEFINED
                ) if validation.failure?
            end

            def validate_cluster!(cluster)
                return OpenNebula::Error.new(
                    'Cluster must be RUNNING', ODS::ResponseHelper::VALIDATION_EC
                ) unless cluster.running?

                return OpenNebula::Error.new(
                    'Cluster monitor must be enabled', ODS::ResponseHelper::VALIDATION_EC
                ) unless cluster.feature_enabled?(:monitor)

                platform = Array(cluster.applications).find do |application|
                    application.id == self.class::CHART_ID && !application.parent
                end

                return OpenNebula::Error.new(
                    "Cluster requires a ready onellm application '#{self.class::CHART_ID}'",
                    ODS::ResponseHelper::VALIDATION_EC
                ) unless platform && Application.install_complete?(
                    cluster.applications, platform.release_name
                ) && !Application.failed_entry(cluster.applications, platform.release_name)

                groups = Array(cluster.node_groups).map do |reference|
                    group = NodeGroup.new_from_id(cluster.client, reference[:id])
                    return group if OpenNebula.is_error?(group)

                    group
                end

                return OpenNebula::Error.new(
                    "Cluster requires ready workers of family #{self.class::GROUP_FAMILY}",
                    ODS::ResponseHelper::VALIDATION_EC
                ) unless groups.any? do |group|
                    group.cluster_id == cluster.id && group.family == self.class::GROUP_FAMILY &&
                    group.running? && !Array(group.vms).empty? && group.ready?
                end
            end

            def inputs
                self.class::USER_INPUTS
            end

            #------------------------------------------------------
            # Common Orchestrator Operations
            #------------------------------------------------------

            def deploy(_deployment)
                raise NotImplementedError
            end

            def undeploy(_deployment)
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
                return attributes if attributes.is_a?(Orchestrator)

                raise ArgumentError,
                      'Deployment orchestrator must be a hash' unless attributes.is_a?(Hash)

                klass = case attributes[:type]
                        when KServe::TYPE then KServe
                        end
                unless klass
                    raise ArgumentError,
                          "Unsupported deployment orchestrator type #{attributes[:type].inspect}"
                end

                klass.new(attributes)
            end

        end

    end

end
