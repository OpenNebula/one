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

    # Independent serving deployment; consumes existing Cluster infrastructure.
    class ModelDeployment < ODS::Document

        include ODS::StateMachine
        include ODS::Errorable
        include ODS::Jobable

        attr_reader :client, :body, :tag

        COMP           = 'MDP'
        RESOURCE_NAME  = 'Model Deployment'
        TEMPLATE_TAG   = 'MODEL_DEPLOYMENT_BODY'
        DOCUMENT_TYPE  = 123
        DOCUMENT_ATTRS = [
            :name,
            :description,
            :model_id,
            :cluster_id,
            :state,
            :url,
            :orchestrator,
            :engine,
            :roles,
            :manifest,
            :registration_time
        ]

        # Attributes that can be modified during an user update
        UPDATE_ATTRS = [
            :name,
            :description
        ]

        ATTRIBUTE_CLASSES = {
            :orchestrator => Orchestrator,
            :engine       => Engine
        }

        state_machine(
            :initial => :PENDING,
            :transitions => {
                :PENDING           => [:DEPLOYING, :DELETING],
                :DEPLOYING         => [:RUNNING, :DEPLOYING_FAILURE],
                :RUNNING           => [:DELETING, :DEPLOYING_FAILURE],
                :DEPLOYING_FAILURE => [:DEPLOYING, :RUNNING, :DELETING],
                :DELETING          => [:DONE, :DELETING_FAILURE],
                :DELETING_FAILURE  => [:DELETING],
                :DONE              => []
            }
        )

        RECOVER_STATES = {
            :DEPLOYING_FAILURE => :DEPLOYING,
            :DELETING_FAILURE  => :DELETING
        }

        RECOVER_ACTIONS = [:retry, :success, :failure, :delete_db]

        # Logs state changes validated by ODS::StateMachine
        def state=(new_state)
            previous = state

            super(new_state)
            return if previous == state

            Log.info(COMP, "Deployment #{id} changed state from #{previous} to #{state}", id)

            clear_error unless RECOVER_STATES.key?(state)
        end

        #------------------------------------------------------
        # Object, template & schema methods
        #------------------------------------------------------

        def initialize(client, id: nil, xml: nil)
            super(client, :state_path => [:@body, :state], :id => id, :xml => xml)
        end

        def self.create(client, attributes, actor:)
            prepared = prepare_manifest(client, attributes)
            return prepared if OpenNebula.is_error?(prepared)

            deployment = new(client)
            rc = deployment.allocate(prepared)
            return rc if OpenNebula.is_error?(rc)

            deployment.manifest = deployment.manifest.gsub('$ONEKS_DEPLOYMENT_ID',
                                                           deployment.id.to_s)
            rc = deployment.update
            return rc if OpenNebula.is_error?(rc)

            rc = deployment.deploy(:actor => actor)
            return rc if OpenNebula.is_error?(rc)

            rc = deployment.info
            return rc if OpenNebula.is_error?(rc)

            deployment
        rescue ArgumentError => e
            OpenNebula::Error.new(e.message, ODS::ResponseHelper::VALIDATION_EC)
        end

        # Returns deployment IDs for a cluster, using the supplied client's visibility.
        def self.ids_by_cluster(client, cluster_id)
            pool = ModelDeploymentDocumentPool.new(:client => client)
            rc   = pool.info
            return rc if OpenNebula.is_error?(rc)

            pool.filter_map do |deployment|
                return deployment if OpenNebula.is_error?(deployment)

                deployment.id if deployment.cluster_id == cluster_id
            end
        end

        # Returns deployment IDs for a model
        def self.ids_by_model(client, model_id)
            pool = ModelDeploymentDocumentPool.new(:client => client)
            rc   = pool.info
            return rc if OpenNebula.is_error?(rc)

            pool.filter_map do |deployment|
                return deployment if OpenNebula.is_error?(deployment)

                deployment.id if deployment.model_id == model_id
            end
        end

        def self.preview(client, attributes)
            prepared = prepare_manifest(client, attributes)
            return prepared if OpenNebula.is_error?(prepared)

            { :manifest => prepared[:manifest] }
        end

        def self.prepare_manifest(client, attributes)
            orchestrator = Orchestrator.for(attributes[:orchestrator])
            engine       = Engine.for(attributes[:engine])

            rc = orchestrator.validate!
            return rc if OpenNebula.is_error?(rc)

            rc = engine.validate!
            return rc if OpenNebula.is_error?(rc)

            model = Model.new_from_id(client, attributes[:model_id])
            return model if OpenNebula.is_error?(model)

            cluster = Cluster.new_from_id(client, attributes[:cluster_id])
            return cluster if OpenNebula.is_error?(cluster)

            rc = orchestrator.validate_cluster!(cluster)
            return rc if OpenNebula.is_error?(rc)

            if attributes.key?(:manifest)
                rc = validate_manifest(attributes[:manifest])
                return rc if OpenNebula.is_error?(rc)
            end

            definition = attributes.merge(
                :orchestrator => orchestrator.to_h,
                :engine => engine.to_h
            )

            definition[:manifest] = attributes.fetch(:manifest) do
                orchestrator.render(definition, model, :deployment_id => '$ONEKS_DEPLOYMENT_ID')
            end

            definition
        rescue ArgumentError => e
            OpenNebula::Error.new(e.message, ODS::ResponseHelper::VALIDATION_EC)
        end

        # Returns the validated YAML documents for callers that need to reuse them.
        def self.validate_manifest(manifest)
            return OpenNebula::Error.new(
                'Manifest must be a non-empty YAML string', ODS::ResponseHelper::VALIDATION_EC
            ) unless manifest.is_a?(String) && !manifest.strip.empty?

            YAML.parse_stream(manifest).children.map do |document|
                stream = Psych::Nodes::Stream.new
                stream.children << document

                YAML.safe_load(stream.to_yaml, :aliases => true)
            end
        rescue Psych::Exception
            OpenNebula::Error.new(
                'Manifest must contain valid YAML without object tags',
                ODS::ResponseHelper::VALIDATION_EC
            )
        end

        def self.schema
            ModelDeploymentDocumentSchema.new
        end

        def self.lcm
            ModelDeploymentLCM.instance
        end

        #------------------------------------------------------
        # Document operations
        #------------------------------------------------------

        def allocate(attributes)
            template = {
                :state             => 'PENDING',
                :registration_time => Time.now.to_i
            }

            super(attributes.merge(template))
        end

        def info(raw: false)
            super(:skip_methods => [:state], :raw => raw)
        end

        #------------------------------------------------------
        # Deployment actions
        #------------------------------------------------------

        def deploy(actor:)
            self.class.lcm.request(id, actor) do |deployment|
                next OpenNebula::Error.new(
                    "Deployment #{id} cannot deploy in state #{deployment.state}",
                    OpenNebula::Error::EACTION
                ) unless deployment.state == :PENDING

                Log.info(COMP, 'Starting Model Deployment provisioning', id)
                ODS::Job.request(:deploying, :args => { :confirmed => false })
            end
        end

        def undeploy(actor:)
            self.class.lcm.request(id, actor) do |deployment|
                next OpenNebula::Error.new(
                    "Deployment #{id} cannot delete in state #{deployment.state}",
                    OpenNebula::Error::EACTION
                ) unless [:PENDING, :RUNNING, *RECOVER_STATES.keys].include?(deployment.state)

                error = control_plane_exec_error(deployment)
                next error if error

                Log.info(COMP, 'Starting Model Deployment deletion', id)
                ODS::Job.request(
                    :deleting,
                    :args => { :confirmed => false },
                    :replace => RECOVER_STATES.key?(deployment.state)
                )
            end
        end

        def recover(actor:, action: :retry)
            action = action.to_s.tr('-', '_').to_sym
            return OpenNebula::Error.new(
                "Invalid Model Deployment recovery action #{action}",
                OpenNebula::Error::EACTION
            ) unless RECOVER_ACTIONS.include?(action)

            return self.class.lcm.delete_from_db(id, :actor => actor) if action == :delete_db

            # A runtime health failure has no active provisioning job to recover.
            # Retrying starts a fresh deploy operation from the failure state.
            if action == :retry && state == :DEPLOYING_FAILURE && active_job.nil?
                return self.class.lcm.request(id, actor) do |deployment|
                    next OpenNebula::Error.new(
                        "Deployment #{id} is not waiting for runtime recovery",
                        OpenNebula::Error::EACTION
                    ) unless deployment.state == :DEPLOYING_FAILURE &&
                             deployment.active_job.nil?

                    ODS::Job.request(:deploying, :args => { :confirmed => false })
                end
            end

            self.class.lcm.request_recovery(id, actor) do |deployment|
                recover_state = RECOVER_STATES[deployment.state]
                recover_state = deployment.state \
                    if action != :retry && ModelDeploymentLCM.failure_states.key?(deployment.state)

                next OpenNebula::Error.new(
                    "Deployment #{id} is not in a recoverable state: #{deployment.state}",
                    OpenNebula::Error::EACTION
                ) unless recover_state

                next OpenNebula::Error.new(
                    "Deployment #{id} has no lifecycle operation to recover",
                    OpenNebula::Error::EACTION
                ) unless deployment.active_job

                if action == :retry && deployment.active_job.step == :deleting
                    error = control_plane_exec_error(deployment)
                    next error if error
                end

                args = deployment.active_job.args.merge(:confirmed => false) if action == :retry

                Log.info(COMP, "Starting Model Deployment recovery action #{action}", id)
                ODS::Job.recover(
                    action,
                    :state => recover_state,
                    :args  => args
                )
            end
        end

        #------------------------------------------------------
        # Serialization
        #------------------------------------------------------

        def plain_body
            body = super

            body[:orchestrator] = orchestrator.to_h
            body[:engine] = engine.to_h

            body
        end

        def to_h(opts = {})
            document = super(opts)
            body     = document['DOCUMENT']['TEMPLATE'][TEMPLATE_TAG]

            body[:orchestrator] = orchestrator.to_h
            body[:engine] = engine.to_h
            body.delete(:active_job)

            document
        end

        def to_json(opts = {})
            to_h(opts).to_json
        end

        private

        def control_plane_exec_error(deployment)
            cluster = Cluster.new_from_id(deployment.client, deployment.cluster_id)
            return cluster if OpenNebula.is_error?(cluster)

            busy = cluster.control_plane_exec_busy?
            return busy if OpenNebula.is_error?(busy)

            K8s.control_plane_busy_error if busy
        end

    end

end
