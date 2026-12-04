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

require 'digest'

module OneKS

    class ModelDeployment < ODS::Document

        class Orchestrator

            # KServe serving resources on the shared OneLLM platform.
            class KServe < Orchestrator

                TYPE          = 'kserve'
                CHART_ID      = '159f4bdb-b793-45f0-8fa1-6ef99fa40742'
                SPEC_DIR      = File.join(ONEKS_SPEC_DIR, 'orchestrators', TYPE)
                SPEC_FILE     = File.join(SPEC_DIR, 'spec.erb')
                SECRETS_FILE  = File.join(SPEC_DIR, 'secrets.erb')
                UNDEPLOY_FILE = File.join(SPEC_DIR, 'undeploy.erb')
                USER_INPUTS   = []

                MONITOR_DEPLOYMENT_LABEL = 'oneks.opennebula.io/model-deployment-id'
                MONITOR_FINALIZER        = 'oneks.opennebula.io/model-deployment-monitor'
                CACHE_KIND               = 'LocalModelNamespaceCache'
                CACHE_NAMESPACE          = 'onellm-system'
                CACHE_JOB_NAMESPACE      = 'kserve-localmodel-jobs'
                CACHE_NAME_PREFIX        = 'onellm-cache-'

                SCHEMA = Dry::Schema.JSON do
                    config.validate_keys = true

                    required(:type).filled(:string, :included_in? => [TYPE])
                end

                # Per-model resources consumed by the shared onellm-ready platform.
                # The engine supplies the server runtime; platform presets supply pod defaults.
                def render(definition, model, deployment_id:)
                    role      = definition.fetch(:roles).fetch(:main)
                    resources = role.fetch(:resources)
                    name      = "onellm-#{deployment_id}"
                    model_uri = model.source.artifact_uri

                    values = {
                        :name            => name,
                        :cache_name      => cache_name(model_uri),
                        :deployment_id   => deployment_id.to_s,
                        :model_uri       => model_uri,
                        :model_size      => (model.source.size || '10Gi').to_s,
                        :replicas        => role.fetch(:replicas),
                        :cpu             => resources.fetch(:cpu).to_s,
                        :memory          => resources.fetch(:memory),
                        :gpu             => resources.fetch(:gpu),
                        :runtime         => Engine.for(definition.fetch(:engine)).runtime(
                            :model_path  => '/mnt/models',
                            :model_names => [name, "publishers/onellm-system/models/#{name}"],
                            :port        => 8000,
                            :gpu         => resources.fetch(:gpu),
                            :tls         => {
                                :enabled   => '{{ .GlobalConfig.EnableTLS }}',
                                :cert_file => '/var/run/kserve/tls/tls.crt',
                                :key_file  => '/var/run/kserve/tls/tls.key'
                            }
                        )
                    }

                    ERB.new(File.read(SPEC_FILE), :trim_mode => '-').result_with_hash(values)
                end

                # Validate the target cluster and apply the model's KServe
                # resources through its leader
                def deploy(deployment)
                    model = Model.new_from_id(deployment.client, deployment.model_id)
                    return model if OpenNebula.is_error?(model)

                    cluster = Cluster.new_from_id(deployment.client, deployment.cluster_id)
                    return cluster if OpenNebula.is_error?(cluster)

                    rc = validate_cluster!(cluster)
                    return rc if OpenNebula.is_error?(rc)

                    leader = cluster.leader
                    return leader if OpenNebula.is_error?(leader)

                    documents = monitor_managed_manifest(deployment.manifest, deployment.id)
                    return documents if OpenNebula.is_error?(documents)

                    cache = shared_cache(documents, model.source.artifact_uri)
                    return cache if OpenNebula.is_error?(cache)

                    if cache
                        credentials = model.source.artifact_credentials
                        rc = prepare_cache(deployment, leader, cache, credentials)
                        return rc if OpenNebula.is_error?(rc)

                        documents.delete(cache)
                    end

                    K8s.apply(deployment.client, leader, YAML.dump_stream(*documents))
                end

                # Launch ordered resource deletion asynchronously. The external
                # monitor confirms when the primary serving resource is gone.
                def undeploy(deployment)
                    cluster = Cluster.new_from_id(deployment.client, deployment.cluster_id)
                    return cluster if OpenNebula.is_error?(cluster)

                    leader = cluster.leader(:include_pending_exec => true)
                    return leader if OpenNebula.is_error?(leader)

                    busy = cluster.control_plane_exec_busy?(leader)
                    return busy if OpenNebula.is_error?(busy)
                    return K8s.control_plane_busy_error if busy

                    script = ERB.new(File.read(UNDEPLOY_FILE), :trim_mode => '-').result_with_hash(
                        :name => Shellwords.escape("onellm-#{deployment.id}")
                    )
                    command = Shellwords.join(
                        ['/bin/sh', '-s', '--', K8s::KUBECTL_PATH, K8s::KUBECONFIG_PATH]
                    )

                    rc = K8s.exec(
                        deployment.client, leader, command,
                        :stdin => Base64.strict_encode64(script),
                        :wait => false, :retry_busy => false
                    )
                    return rc if OpenNebula.is_error?(rc)

                    true
                end

                private

                # Install the monitor's finalizer when Kubernetes creates the resource.
                def monitor_managed_manifest(manifest, deployment_id)
                    documents = ModelDeployment.validate_manifest(manifest)
                    return documents if OpenNebula.is_error?(documents)

                    services = documents.select do |resource|
                        resource.is_a?(Hash) && resource['kind'] == 'LLMInferenceService'
                    end
                    return OpenNebula::Error.new(
                        'Manifest requires exactly one LLMInferenceService resource',
                        ODS::ResponseHelper::VALIDATION_EC
                    ) unless services.one?

                    metadata = (services.first['metadata'] ||= {})
                    labels = (metadata['labels'] ||= {}) if metadata.is_a?(Hash)
                    return OpenNebula::Error.new(
                        'LLMInferenceService metadata and labels must be objects',
                        ODS::ResponseHelper::VALIDATION_EC
                    ) unless labels.is_a?(Hash)

                    labels[MONITOR_DEPLOYMENT_LABEL] = deployment_id.to_s
                    metadata['finalizers'] = Array(metadata['finalizers']) | [MONITOR_FINALIZER]

                    documents
                end

                def cache_name(model_uri)
                    "#{CACHE_NAME_PREFIX}#{Digest::SHA256.hexdigest(model_uri)[0, 40]}"
                end

                # The deployment apply must never update resources owned by a shared cache.
                def shared_cache(documents, model_uri)
                    resources = documents.grep(Hash)
                    if resources.any? {|resource| overrides_shared_resource?(resource) }
                        return OpenNebula::Error.new(
                            'Shared model cache resources must be managed separately',
                            ODS::ResponseHelper::VALIDATION_EC
                        )
                    end

                    caches = resources.select {|resource| resource['kind'] == CACHE_KIND }
                    return if caches.empty?

                    cache    = caches.first
                    metadata = cache['metadata']
                    spec     = cache['spec']
                    name     = cache_name(model_uri)
                    if caches.one? && cache['apiVersion'] == 'serving.kserve.io/v1alpha1' &&
                       metadata.is_a?(Hash) && spec.is_a?(Hash) &&
                       metadata['name'] == name && metadata['namespace'] == CACHE_NAMESPACE &&
                       spec['sourceModelUri'] == model_uri && spec['serviceAccountName'] == name
                        return cache
                    end

                    OpenNebula::Error.new(
                        'The shared model cache must match the deployment model ' \
                        'and service account',
                        ODS::ResponseHelper::VALIDATION_EC
                    )
                end

                def overrides_shared_resource?(resource)
                    metadata = resource['metadata']
                    if ['Secret', 'ServiceAccount'].include?(resource['kind']) &&
                       metadata.is_a?(Hash)
                        return metadata['name'].to_s.start_with?(CACHE_NAME_PREFIX)
                    end

                    Array(resource['items']).grep(Hash).any? do |item|
                        item['kind'] == CACHE_KIND || overrides_shared_resource?(item)
                    end
                end

                def prepare_cache(deployment, leader, cache, credentials)
                    credentials = credentials.transform_values do |value|
                        Base64.strict_encode64(value)
                    end
                    name = cache['metadata']['name']
                    manifest = ERB.new(File.read(SECRETS_FILE), :trim_mode => '-').result_with_hash(
                        :cache_name    => name,
                        :job_namespace => CACHE_JOB_NAMESPACE,
                        :credentials   => credentials
                    )
                    secret, account = YAML.load_stream(manifest)

                    [secret, account, cache].each do |resource|
                        kind = resource['kind']
                        rc = cache_exec(
                            deployment, leader, kind, ['create', '-f', '-'], resource.to_json
                        )
                        next unless OpenNebula.is_error?(rc)

                        unless rc.message.start_with?('Error from server (AlreadyExists):')
                            return rc unless kind == 'Secret'

                            return OpenNebula::Error.new(
                                'Could not create the shared model cache credentials',
                                OpenNebula::Error::EACTION
                            )
                        end
                        next unless kind == 'Secret' && !credentials.empty?

                        rc = check_cache_credentials(deployment, leader, name, credentials)
                        return rc if OpenNebula.is_error?(rc)
                    end

                    true
                end

                def check_cache_credentials(deployment, leader, name, credentials)
                    matches = credentials.map do |key, value|
                        "(eq (index . #{key.to_json}) #{value.to_json})"
                    end
                    template = format(
                        '{{with .data}}{{if and %s}}match{{end}}{{end}}', matches.join(' ')
                    )
                    args = ['-n', CACHE_JOB_NAMESPACE, 'get', "secret/#{name}",
                            '-o', 'go-template-file=/dev/stdin']
                    rc = cache_exec(deployment, leader, 'credentials', args, template)
                    if OpenNebula.is_error?(rc)
                        return OpenNebula::Error.new(
                            'Could not read the shared model cache credentials',
                            OpenNebula::Error::EACTION
                        )
                    end
                    return true if rc[:stdout] == 'match'

                    OpenNebula::Error.new(
                        'The shared model cache uses different credentials. ' \
                        'Contact the operator to update them.', OpenNebula::Error::EACTION
                    )
                end

                def cache_exec(deployment, leader, operation, args, input)
                    # ODS matches guest results by command, including when operations share a cache.
                    command = Shellwords.join(
                        ['/bin/sh', '-s', '--', "onellm-#{deployment.id}-#{operation}",
                         K8s::KUBECTL_PATH, '--kubeconfig', K8s::KUBECONFIG_PATH, *args]
                    )

                    # Pass the script via stdin to preserve argument boundaries through KVM exec.
                    script = <<~SH
                        shift
                        printf '%s' #{Shellwords.escape(input)} | exec "$@"
                    SH
                    K8s.exec(
                        deployment.client, leader, command,
                        :stdin => Base64.strict_encode64(script), :timeout => K8s::K8S_TIMEOUT
                    )
                end

            end

        end

    end

end
