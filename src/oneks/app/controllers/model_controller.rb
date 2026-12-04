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

    # Global registered Models API
    module ModelController

        extend ODS::DocumentController

        BASE_PATH = '/models'
        ODS_CLASS = OneKS::Model
        ODS_POOL  = OneKS::ModelDocumentPool

        # GET /models
        list

        # GET /models/:id
        show

        # POST /models
        create :schema => PostModelSchema do |attributes|
            OneKS::Model.create(@client, attributes)
        end

        # PATCH /models/:id
        update :schema => PatchModelSchema

        # POST /models/:id/chmod
        chmod

        # POST /models/:id/chown
        chown

        # POST /models/:id/chgrp
        chgrp

        # DELETE /models/:id
        delete

        # Model source catalogue endpoints
        module Sources

            extend ODS::GenericController

            BASE_PATH = '/models'

            # GET /models/sources
            get 'sources' do
                OneKS::Model::Source::TYPES
            end

            # GET /models/sources/:source/inputs
            get 'sources/:source/inputs', :params_schema => SourceInputsParamsSchema do |args|
                OneKS::Model::Source.for(:type => args[:source]).inputs
            end

        end

        def self.registered(app)
            Sources.register_routes(app)
            register_routes(app)
        end

    end

end
