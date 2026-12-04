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

        class Source

            # Hugging Face model artifact source
            class HuggingFace < Source

                attr_reader :reference, :revision

                TYPE         = 'huggingface'
                API_ENDPOINT = 'https://huggingface.co'
                OPEN_TIMEOUT = 5
                READ_TIMEOUT = 30

                USER_INPUTS = [
                    {
                        :name        => 'reference',
                        :label       => 'Model Repository',
                        :description => 'Hugging Face model repository identifier ' \
                                        'in `owner/model` format (e.g., `Qwen/Qwen3-8B`). ' \
                                        'It can be copied from the model\'s Hugging Face page.',
                        :type        => 'string',
                        :mandatory   => true
                    },
                    {
                        :name        => 'revision',
                        :label       => 'Repository Revision',
                        :description => 'Repository branch, tag, or commit hash to use.',
                        :type        => 'string',
                        :default     => 'main',
                        :mandatory   => true
                    },
                    {
                        :name        => 'token',
                        :label       => 'Access Token',
                        :description => 'Hugging Face access token required for private ' \
                                        'or gated models.',
                        :type        => 'string',
                        :sensitive   => true
                    }
                ]

                SCHEMA = Dry::Schema.JSON do
                    config.validate_keys = true

                    required(:type).filled(:string, :included_in? => [TYPE])
                    required(:reference).filled(:string)
                    required(:revision).filled(:string)
                    optional(:size).filled(:integer, :gt? => 0)
                    optional(:credentials).hash do
                        required(:token).filled(:string)
                    end
                end

                def initialize(attributes)
                    raise ArgumentError, 'Model source must be a hash' unless attributes.is_a?(Hash)

                    super(attributes[:type], attributes[:credentials])

                    @reference = attributes[:reference]
                    @revision  = attributes[:revision]
                    @size      = attributes[:size]
                end

                def resolve!
                    metadata = model_info

                    @revision = metadata.fetch('sha')
                    @size     = metadata.fetch('siblings').sum {|file| file.fetch('size') }

                    self
                rescue JSON::ParserError, KeyError => e
                    raise(
                        ArgumentError,
                        "Invalid Hugging Face metadata for #{@reference}@#{@revision}: #{e.message}"
                    )
                end

                def artifact_uri
                    "hf://#{@reference}:#{@revision}"
                end

                def artifact_credentials
                    token = credentials[:token]
                    return {} if token.to_s.empty?

                    { 'HF_TOKEN' => token }
                end

                def identity
                    {
                        :type      => @type,
                        :reference => @reference,
                        :revision  => @revision
                    }
                end

                private

                def model_info
                    repo = @reference.split('/').map do |part|
                        URI.encode_www_form_component(part)
                    end.join('/')

                    req = URI.encode_www_form_component(@revision)
                    uri = URI("#{API_ENDPOINT}/api/models/#{repo}/revision/#{req}?blobs=true")

                    http = Net::HTTP.new(uri.host, uri.port)
                    http.use_ssl      = true
                    http.open_timeout = OPEN_TIMEOUT
                    http.read_timeout = READ_TIMEOUT
                    request = Net::HTTP::Get.new(uri)
                    token   = credentials[:token]
                    request['Authorization'] = "Bearer #{token}" if token

                    response = http.request(request)

                    raise(
                        ArgumentError,
                        "Unable to resolve Hugging Face model #{@reference}@#{@revision}: " \
                        "HTTP #{response.code}"
                    ) unless response.code.start_with?('2')

                    JSON.parse(response.body)
                end

            end

        end

    end

end
