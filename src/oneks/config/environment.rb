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

ONEKS_SPEC_DIR    = File.join(VAR_LOCATION, 'oneks')
TPROXY_PATH       = File.join(VAR_LOCATION, 'remotes', 'etc', 'vnm', 'OpenNebulaNetwork.conf')
SKIP_DEPENDENCIES = SERVER_CONF[:server][:environment] == 'development'

# -------------------------------------------------------------------------- #
# Required classes
# -------------------------------------------------------------------------- #

APP_ROOT = File.expand_path('..', __dir__)

# External libraries
require 'active_support/core_ext/string/indent'
require 'ffi-rzmq'
require 'openssl'
require 'securerandom'
require 'shellwords'
require 'set'
require 'uri'
require 'net/http'
require 'digest'
require 'xmlrpc/marshal'

# Helpers
require_relative File.join(APP_ROOT, 'lib', 'helpers', 'appliance_helper')
require_relative File.join(APP_ROOT, 'lib', 'event_handler')
require_relative File.join(APP_ROOT, 'lib', 'helpers', 'feature_helper')
require_relative File.join(APP_ROOT, 'lib', 'helpers', 'oneks_helper')
require_relative File.join(APP_ROOT, 'lib', 'helpers', 'k8s_helper')
require_relative File.join(APP_ROOT, 'lib', 'fakes', 'k8s_fake')
require_relative File.join(APP_ROOT, 'lib', 'monitor_payload')
require_relative File.join(APP_ROOT, 'lib', 'fakes', 'monitor_fake')

OneHelper::Image.extend(OneKS::OneHelperExtensions::Image)
OneHelper::Template.extend(OneKS::OneHelperExtensions::Template)

# Models
require_relative File.join(APP_ROOT, 'app', 'models', 'llm', 'engine')
require_relative File.join(APP_ROOT, 'app', 'models', 'llm', 'engines', 'vllm')
require_relative File.join(APP_ROOT, 'app', 'models', 'llm', 'orchestrator')
require_relative File.join(APP_ROOT, 'app', 'models', 'llm', 'orchestrators', 'kserve')
require_relative File.join(APP_ROOT, 'app', 'models', 'llm', 'model_deployment')
require_relative File.join(APP_ROOT, 'app', 'models', 'deployment')
require_relative File.join(APP_ROOT, 'app', 'models', 'llm', 'source')
require_relative File.join(APP_ROOT, 'app', 'models', 'llm', 'sources', 'hugging_face')
require_relative File.join(APP_ROOT, 'app', 'models', 'llm', 'model')
require_relative File.join(APP_ROOT, 'app', 'models', 'k8s_dependency')
require_relative File.join(APP_ROOT, 'app', 'models', 'k8s_group')
require_relative File.join(APP_ROOT, 'app', 'models', 'dependencies', 'seed_vm')
require_relative File.join(APP_ROOT, 'app', 'models', 'dependencies', 'cluster_router')
require_relative File.join(APP_ROOT, 'app', 'models', 'features')
require_relative File.join(APP_ROOT, 'app', 'models', 'groups', 'controlplane')
require_relative File.join(APP_ROOT, 'app', 'models', 'groups', 'nodegroup')
require_relative File.join(APP_ROOT, 'app', 'models', 'applications', 'chart')
require_relative File.join(APP_ROOT, 'app', 'models', 'applications', 'validations')
require_relative File.join(APP_ROOT, 'app', 'models', 'applications', 'application_plan')
require_relative File.join(APP_ROOT, 'app', 'models', 'applications', 'application')
require_relative File.join(APP_ROOT, 'app', 'models', 'cluster')
require_relative File.join(APP_ROOT, 'app', 'models', 'schemas')
require_relative File.join(APP_ROOT, 'app', 'models', 'pools')

# Services
require_relative File.join(APP_ROOT, 'app', 'services', 'model_deployment_lcm')
require_relative File.join(APP_ROOT, 'app', 'services', 'cluster_readiness')
require_relative File.join(APP_ROOT, 'app', 'services', 'cluster_lcm')
require_relative File.join(APP_ROOT, 'app', 'services', 'group_lcm')
require_relative File.join(APP_ROOT, 'app', 'services', 'vm_watchdog')

# API lifecycle event dispatcher depends on the loaded workflows
require_relative File.join(APP_ROOT, 'lib', 'api_events')
require_relative File.join(APP_ROOT, 'lib', 'fakes', 'application_fake')
require_relative File.join(APP_ROOT, 'lib', 'fakes', 'model_deployment_fake')

# Controllers
require_relative File.join(APP_ROOT, 'app', 'controllers', 'schemas')

APP_PATHS = [File.join(APP_ROOT, 'app', 'controllers')]
APP_PATHS.each do |path|
    Dir.glob(File.join(path, '*.rb')).sort.each {|file| require file }
end

# Main controller
require_relative File.join(APP_ROOT, 'app', 'routes')
