# -------------------------------------------------------------------------- #
# Copyright 2002-2025, OpenNebula Project, OpenNebula Systems                #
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

require 'json'
require 'opennebula'

require_relative 'storage_controller'
require_relative 'network_controller'
require_relative 'helper_functions'

# Clusters and other resources from the connected OpenNebula zone share an oVirt datacenter.
class ClusterController

    # Convert ONE Cluster to oVirt Cluster
    # Struct Reference: http://ovirt.github.io/ovirt-engine-api-model/master/#types/cluster
    def self.onecluster_to_ovirtcluster(onecluster, dc_uuid)
        cluster_uuid = Helper.int_to_uuid(onecluster.id)

        return {
            :ballooning_enabled => 'true',
          :bios_type => 'q35_ovmf',
          :cpu => {
              :architecture => 'x86_64',
              :type => 'Secure Intel SandyBridge Family'
          },
          :custom_scheduling_policy_properties => {
              :property => [
                  {
                      :name => 'HighUtilization',
                      :value => '80'
                  },
                  {
                      :name => 'CpuOverCommitDurationMinutes',
                      :value => '2'
                  }
              ]
          },
          :error_handling => {
              :on_error => 'migrate'
          },
          :fencing_policy => {
              :enabled => 'true',
              :skip_if_connectivity_broken => {
                  :enabled => false,
                  :threshold => '50'
              },
              :skip_if_gluster_bricks_up => 'false',
              :skip_if_gluster_quorum_not_met => 'false',
              :skip_if_sd_active => {
                  :enabled => 'false'
              }
          },
          :fips_mode => 'disabled',
          :firewall_type => 'firewalld',
          :gluster_service => 'false',
          :ha_reservation => 'false',
          :ksm => {
              :enabled => 'true',
              :merge_across_nodes => 'true'
          },
          :log_max_memory_used_threshold => '95',
          :log_max_memory_used_threshold_type => 'percentage',
          :memory_policy => {
              :over_commit => {
                  :percent => '100'
              },
              :transparent_hugepages => {
                  :enabled => 'true'
              }
          },
          :migration => {
              :auto_converge => 'inherit',
              :bandwidth => {
                  :assignment_method => 'auto'
              },
              :compressed => 'inherit',
              :encrypted => 'inherit',
              :parallel_migrations_policy => 'disabled',
              :policy => {
                  :id => '80554327-0569-496b-bdeb-fcbbf52b827b'
              }
          },
          :required_rng_sources => {
              :required_rng_source => [
                  'urandom'
              ]
          },
          :switch_type => 'legacy',
          :threads_as_cores => 'true',
          :trusted_service => 'false',
          :tunnel_migration => 'false',
          :upgrade_in_progress => 'false',
          :upgrade_percent_complete => '0',
          :version => {
              :major => '4',
              :minor => '7'
          },
          :virt_service => 'true',
          :vnc_encryption => 'false',
          :mac_pool => {
              :id => '58ca604b-017d-0374-0220-00000000014e'
          },
          :scheduling_policy => {
              :id => 'b4ed2332-a7ac-4d5f-9596-99a439cb2812'
          },
          :name => onecluster.name,
          :description => 'The default server cluster',
          :comment => '',
          :data_center => {
              :href => "/ovirt-engine/api/datacenters/#{dc_uuid}",
              :id => dc_uuid
          },
          :href => "/ovirt-engine/api/clusters/#{cluster_uuid}",
          :id => cluster_uuid
        }
    end

    # Convert an OpenNebula zone to an oVirt datacenter.
    # Struct Reference: http://ovirt.github.io/ovirt-engine-api-model/master/#types/data_center
    def self.onezone_to_ovirtdc(zone)
        dc_uuid = Helper.int_to_uuid(zone.id)
        href = "/ovirt-engine/api/datacenters/#{dc_uuid}"

        return {
            :local => 'false',
          :quota_mode => 'disabled',
          :status => 'up',
          :storage_format => 'v5',
          :supported_versions => {
              :version => [
                  {
                      :major => '4',
                      :minor => '7'
                  }
              ]
          },
          :version => {
              :major => '4',
              :minor => '7'
          },
          :mac_pool => {
              :id => '58ca604b-017d-0374-0220-00000000014e'
          },
          :description => 'The default Data Center',
          :link => [
              {
                  :href => "#{href}/networks",
                  :rel => 'networks'
              },
              {
                  :href => "#{href}/storagedomains",
                  :rel => 'storagedomains'
              }
          ],

          :name => zone.name,
          :id => dc_uuid,
          :href => href
        }
    end

    # Auxiliary function to get a list of OpenNebula Clusters or
    # a single cluster if an id is provided
    def self.get_one_clusters(client, id = nil)
        id = Helper.uuid_to_int(id) unless id.nil?
        if client.is_a?(Helper::Inventory)
            return client.pool(:clusters, id) { get_one_clusters(client.client) }
        end

        clusters = OpenNebula::ClusterPool.new(client)
        rc = clusters.info_all

        Helper.check_lookup_error(rc, 'Unable to retrieve clusters')

        id ? clusters.find {|cluster| cluster.id == id } : clusters
    end

    # Return list of formatted oVirt Clusters
    def self.get_ovirt_clusters(client, id: nil, max: nil, search: nil)
        if id
            cluster = get_one_clusters(client, id)
            if cluster.nil?
                LOGGER.error("Error obtaining OpenNebula cluster: #{id}")
                return 404, Helper.fault_response("Cluster #{id} not found")
            end
            dc_uuid = Helper.int_to_uuid(get_local_zone_id(client))
            return 200, onecluster_to_ovirtcluster(cluster, dc_uuid)
        end

        pagination = Helper::Pagination.new(:max => max, :search => search)
        clusters = get_one_clusters(client)
        if clusters.nil?
            LOGGER.error('Error obtaining OpenNebula clusters.')
            return 500, Helper.fault_response('Error obtaining OpenNebula clusters.')
        end

        dc_uuid = Helper.int_to_uuid(get_local_zone_id(client))
        formatted_clusters = pagination.apply(clusters).map do |entry|
            onecluster_to_ovirtcluster(entry, dc_uuid)
        end
        return 200, { :cluster => formatted_clusters }
    end

    # Return list of formatted oVirt DataCenters
    def self.get_ovirt_dcs(client, id: nil, max: nil, search: nil)
        return 200, onezone_to_ovirtdc(get_local_zone(client, id)) if id

        pagination = Helper::Pagination.new(:max => max, :search => search)
        zone = get_local_zone(client)
        return 200, { :data_center => pagination.apply([zone]).map {|dc| onezone_to_ovirtdc(dc) } }
    end

    # Return list of formatted oVirt Storage Domains for a given DataCenter
    def self.get_ovirt_dc_storagedomains(client, id)
        get_local_zone(client, id)
        StorageController.get_ovirt_storagedomains(client)
    end

    # Return list of formatted oVirt Networks for a given DataCenter
    def self.get_ovirt_dc_networks(client, id)
        zone = get_local_zone(client, id)
        vnets = NetworkController.get_one_vnets(client)
        return 500, Helper.fault_response('Unable to retrieve networks') if vnets.nil?

        dc_uuid = Helper.int_to_uuid(zone.id)
        networks = vnets.map {|vnet| NetworkController.onevnet_to_ovirtnetwork(vnet, dc_uuid) }
        return 200, { :network => networks }
    end

    def self.get_local_zone_id(client)
        client = client.client if client.is_a?(Helper::Inventory)
        config = OpenNebula::System.new(client).get_configuration
        Helper.check_lookup_error(config, 'Unable to retrieve OpenNebula configuration')

        return 0 unless ['MASTER', 'SLAVE'].include?(config['FEDERATION/MODE'].to_s.upcase)

        zone_id = Integer(config['FEDERATION/ZONE_ID'].to_s, 10, :exception => false)
        unless zone_id && zone_id.between?(0, 2_147_483_647)
            raise Helper::LookupError.new(500, 'Invalid OpenNebula federation zone ID')
        end

        zone_id
    end

    def self.get_local_zone(client, id = nil)
        client = client.client if client.is_a?(Helper::Inventory)
        zone_id = get_local_zone_id(client)
        if id && id != zone_id
            raise Helper::LookupError.new(404, "DataCenter #{id} not found")
        end

        zone = OpenNebula::Zone.new(OpenNebula::Zone.build_xml(zone_id), client)
        rc = zone.info
        Helper.check_lookup_error(rc, "Unable to retrieve OpenNebula zone #{zone_id}")
        zone
    end

    private_class_method :get_local_zone_id, :get_local_zone

end
