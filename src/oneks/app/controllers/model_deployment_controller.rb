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

    # Independent ModelDeployment API and runtime catalogues.
    module ModelDeploymentController

        extend ODS::DocumentController

        BASE_PATH = '/model-deployments'
        ODS_CLASS = OneKS::ModelDeployment
        ODS_POOL  = OneKS::ModelDeploymentDocumentPool

        # GET /model-deployments
        list

        # GET /model-deployments/:id
        show

        # GET /model-deployments/:id/logs
        logs :params_schema => LogsParamsSchema

        # POST /model-deployments
        create :schema => PostModelDeploymentSchema do |attributes|
            OneKS::ModelDeployment.create(@client, attributes, :actor => @username)
        end

        # PATCH /model-deployments/:id
        update :schema => PatchModelDeploymentSchema

        # POST /model-deployments/:id/chmod
        chmod

        # POST /model-deployments/:id/chown
        chown

        # POST /model-deployments/:id/chgrp
        chgrp

        # POST /model-deployments/:id/recover
        post(
            'recover',
            :schema   => RecoverModelDeploymentSchema,
            :status   => 202,
            :response => false
        ) do |deployment, attributes|
            deployment.recover(
                :action => attributes.fetch(:action, 'retry'),
                :actor  => @username
            )
        end

        # DELETE /model-deployments/:id
        delete :status => 202 do |deployment|
            rc = deployment.undeploy(:actor => @username)
            next rc if OpenNebula.is_error?(rc)
        end

        # Model Deployment Collections (Orchestrators and Engines)
        module DeploymentCollections

            extend ODS::GenericController

            BASE_PATH = ModelDeploymentController::BASE_PATH

            # POST /model-deployments/preview
            post 'preview', :schema => ModelDeploymentSchema do |attributes|
                OneKS::ModelDeployment.preview(@client, attributes)
            end

            # GET /model-deployments/engines
            get 'engines' do
                OneKS::ModelDeployment::Engine::TYPES
            end

            # GET /model-deployments/engines/:type/inputs
            get 'engines/:type/inputs', :params_schema => EngineInputsParamsSchema do |args|
                OneKS::ModelDeployment::Engine.for(:type => args[:type]).inputs
            end

            # GET /model-deployments/orchestrators
            get 'orchestrators' do
                OneKS::ModelDeployment::Orchestrator::TYPES
            end

            # GET /model-deployments/orchestrators/:type/inputs
            get 'orchestrators/:type/inputs',
                :params_schema => OrchestratorInputsParamsSchema do |args|
                OneKS::ModelDeployment::Orchestrator.for(:type => args[:type]).inputs
            end

        end

        def self.registered(app)
            DeploymentCollections.register_routes(app)
            register_routes(app)
        end

    end

end
