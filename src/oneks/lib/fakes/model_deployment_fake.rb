# -------------------------------------------------------------------------- #
# Copyright 2002-2026, OpenNebula Project, OpenNebula Systems                #
#                                                                            #
# Licensed under the Apache License, Version 2.0 (the "License");            #
#--------------------------------------------------------------------------- #

module OneKS

    # Replaces external KServe operations while retaining deployment validation.
    module KServeFake

        def deploy(deployment)
            model = Model.new_from_id(deployment.client, deployment.model_id)
            return model if OpenNebula.is_error?(model)

            cluster = Cluster.new_from_id(deployment.client, deployment.cluster_id)
            return cluster if OpenNebula.is_error?(cluster)

            rc = validate_cluster!(cluster)
            return rc if OpenNebula.is_error?(rc)

            leader = cluster.leader
            return leader if OpenNebula.is_error?(leader)

            true
        end

        def undeploy(deployment)
            cluster = Cluster.new_from_id(deployment.client, deployment.cluster_id)
            return cluster if OpenNebula.is_error?(cluster)

            leader = cluster.leader
            return leader if OpenNebula.is_error?(leader)

            true
        end

    end

    # Simulates monitor confirmations for persisted deployment jobs in development.
    class ModelDeploymentFake

        COMP     = 'MDF'
        INTERVAL = 5

        def self.configure(auth:)
            pool = ModelDeploymentDocumentPool.new(:auth => auth)
            fake = new(:pool => pool)
            rc   = fake.start
            raise rc.message if OpenNebula.is_error?(rc)

            true
        end

        def initialize(pool:, interval: INTERVAL, thread_manager: ODS::ThreadManager.instance)
            @pool           = pool
            @interval       = interval.to_f
            @thread_manager = thread_manager
            @mutex          = Mutex.new
            @condition      = ConditionVariable.new
            @stopped        = false
            @started        = false

            raise ArgumentError, 'Model Deployment fake interval must be positive' \
                unless @interval.positive?
        end

        def start
            return true if @started

            @thread_manager.on_stop { stop }
            @thread_manager.start(:model_deployment_fake) { run }
            @started = true

            Log.info(COMP, 'Starting development Model Deployment fake')
            true
        rescue StandardError => e
            OpenNebula::Error.new(
                "Model Deployment fake start failed: #{e.class}: #{e.message}",
                OpenNebula::Error::EACTION
            )
        end

        def stop
            @mutex.synchronize do
                @stopped = true
                @condition.broadcast
            end

            true
        end

        # Re-read persisted jobs so early confirmations and server restarts are harmless.
        def run_once
            return true if stopped?

            rc = @pool.info
            return rc if OpenNebula.is_error?(rc)

            @pool.each do |deployment|
                break if stopped?

                rc = OpenNebula.is_error?(deployment) ? deployment : report(deployment)
                Log.error(COMP, rc.message) if OpenNebula.is_error?(rc)
            end

            true
        rescue StandardError => e
            OpenNebula::Error.new(
                "Model Deployment fake cycle failed: #{e.class}: #{e.message}",
                OpenNebula::Error::EACTION
            )
        end

        private

        def report(deployment)
            context = deployment.active_job
            return unless context&.waiting?

            case [deployment.state, context.step]
            when [:DEPLOYING, :deploying]
                event   = :inference_ready
                payload = { :url => "https://onellm-#{deployment.id}.example.test" }
            when [:DELETING, :deleting]
                event   = :resources_deleted
                version = context.args[:deletion_resource_version]
                payload = { :resource_version => version ? version.to_i + 1 : 1 }
            else
                return
            end

            ApiEvents.dispatch(
                ModelDeploymentLCM.instance, deployment.id, :event => event, :payload => payload
            )
        end

        def run
            loop do
                @mutex.synchronize { @condition.wait(@mutex, @interval) unless @stopped }
                break if stopped?

                rc = run_once
                Log.error(COMP, rc.message) if OpenNebula.is_error?(rc)
            end
        end

        def stopped?
            @mutex.synchronize { @stopped }
        end

    end

end
