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

    # Models REST operations and internal catalogues.
    module Models

        # GET /models
        # Retrieve all accessible registered Models
        #
        # @param opts [Hash] Optional query parameters
        # @return [Array<Hash>] Models list
        def list_models(opts = {})
            get('/models', opts)
        end

        # GET /models/:id
        # Retrieve a registered Model by ID
        #
        # @param id [Integer, String] Model ID
        # @param opts [Hash] Optional query parameters
        # @return [Hash] Model details
        def get_model(id, opts = {})
            get("/models/#{id}", opts)
        end

        # POST /models
        # Register a Model without creating a deployment
        #
        # @param body [Hash] Model name, optional metadata and source configuration
        # @return [Hash] Registered Model
        def create_model(body)
            post('/models', body)
        end

        # PATCH /models/:id
        # Update Model metadata without changing its source
        #
        # @param id [Integer, String] Model ID
        # @param body [Hash] Metadata patch: name, description and/or publisher
        # @return [Hash] Updated Model
        def update_model(id, body)
            patch("/models/#{id}", body)
        end

        # DELETE /models/:id
        # Delete a registered Model
        #
        # @param id [Integer, String] Model ID
        # @return [Hash] Empty response on successful deletion
        def delete_model(id)
            delete("/models/#{id}")
        end

        # POST /models/:id/chmod
        # Change the permissions of a registered Model
        #
        # @param id [Integer, String] Model ID
        # @param octet [String] New octal permissions (e.g., '640')
        # @return [Hash] Empty response on success
        def chmod_model(id, octet)
            post("/models/#{id}/chmod", { :octet => octet })
        end

        # POST /models/:id/chown
        # Change the owner of a registered Model
        #
        # @param id [Integer, String] Model ID
        # @param owner [Integer] New owner ID
        # @return [Hash] Empty response on success
        def chown_model(id, owner)
            post("/models/#{id}/chown", { :owner_id => owner })
        end

        # POST /models/:id/chgrp
        # Change the group of a registered Model
        #
        # @param id [Integer, String] Model ID
        # @param group [Integer] New group ID
        # @return [Hash] Empty response on success
        def chgrp_model(id, group)
            post("/models/#{id}/chgrp", { :group_id => group })
        end

        # GET /models/sources
        # Retrieve the available Model source types
        #
        # @return [Array<String>] Source types
        def list_model_sources
            get('/models/sources')
        end

        # GET /models/sources/:source/inputs
        # Retrieve source inputs, including defaults, required fields and sensitive flags
        #
        # @param type [String] Model source type
        # @return [Array<Hash>] Source input definitions
        def get_model_source_inputs(type)
            get("/models/sources/#{URI.encode_www_form_component(type)}/inputs")
        end

    end

end
