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

    # Durable serving lifecycle, independent of Cluster/NodeGroup ownership.
    class ModelDeploymentLCM < ODS::JobWorkflow

        include Singleton

        workflow_id :model_deployment

        step :deploying,
             :state => :DEPLOYING,
             :success => ODS::Job.next(:running),
             :failure => :DEPLOYING_FAILURE

        step :running,
             :state => :RUNNING,
             :success => ODS::Job.complete(:RUNNING),
             :failure => :DEPLOYING_FAILURE

        step :deleting,
             :state => :DELETING,
             :success => ODS::Job.next(:done),
             :failure => :DELETING_FAILURE

        step :done,
             :success => ODS::Job.complete(:DONE, :owner_deleted => true),
             :failure => :DELETING_FAILURE

        event :inference_ready,
              :handler => :check_inference_ready

        event :resources_deleted,
              :handler => :check_deleted_resources

        event :deployment_failed,
              :handler => :deployment_failed

        # Events accepted through the OneKS API.
        API_EVENTS = {
            'inference_ready'   => :inference_ready,
            'resources_deleted' => :resources_deleted,
            'deployment_failed' => :deployment_failed
        }

        stable_states :RUNNING, :DONE
        failure_states :DEPLOYING => :DEPLOYING_FAILURE,
                       :RUNNING   => :DEPLOYING_FAILURE,
                       :DELETING  => :DELETING_FAILURE

        def deploying(deployment, **_opts)
            rc = deployment.orchestrator.validate!
            return ODS::Job.fail(rc.message['message']) if OpenNebula.is_error?(rc)

            rc = deployment.engine.validate!
            return ODS::Job.fail(rc.message['message']) if OpenNebula.is_error?(rc)

            Log.info(
                ModelDeployment::COMP,
                "Deploying model #{deployment.model_id}: " \
                "orchestrator=#{deployment.orchestrator.type}, engine=#{deployment.engine.type}",
                deployment.id
            )

            result = deployment.orchestrator.deploy(deployment)
            return ODS::Job.fail(result.message) if OpenNebula.is_error?(result)

            Log.info(ModelDeployment::COMP, 'Waiting for inference readiness', deployment.id)

            ODS::Job.wait(
                :events => [:inference_ready, :deployment_failed], :check => :event_confirmed
            )
        end

        def running(_deployment, **_opts)
            ODS::Job.success
        end

        def deleting(deployment, **_opts)
            result = deployment.orchestrator.undeploy(deployment)
            return ODS::Job.fail(result.message) if OpenNebula.is_error?(result)

            Log.info(ModelDeployment::COMP, 'Waiting for resource deletion', deployment.id)

            ODS::Job.wait(
                :events => [:resources_deleted, :deployment_failed], :check => :event_confirmed
            )
        end

        def done(deployment, **_opts)
            rc = deployment.delete
            OpenNebula.is_error?(rc) ? ODS::Job.fail(rc.message) : ODS::Job.success
        end

        # Removes the deployment record after abandoning its durable operation.
        # Kubernetes resources are left untouched.
        def delete_from_db(deployment_id, actor:)
            rc = abandon_operation(deployment_id, actor)
            return rc if OpenNebula.is_error?(rc)

            rc = pool.get(deployment_id, actor) do |deployment|
                deployment.delete
            end

            return rc if OpenNebula.is_error?(rc) && rc.errno != OpenNebula::Error::ENO_EXISTS

            Log.warn(
                ModelDeployment::COMP,
                "Model Deployment #{deployment_id} was deleted directly from the database",
                deployment_id
            )

            true
        rescue StandardError => e
            OpenNebula::Error.new(
                "Error deleting Model Deployment #{deployment_id} from the database: #{e.message}",
                OpenNebula::Error::EACTION
            )
        end

        #------------------------------------------------------
        # Event checks and callbacks
        #------------------------------------------------------

        def check_inference_ready(deployment, url:, **_opts)
            context = deployment.active_job

            # A runtime outage has no active lifecycle job. If KServe recovers,
            # restore the stable state without requiring a redundant redeploy.
            if deployment.state == :RUNNING || (deployment.state == :DEPLOYING_FAILURE && !context)
                deployment.url = url
                deployment.state = :RUNNING
                return ODS::EventResult.handled
            end

            return ODS::EventResult.ignore \
                unless context && deployment.state == :DEPLOYING &&
                       context.step == :deploying

            return OpenNebula::Error.new(
                'Model deployment is not waiting for inference readiness yet',
                ODS::ResponseHelper::CONFLICT_EC
            ) unless context.waiting?

            deployment.url = url
            deployment.active_job = ODS::JobContext.from_h(
                context.to_h.merge(:args => context.args.merge(:confirmed => true))
            )

            ODS::EventResult.handled
        end

        def check_deleted_resources(deployment, resource_version:, **_opts)
            context = deployment.active_job

            return ODS::EventResult.ignore \
                unless context && deployment.state == :DELETING &&
                       context.step == :deleting

            return OpenNebula::Error.new(
                'Model deployment is not waiting for resource deletion yet',
                ODS::ResponseHelper::CONFLICT_EC
            ) unless context.waiting?

            first_version = context.args[:deletion_resource_version]
            args =
                if first_version.nil?
                    context.args.merge(:deletion_resource_version => resource_version)
                elsif resource_version != first_version.to_i
                    context.args.merge(:confirmed => true)
                else
                    context.args
                end

            deployment.active_job = ODS::JobContext.from_h(
                context.to_h.merge(:args => args)
            )

            ODS::EventResult.handled
        end

        def deployment_failed(deployment, error_msg:, **_opts)
            if deployment.state == :RUNNING
                deployment.url = nil
                deployment.set_error(error_msg, :opts => {}, :step => 'running')
                deployment.state = :DEPLOYING_FAILURE
                return ODS::EventResult.handled
            end

            context = deployment.active_job

            return ODS::EventResult.ignore \
                unless context &&
                       ((deployment.state == :DEPLOYING && context.step == :deploying) ||
                        (deployment.state == :DELETING && context.step == :deleting))

            # A terminal failure ends the wait; recovery must retry the action.
            deployment.active_job = ODS::JobContext.from_h(context.to_h.except(:wait))
            ODS::EventResult.fail(error_msg)
        end

        def event_confirmed(deployment, **_opts)
            deployment.active_job.args[:confirmed] == true
        end

    end

end
