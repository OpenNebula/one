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

        class Engine

            # vLLM server configuration, independent from the deployment platform.
            class VLLM < Engine

                TYPE        = 'vllm'
                IMAGE_GPU   = 'docker.io/vllm/vllm-openai:v0.30.0'
                IMAGE_CPU   = 'docker.io/vllm/vllm-openai-cpu:v0.30.0'
                USER_INPUTS = [
                    {
                        :name        => 'gpu_memory_utilization',
                        :label       => 'GPU Memory Utilization',
                        :description => 'Fraction of GPU memory to be used for the model ' \
                                        'executor, between 0 and 1.',
                        :type        => 'number',
                        :selector    => {
                            :type  => 'float',
                            :props => { :inputProps => { :step => 0.01 } }
                        },
                        :match       => { :type => 'number', :values => { :min => 0, :max => 1 } }
                    }
                ]

                SCHEMA = Dry::Schema.JSON do
                    config.validate_keys = true

                    required(:type).filled(:string, :included_in? => [TYPE])
                    optional(:gpu_memory_utilization).value do
                        (int? | float?) & gteq?(0) & lteq?(1)
                    end
                end

                def runtime(model_path:, model_names:, port:, tls:, gpu:)
                    args = [
                        model_path,
                        '--served-model-name', *model_names,
                        '--port', port.to_s
                    ]

                    args.push(
                        '--gpu-memory-utilization', @attributes[:gpu_memory_utilization].to_s
                    ) if @attributes.key?(:gpu_memory_utilization)

                    tls_args = [
                        '--enable-ssl-refresh',
                        '--ssl-certfile', tls.fetch(:cert_file),
                        '--ssl-keyfile', tls.fetch(:key_file)
                    ]

                    {
                        :image   => gpu.positive? ? IMAGE_GPU : IMAGE_CPU,
                        :command => ['/bin/bash', '-c'],
                        :args    => [<<~SH],
                            if [ "$RUNTIME_TLS_ENABLED" = "true" ]; then
                                set -- #{tls_args.shelljoin}
                            else
                                set --
                            fi
                            exec vllm serve #{args.shelljoin} "$@"
                        SH
                        :env => {
                            'VLLM_LOGGING_LEVEL'  => 'INFO',
                            'RUNTIME_TLS_ENABLED' => tls.fetch(:enabled).to_s
                        }
                    }
                end

            end

        end

    end

end
