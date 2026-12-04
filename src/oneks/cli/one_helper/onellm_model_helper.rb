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

require 'ods_helper'
require 'one_helper/oneks_helper'

# OneLLM Model helper
class OneLLMModelHelper < ODSHelper

    include OneKSHelper

    UPDATE_ATTRS = [:name, :description, :publisher]

    def self.conf_file
        'llm_model.yaml'
    end

    def self.client_class
        OneKS::Client
    end

    def list(client, options)
        response = client.list_models
        return [response.code.to_i, response.message] if CloudClient.is_error?(response)

        render_response(response, options) do |data|
            table = format_pool

            table.show(data, options)
            table.describe_columns if options[:describe]
        end
    end

    def show(client, model_id, options)
        response = client.get_model(model_id)
        return [response.code.to_i, response.message] if CloudClient.is_error?(response)

        body = response[:TEMPLATE][:MODEL_BODY]

        render_response(response, options) do
            str    = '%-20s: %-20s'
            str_h1 = '%-80s'

            CLIHelper.print_header(str_h1 % "ONELLM MODEL #{response[:ID]} INFORMATION")

            puts Kernel.format str, 'ID', response[:ID]
            puts Kernel.format str, 'NAME', response[:NAME]
            puts Kernel.format str, 'DESCRIPTION', body[:description] if body[:description]
            puts Kernel.format str, 'USER', response[:UNAME]
            puts Kernel.format str, 'GROUP', response[:GNAME]
            puts Kernel.format str, 'PUBLISHER', body[:publisher] if body[:publisher]

            if body[:registration_time]
                reg_time = OpenNebulaHelper.time_to_str(body[:registration_time])
                puts Kernel.format str, 'REGISTRATION TIME', reg_time
            end

            puts

            CLIHelper.print_header(str_h1 % 'PERMISSIONS', false)

            ['OWNER', 'GROUP', 'OTHER'].each do |e|
                mask = '---'
                permissions_hash = response[:PERMISSIONS]
                mask[0] = 'u' if permissions_hash["#{e}_U".to_sym] == '1'
                mask[1] = 'm' if permissions_hash["#{e}_M".to_sym] == '1'
                mask[2] = 'a' if permissions_hash["#{e}_A".to_sym] == '1'

                puts Kernel.format str, e, mask
            end

            puts

            CLIHelper.print_header(str_h1 % 'SOURCE', false)
            (body[:source] || {}).each do |key, value|
                next if value.nil?

                value = OpenNebulaHelper.unit_to_str(value.to_f / 1024, {}) if key == :size
                puts Kernel.format(str, metadata_label(key), display_value(value))
            end
        end
    end

    def create(client, body = nil)
        body ||= ask_model_body(client)

        rc = client.create_model(body)
        return [rc.code.to_i, rc.message] if CloudClient.is_error?(rc)

        puts "ID: #{rc[:ID]}"
        0
    end

    def self.update_from_editor(client, model_id)
        response = client.get_model(model_id)
        return [response.code.to_i, response.message] if CloudClient.is_error?(response)

        path = open_editor(
            "onellm_model_#{model_id}_tmp",
            response[:TEMPLATE][:MODEL_BODY].slice(*UPDATE_ATTRS),
            :format => :json
        )

        read_input(path, :format => :json)
    end

    def update(client, model_id, body)
        raise ArgumentError, "Update accepts only: #{UPDATE_ATTRS.join(', ')}" \
            unless body.is_a?(Hash) && body.any? && (body.keys - UPDATE_ATTRS).empty?

        rc = client.update_model(model_id, body)
        return [rc.code.to_i, rc.message] if CloudClient.is_error?(rc)

        0
    end

    def chown(client, ids, owner_id)
        ids.each do |id|
            rc = client.chown_model(id, owner_id)
            return [rc.code.to_i, rc.message] if CloudClient.is_error?(rc)
        end

        0
    end

    def chgrp(client, ids, group_id)
        ids.each do |id|
            rc = client.chgrp_model(id, group_id)
            return [rc.code.to_i, rc.message] if CloudClient.is_error?(rc)
        end

        0
    end

    def chmod(client, ids, octet)
        ids.each do |id|
            rc = client.chmod_model(id, octet)
            return [rc.code.to_i, rc.message] if CloudClient.is_error?(rc)
        end

        0
    end

    def delete(client, ids)
        ids.each do |id|
            rc = client.delete_model(id)
            return [rc.code.to_i, rc.message] if CloudClient.is_error?(rc)
        end

        0
    end

    private

    def format_pool
        config_file = self.class.table_conf

        CLIHelper::ShowTable.new(config_file, self) do
            column :ID, 'ID', :size => 6 do |data|
                data[:ID]
            end

            column :OWNER, 'Owner', :left, :size => 15 do |data|
                data[:UNAME]
            end

            column :GROUP, 'Group', :left, :size => 15 do |data|
                data[:GNAME]
            end

            column :NAME, 'Name', :left, :expand => true do |data|
                data[:NAME]
            end

            column :SOURCE, 'Source type', :left, :size => 24 do |data|
                data.dig(:TEMPLATE, :MODEL_BODY, :source, :type) || '--'
            end

            column :REPOSITORY, 'Source reference', :left, :size => 24 do |data|
                data.dig(:TEMPLATE, :MODEL_BODY, :source, :reference) || '--'
            end

            column :SIZE, 'Model size', :size => 10 do |data|
                size = data.dig(:TEMPLATE, :MODEL_BODY, :source, :size)
                size ? OpenNebulaHelper.unit_to_str(size.to_f / 1024, {}) : '--'
            end

            column :REVISION, 'Source revision', :left, :size => 24 do |data|
                data.dig(:TEMPLATE, :MODEL_BODY, :source, :revision) || '--'
            end

            column :REGTIME, 'Registration time of the OneLLM Model', :size => 15 do |data|
                OpenNebulaHelper.time_to_str(data.dig(:TEMPLATE, :MODEL_BODY, :registration_time))
            end

            default :ID, :OWNER, :GROUP, :NAME, :REPOSITORY, :SOURCE, :SIZE, :REGTIME
        end
    end

    def ask_model_body(client)
        str_h1 = '%-80s'

        body        = { :name => ask_required_value('Model name') }
        publisher   = ask_string_input('> Publisher (optional): ', nil, nil)
        description = ask_string_input('> Description (optional): ', nil, nil)

        body[:description] = description if description
        body[:publisher]   = publisher if publisher

        source = select_catalogue(
            client, :list_model_sources, :get_model_source_inputs, 'Source'
        )

        puts
        CLIHelper.print_header(str_h1 % "#{source.fetch(:type).upcase} CONFIGURATION")

        body[:source] = configure_catalogue(source, :credentials => true)

        body
    end

end
