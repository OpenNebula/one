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

# OneLLM Model Deployment helper
class OneLLMDeploymentHelper < ODSHelper

    include OneKSHelper

    UPDATE_ATTRS = [:name, :description]

    def self.conf_file
        'llm_deployment.yaml'
    end

    def self.client_class
        OneKS::Client
    end

    def list(client, options)
        response = client.list_model_deployments
        return [response.code.to_i, response.message] if CloudClient.is_error?(response)

        render_response(response, options) do |data|
            table = format_pool

            table.show(data, options)
            table.describe_columns if options[:describe]
        end
    end

    def show(client, deployment_id, options)
        response = client.get_model_deployment(deployment_id)
        return [response.code.to_i, response.message] if CloudClient.is_error?(response)

        body = response[:TEMPLATE][:MODEL_DEPLOYMENT_BODY]

        render_response(response, options) do
            str    = '%-20s: %-20s'
            str_h1 = '%-80s'

            CLIHelper.print_header(str_h1 % "ONELLM DEPLOYMENT #{response[:ID]} INFORMATION")

            puts Kernel.format str, 'ID', response[:ID]
            puts Kernel.format str, 'NAME', response[:NAME]
            puts Kernel.format str, 'DESCRIPTION', body[:description] if body[:description]
            puts Kernel.format str, 'USER', response[:UNAME]
            puts Kernel.format str, 'GROUP', response[:GNAME]
            puts Kernel.format str, 'STATE', body[:state]
            puts Kernel.format str, 'MODEL ID', body[:model_id]
            puts Kernel.format str, 'K8S CLUSTER ID', body[:cluster_id]
            puts Kernel.format str, 'URL', body[:url] if body[:url]
            if body[:registration_time]
                reg_time = OpenNebulaHelper.time_to_str(body[:registration_time])
                puts Kernel.format str, 'REGISTRATION TIME', reg_time
            end

            puts

            print_document_error(body[:error])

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

            format_configuration(body)
        end
    end

    def create(client, body = nil, options = {})
        raise ArgumentError,
              '--dry cannot be combined with --wait' if options[:dry] && options[:wait]
        raise ArgumentError, '--output requires --dry' if options[:output] && !options[:dry]
        raise ArgumentError, '--manifest requires a configuration file' \
            if options[:manifest] && !options[:file]

        interactive = body.nil?
        body ||= ask_deployment_body(client)
        body = body.merge(:manifest => File.read(options[:manifest])) if options[:manifest]
        validate_manifest(body[:manifest]) if body.key?(:manifest)

        if options[:dry]
            document = creation_document(client, body)
            return document if is_error?(document)

            yaml = YAML.dump(JSON.parse(JSON.generate(document)))
            if options[:output]
                File.write(options[:output], yaml)
            else
                puts yaml
            end
            return 0
        end

        edit = false
        if interactive
            puts
            CLIHelper.print_header(Kernel.format('%-80s', 'ADVANCED CONFIGURATION'))
            puts 'OneLLM generates the Kubernetes manifest from the settings above.'
            edit = ask_confirmation(
                'Edit the generated YAML for advanced or custom configuration?', false
            )
        end

        if edit
            document = creation_document(client, body)
            return document if is_error?(document)

            manifest = OpenNebulaHelper.editor_input(document.fetch(:manifest))
            validate_manifest(manifest)
            body = body.merge(:manifest => manifest)
        end

        rc = client.create_model_deployment(body)
        return [rc.code.to_i, rc.message] if CloudClient.is_error?(rc)

        deployment_id = rc[:ID]
        puts "ID: #{deployment_id}"

        if options[:wait]
            puts '---'
            return logs(client, deployment_id, :all => true, :follow => true)
        end
        0
    end

    def self.update_from_editor(client, deployment_id)
        response = client.get_model_deployment(deployment_id)
        return [response.code.to_i, response.message] if CloudClient.is_error?(response)

        path = open_editor(
            "onellm_deployment_#{deployment_id}_tmp",
            response[:TEMPLATE][:MODEL_DEPLOYMENT_BODY].slice(*UPDATE_ATTRS),
            :format => :json
        )

        read_input(path, :format => :json)
    end

    def update(client, deployment_id, body)
        raise ArgumentError, "Update accepts only: #{UPDATE_ATTRS.join(', ')}" \
            unless body.is_a?(Hash) && body.any? && (body.keys - UPDATE_ATTRS).empty?

        rc = client.update_model_deployment(deployment_id, body)
        return [rc.code.to_i, rc.message] if CloudClient.is_error?(rc)

        0
    end

    def chown(client, ids, owner_id)
        ids.each do |id|
            rc = client.chown_model_deployment(id, owner_id)
            return [rc.code.to_i, rc.message] if CloudClient.is_error?(rc)
        end

        0
    end

    def chgrp(client, ids, group_id)
        ids.each do |id|
            rc = client.chgrp_model_deployment(id, group_id)
            return [rc.code.to_i, rc.message] if CloudClient.is_error?(rc)
        end

        0
    end

    def chmod(client, ids, octet)
        ids.each do |id|
            rc = client.chmod_model_deployment(id, octet)
            return [rc.code.to_i, rc.message] if CloudClient.is_error?(rc)
        end

        0
    end

    def recover(client, ids, action = :retry)
        ids.each do |id|
            rc = client.recover_model_deployment(id, action)
            return [rc.code.to_i, rc.message] if CloudClient.is_error?(rc)
        end

        0
    end

    def delete(client, ids)
        ids.each do |id|
            rc = client.delete_model_deployment(id)
            return [rc.code.to_i, rc.message] if CloudClient.is_error?(rc)
        end

        0
    end

    def logs(client, deployment_id, options = {})
        all_logs = options[:all] || false
        follow   = options[:follow] || false

        response = client.get_model_deployment_logs(deployment_id, all_logs, :follow => follow)
        return [response.code.to_i, response.message] if CloudClient.is_error?(response)

        Array(response&.dig(:lines)).each do |entry|
            level = entry[:level] || entry['level'] || 'info'
            text  = entry[:text] || entry['text'] || ''

            case level
            when 'error'
                text = "#{CLIHelper::ANSI_RED}#{text}#{CLIHelper::ANSI_RESET}" if $stdout.tty?
            when 'warn'
                text = "#{CLIHelper::ANSI_YELLOW}#{text}#{CLIHelper::ANSI_RESET}" if $stdout.tty?
            end

            puts text
        end

        0
    end

    def manifest(client, deployment_id)
        response = client.get_model_deployment(deployment_id)
        return [response.code.to_i, response.message] if CloudClient.is_error?(response)

        manifest = response[:TEMPLATE][:MODEL_DEPLOYMENT_BODY][:manifest]
        raise ArgumentError, 'Deployment has no persisted manifest' unless manifest.is_a?(String)

        print manifest
        0
    end

    private

    def deployment_clusters(client)
        clusters = client.list_clusters(:onellm => true)
        raise ArgumentError, clusters.message if CloudClient.is_error?(clusters)
        return clusters unless clusters.empty?

        raise ArgumentError, <<~MESSAGE.chomp
            No accessible K8s Clusters ready for OneLLM deployment were found.
            A compatible K8s Cluster is required. Create one or prepare an existing one with:
              - RUNNING state.
              - Monitoring enabled.
              - At least one RUNNING worker NodeGroup of family onellm with RUNNING VMs.
              - OneLLM Ready application fully installed.
        MESSAGE
    end

    def select_resource(resources, label)
        raise ArgumentError, resources.message if CloudClient.is_error?(resources)
        raise ArgumentError, "No accessible #{label}s available" if resources.empty?

        puts "> Select a #{label}:"
        resources.each_with_index do |resource, index|
            puts "    #{index}: #{resource[:NAME]} (ID: #{resource[:ID]})"
        end
        Integer(select_by_index(resources).fetch(:ID))
    end

    def format_configuration(data)
        str = '%-20s: %s'

        [:engine, :orchestrator].each do |key|
            CLIHelper.print_header(metadata_label(key), false)
            (data[key] || {}).each do |attribute, value|
                next if value.nil?

                puts Kernel.format(str, metadata_label(attribute), display_value(value))
            end
            puts
        end

        main = data.dig(:roles, :main)
        return unless main

        CLIHelper.print_header('RESOURCES', false)
        { :replicas => main[:replicas] }.merge(main[:resources] || {}).each do |key, value|
            next if value.nil?

            puts Kernel.format(str, metadata_label(key), display_value(value))
        end
    end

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

            column :MODEL_ID, 'Model ID', :size => 16 do |data|
                data.dig(:TEMPLATE, :MODEL_DEPLOYMENT_BODY, :model_id) || '--'
            end

            column :'K8SCLUSTER ID', 'K8s Cluster ID', :size => 16 do |data|
                data.dig(:TEMPLATE, :MODEL_DEPLOYMENT_BODY, :cluster_id) || '--'
            end

            column :STATE, 'State', :left, :size => 16 do |data|
                data.dig(:TEMPLATE, :MODEL_DEPLOYMENT_BODY, :state) || '--'
            end

            column :URL, 'Inference URL', :left, :size => 32 do |data|
                data.dig(:TEMPLATE, :MODEL_DEPLOYMENT_BODY, :url) || '--'
            end

            column :ENGINE, 'Engine type', :left, :size => 16 do |data|
                data.dig(:TEMPLATE, :MODEL_DEPLOYMENT_BODY, :engine, :type) || '--'
            end

            column :ORCHESTRATOR, 'Orchestrator type', :left, :size => 16 do |data|
                data.dig(:TEMPLATE, :MODEL_DEPLOYMENT_BODY, :orchestrator, :type) || '--'
            end

            column :REGTIME,
                   'Registration time of the OneLLM Model Deployment',
                   :size => 15 do |data|
                OpenNebulaHelper.time_to_str(
                    data.dig(:TEMPLATE, :MODEL_DEPLOYMENT_BODY, :registration_time)
                )
            end

            default :ID, :OWNER, :GROUP, :NAME, :STATE, :MODEL_ID, :'K8SCLUSTER ID', :REGTIME
        end
    end

    def ask_deployment_body(client)
        str_h1 = '%-80s'
        clusters = deployment_clusters(client)

        body        = { :name => ask_required_value('Deployment name') }
        description = ask_string_input('> Description (optional): ', nil, nil)
        body[:description] = description if description

        body[:model_id] = select_resource(client.list_models, 'Model')
        engine = select_catalogue(
            client, :list_model_deployment_engines, :get_model_deployment_engine_inputs, 'Engine'
        )
        orchestrator = select_catalogue(
            client, :list_model_deployment_orchestrators,
            :get_model_deployment_orchestrator_inputs, 'Orchestrator'
        )

        puts
        CLIHelper.print_header(str_h1 % 'DEPLOYMENT LOCATION')

        body[:cluster_id] = select_resource(clusters, 'K8s Cluster')

        puts
        CLIHelper.print_header(str_h1 % 'DEPLOYMENT CAPACITY')

        inputs = [
            { :name => 'cpu', :description => 'CPU', :type => 'number', :mandatory => true,
              :match => { :values => { :min => Float::MIN } } },
            { :name => 'memory', :description => 'Memory (Kubernetes quantity, e.g. 16Gi)',
              :type => 'string', :mandatory => true },
            { :name => 'gpu', :description => 'GPUs (non-negative integer)',
              :type => 'number', :mandatory => true,
              :match => { :type => 'integer', :values => { :min => 0 } } }
        ]
        resources = get_user_values(inputs)
        body[:roles] = { :main => { :replicas => 1, :resources => resources } }

        { :engine => engine, :orchestrator => orchestrator }.each do |key, definition|
            unless definition[:inputs].empty?
                puts
                CLIHelper.print_header(str_h1 % key.to_s.upcase)
            end
            body[key] = configure_catalogue(definition)
        end

        body
    end

    # A dry document preserves supplied YAML verbatim. Preview only receives structured config.
    def creation_document(client, body)
        if body.key?(:manifest)
            validate_manifest(body[:manifest])
            # Validate the structured configuration through the same side-effect-free endpoint.
            validation = client.preview_model_deployment(body.reject {|key, _| key == :manifest })
            return [validation.code.to_i, validation.message] if CloudClient.is_error?(validation)

            return body
        end

        preview = client.preview_model_deployment(body)
        return [preview.code.to_i, preview.message] if CloudClient.is_error?(preview)

        manifest = preview[:manifest]
        validate_manifest(manifest)
        body.merge(:manifest => manifest)
    end

    def validate_manifest(manifest)
        raise ArgumentError, 'Manifest must be a non-empty YAML string' \
            unless manifest.is_a?(String) && !manifest.strip.empty?

        YAML.parse_stream(manifest).children.each do |document|
            stream = Psych::Nodes::Stream.new
            stream.children << document
            YAML.safe_load(stream.to_yaml, :aliases => true)
        end
    rescue Psych::Exception
        raise ArgumentError, 'Manifest must contain valid YAML without object tags'
    end

end
