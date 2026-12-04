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

    # ModelDeployments REST operations and internal catalogues.
    module ModelDeployments

        # GET /model-deployments
        # Retrieve all accessible Model Deployments
        #
        # @param opts [Hash] Optional query parameters
        # @return [Array<Hash>] Model Deployments list
        def list_model_deployments(opts = {})
            get('/model-deployments', opts)
        end

        # GET /model-deployments/:id
        # Retrieve a Model Deployment by ID
        #
        # @param id [Integer, String] Model Deployment ID
        # @param opts [Hash] Optional query parameters
        # @return [Hash] Model Deployment details, including its persisted manifest
        def get_model_deployment(id, opts = {})
            get("/model-deployments/#{id}", opts)
        end

        # POST /model-deployments
        # Deploy a registered Model in an existing Cluster
        #
        # @param body [Hash] Deployment configuration with an optional manifest YAML string
        # @return [Hash] Created Model Deployment
        def create_model_deployment(body)
            post('/model-deployments', body)
        end

        # PATCH /model-deployments/:id
        # Update metadata without changing the serving configuration or manifest
        #
        # @param id [Integer, String] Model Deployment ID
        # @param body [Hash] Metadata patch: name and/or description
        # @return [Hash] Updated Model Deployment
        def update_model_deployment(id, body)
            patch("/model-deployments/#{id}", body)
        end

        # DELETE /model-deployments/:id
        # Request asynchronous deletion of a Model Deployment
        #
        # @param id [Integer, String] Model Deployment ID
        # @return [Hash] Empty response on accepted deletion
        def delete_model_deployment(id)
            delete("/model-deployments/#{id}")
        end

        # POST /model-deployments/:id/chmod
        # Change the permissions of a Model Deployment
        #
        # @param id [Integer, String] Model Deployment ID
        # @param octet [String] New octal permissions (e.g., '640')
        # @return [Hash] Empty response on success
        def chmod_model_deployment(id, octet)
            post("/model-deployments/#{id}/chmod", { :octet => octet })
        end

        # POST /model-deployments/:id/chown
        # Change the owner of a Model Deployment
        #
        # @param id [Integer, String] Model Deployment ID
        # @param owner [Integer] New owner ID
        # @return [Hash] Empty response on success
        def chown_model_deployment(id, owner)
            post("/model-deployments/#{id}/chown", { :owner_id => owner })
        end

        # POST /model-deployments/:id/chgrp
        # Change the group of a Model Deployment
        #
        # @param id [Integer, String] Model Deployment ID
        # @param group [Integer] New group ID
        # @return [Hash] Empty response on success
        def chgrp_model_deployment(id, group)
            post("/model-deployments/#{id}/chgrp", { :group_id => group })
        end

        # POST /model-deployments/preview
        # Generate a manifest without allocating a deployment or starting its workflow
        #
        # @param body [Hash] Structured deployment configuration, without manifest
        # @return [Hash] Generated YAML under :manifest, using the $ONEKS_DEPLOYMENT_ID marker
        def preview_model_deployment(body)
            post('/model-deployments/preview', body)
        end

        # POST /model-deployments/:id/recover
        # Retry or manually resolve the lifecycle operation of a Model Deployment
        #
        # @param id [Integer, String] Model Deployment ID
        # @param action [Symbol, String] retry (default), success, failure, or delete-db
        # @return [Hash] Empty response on accepted recovery
        def recover_model_deployment(id, action = :retry)
            post("/model-deployments/#{id}/recover", { :action => action.to_s.tr('_', '-') })
        end

        # GET /model-deployments/engines
        # Retrieve the available Model Deployment engine types
        #
        # @return [Array<String>] Engine types
        def list_model_deployment_engines
            get('/model-deployments/engines')
        end

        # GET /model-deployments/engines/:type/inputs
        # Retrieve engine inputs, including defaults, required fields and sensitive flags
        #
        # @param type [String] Engine type
        # @return [Array<Hash>] Engine input definitions
        def get_model_deployment_engine_inputs(type)
            get("/model-deployments/engines/#{URI.encode_www_form_component(type)}/inputs")
        end

        # GET /model-deployments/orchestrators
        # Retrieve the available Model Deployment orchestrator types
        #
        # @return [Array<String>] Orchestrator types
        def list_model_deployment_orchestrators
            get('/model-deployments/orchestrators')
        end

        # GET /model-deployments/orchestrators/:type/inputs
        # Retrieve orchestrator inputs, including defaults, required fields and sensitive flags
        #
        # @param type [String] Orchestrator type
        # @return [Array<Hash>] Orchestrator input definitions
        def get_model_deployment_orchestrator_inputs(type)
            get("/model-deployments/orchestrators/#{URI.encode_www_form_component(type)}/inputs")
        end

        # GET /model-deployments/:id/logs
        # Retrieve a snapshot of deployment logs or follow them continuously
        # Uses the same incremental log polling as Cluster creation
        #
        # @param id [Integer, String] Model Deployment ID
        # @param all [Boolean] Return full log history or start following from the first entry
        # @param opts [Hash] Pagination parameters (:page, :per_page) and the :follow option
        # @return [Hash, nil] Log snapshot response, or nil after following stops
        def get_model_deployment_logs(id, all = false, opts = {})
            params = opts.reject {|key, _| [:follow, :all].include?(key) }
            params[:all] = true if all

            if opts[:follow]
                follow_logs("/model-deployments/#{id}/logs", params)
            else
                get("/model-deployments/#{id}/logs", params)
            end
        end

    end

end
