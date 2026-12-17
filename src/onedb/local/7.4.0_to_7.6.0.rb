# -------------------------------------------------------------------------- #
# Copyright 2019-2026, OpenNebula Systems S.L.                               #
#                                                                            #
# Licensed under the OpenNebula Software License                             #
# (the "License"); you may not use this file except in compliance with       #
# the License. You may obtain a copy of the License as part of the software  #
# distribution.                                                              #
#                                                                            #
# See https://github.com/OpenNebula/one/blob/master/LICENSE.onsla            #
# (or copy bundled with OpenNebula in /usr/share/doc/one/).                  #
#                                                                            #
# Unless agreed to in writing, software distributed under the License is     #
# distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY   #
# KIND, either express or implied. See the License for the specific language #
# governing permissions and  limitations under the License.                  #
# -------------------------------------------------------------------------- #

require 'json'
require 'nokogiri'
require 'yaml'

$: << File.dirname(__FILE__)

include OpenNebula

module Migrator

    ONEFORM_STATES = {
        0  => 'PENDING',
        1  => 'INIT',
        2  => 'PLANNING',
        3  => 'APPLYING',
        4  => 'CONFIGURING_PROVISION',
        5  => 'CONFIGURING_PROVISION',
        6  => 'RUNNING',
        7  => 'SCALING',
        8  => 'DEPROVISIONING_ONE',
        9  => 'DEPROVISIONING',
        10 => 'DONE',
        11 => 'INIT_FAILURE',
        12 => 'PLANNING_FAILURE',
        13 => 'APPLYING_FAILURE',
        14 => 'CONFIGURING_PROVISION_FAILURE',
        15 => 'CONFIGURING_PROVISION_FAILURE',
        16 => 'SCALING_FAILURE',
        17 => 'DEPROVISIONING_ONE_FAILURE',
        18 => 'DEPROVISIONING_FAILURE',
        19 => 'DONE_FAILURE'
    }

    def db_version
        "7.6.0"
    end

    def one_version
        "OpenNebula 7.6.0"
    end

    def up
        init_log_time

        oneform_provision_bodies

        vrouter_floating_nics

        logdb_purge_index

        log_time

        feature_pki

        log_time

        true
    end

    # Cover the applied non-federated log window used by periodic purges.
    def logdb_purge_index
        return if @db.indexes(:logdb).key?(:fed_applied_log_idx)

        @db.add_index :logdb, [:fed_index, :applied, :log_index],
                      :name => :fed_applied_log_idx
    end

    # Zone certificate authority (onecert): CA record and issuance log
    def feature_pki
        create_table(:pki)
        create_table(:pki_issued)
    end

    # Migrate OneForm provision data to its ODS representation.
    def oneform_provision_bodies
        @db.transaction do
            @db[:document_pool].where(:type => 104).each do |row|
                doc = nokogiri_doc(row[:body], 'document_pool')
                provision_body = doc.at_xpath('/DOCUMENT/TEMPLATE/PROVISION_BODY')
                next if provision_body.nil?

                body  = JSON.parse(provision_body.text)
                hosts = body.dig('one_objects', 'hosts')

                changed = false

                # Convert legacy numeric states to the ODS state machine names
                state = body['state']
                if state.is_a?(Integer)
                    state_name = ONEFORM_STATES[state]
                    raise "Invalid legacy OneForm provision state: #{state}" unless state_name

                    body['state'] = state_name
                    changed = true
                end

                # Keep Terraform resource identities under the ODS UUID field
                if hosts.is_a?(Array)
                    hosts.each do |host|
                        next unless host.is_a?(Hash) && host.key?('resource_id')

                        host['uuid'] = host['resource_id'] if host['uuid'].to_s.empty?
                        host.delete('resource_id')
                        changed = true
                    end
                end

                next unless changed

                provision_body.children.first.content = body.to_json
                @db[:document_pool].where(:oid => row[:oid]).update(:body => doc.root.to_s)
            end
        end
    end

    def vrouter_floating_nics
        ranges = {}

        @db.transaction do
            @db[:vrouter_pool].select(:oid, :body).each do |row|
                router = nokogiri_doc(row[:body], 'vrouter_pool')
                assignments = {}
                changed = false

                router.xpath('/VROUTER/TEMPLATE/NIC').each do |nic|
                    next unless nic.at_xpath('FLOATING_IP')&.text&.casecmp('YES') == 0

                    legacy = nic.at_xpath('IP6')
                    floating = nic.at_xpath('VROUTER_IP6')&.text

                    if legacy && !legacy.text.empty?
                        next if !floating.to_s.empty? && floating != legacy.text

                        floating = legacy.text
                        set_vrouter_element(nic, 'VROUTER_IP6', floating)
                        legacy.remove
                        changed = true
                    end

                    key = vrouter_nic_key(nic)
                    next unless key

                    # The VM's AR_ID can refer to a different, individual lease.
                    network = key.first
                    ranges[network] ||= vrouter_address_ranges(network)
                    prefix, vlan = ranges[network][nic.at_xpath('AR_ID')&.text]

                    if floating.to_s.empty?
                        floating = nil
                        global = nic.at_xpath('VROUTER_IP6_GLOBAL')&.text
                        prefix = global.to_s.empty? ? nil : '64'
                    end

                    if prefix && nic.at_xpath('VROUTER_IP6_PREFIX_LENGTH')&.text != prefix
                        set_vrouter_element(nic, 'VROUTER_IP6_PREFIX_LENGTH', prefix)
                        changed = true
                    end

                    assignments[key] = [floating, prefix, vlan]
                end

                if changed
                    @db[:vrouter_pool].where(:oid => row[:oid]).update(:body => router.root.to_s)
                end

                next if assignments.empty?

                vm_ids = router.xpath('/VROUTER/VMS/ID').map(&:text)
                next if vm_ids.empty?

                # Leave DONE VMs as historical records.
                @db[:vm_pool].where(:oid => vm_ids).exclude(:state => 6).each do |vm|
                    migrate_vrouter_vm_nics(vm, row[:oid], assignments, ranges)
                end
            end
        end
    end

    def vrouter_address_ranges(network)
        body = @db[:network_pool].where(:oid => network).get(:body)
        return {} unless body

        doc = nokogiri_doc(body, 'network_pool')
        doc.root.xpath('AR_POOL/AR[AR_ID]').each_with_object({}) do |ar, result|
            prefix = ar.at_xpath('PREFIX_LENGTH')&.text
            vlan = ar.at_xpath('VLAN_ID')&.text
            shared = ar.at_xpath('SHARED')&.text&.casecmp('YES') == 0

            result[ar.at_xpath('AR_ID').text] = [prefix, vlan, shared]
        end
    end

    def vrouter_nic_key(nic)
        network = nic.at_xpath('NETWORK_ID')&.text
        mac = nic.at_xpath('VROUTER_MAC')&.text
        [network, mac.downcase] unless network.to_s.empty? || mac.to_s.empty?
    end

    def migrate_vrouter_vm_nics(row, router_id, assignments, ranges)
        vm = nokogiri_doc(row[:body], 'vm_pool')
        template = vm.at_xpath('/VM/TEMPLATE')
        return unless template && template.at_xpath('VROUTER_ID')&.text == router_id.to_s

        migrated = {}
        context = template.at_xpath('CONTEXT')
        context_updates = {}

        template.xpath('NIC').each do |nic|
            next unless nic.at_xpath('FLOATING_IP')&.text&.casecmp('YES') == 0

            assignment = assignments[vrouter_nic_key(nic)]
            next unless assignment

            address, prefix, vlan = assignment
            only = nic.at_xpath('FLOATING_ONLY')&.text&.casecmp('YES') == 0
            vlan = nil unless only && !vlan.to_s.empty?
            prefix = nil if !address && nic.at_xpath('VROUTER_IP6_GLOBAL')&.text.to_s.empty?

            nic_id = nic.at_xpath('NIC_ID')&.text
            next unless nic_id&.match?(/\A\d+\z/)

            legacy = nic.at_xpath('IP6')
            floating = nic.at_xpath('VROUTER_IP6')&.text
            next if !floating.to_s.empty? && floating != address

            if address && legacy&.text == address
                # A non-floating-only VM may own a lease for the same address.
                # Preserve it so that VM removal can still release that lease.
                unless only
                    puts "WARNING: Virtual Router #{router_id}, VM #{row[:oid]}, " \
                         "NIC #{nic_id} uses the floating IPv6 address #{address} " \
                         "as its individual address. Recreate this VM after upgrading."

                    next
                end

                legacy.remove
                migrated[nic_id] = nic
            end

            if address && floating.to_s.empty?
                set_vrouter_element(nic, 'VROUTER_IP6', address)
                migrated[nic_id] = nic
            end

            if prefix && nic.at_xpath('VROUTER_IP6_PREFIX_LENGTH')&.text != prefix
                set_vrouter_element(nic, 'VROUTER_IP6_PREFIX_LENGTH', prefix)
                migrated[nic_id] = nic
            end

            # The VM may have inherited SHARED from the floating address range.
            network = nic.at_xpath('NETWORK_ID').text
            ar_id = nic.at_xpath('AR_ID')&.text
            _, _, shared = ranges[network][ar_id]

            if nic.at_xpath('SHARED') && (only || shared == false)
                nic.at_xpath('SHARED').remove
                migrated[nic_id] = nic
            end

            if vlan && nic.at_xpath('VLAN_ID')&.text != vlan
                set_vrouter_element(nic, 'VLAN_ID', vlan)
                migrated[nic_id] = nic
            end

            migrate_vrouter_nic_context(context, nic, address, vlan, context_updates)
        end

        return if migrated.empty? && context_updates.empty?

        short = nokogiri_doc(row[:short_body], 'vm_pool')
        json = JSON.parse(row[:body_json])
        json_template = json['VM']['TEMPLATE']

        short.xpath('/VM/TEMPLATE/NIC').each do |nic|
            source = migrated[nic.at_xpath('NIC_ID')&.text]
            next unless source

            nic.at_xpath('IP6')&.remove unless source.at_xpath('IP6')
            address = source.at_xpath('VROUTER_IP6')&.text
            set_vrouter_element(nic, 'VROUTER_IP6', address) if address
        end

        json_template['NIC'].each do |nic|
            source = migrated[nic['NIC_ID'].to_s]
            next unless source

            nic.delete('IP6') unless source.at_xpath('IP6')
            nic.delete('SHARED') unless source.at_xpath('SHARED')
            ['VROUTER_IP6', 'VROUTER_IP6_PREFIX_LENGTH', 'VLAN_ID'].each do |name|
                value = source.at_xpath(name)&.text
                nic[name] = value if value
            end
        end

        json_template['CONTEXT'].merge!(context_updates) unless context_updates.empty?

        @db[:vm_pool].where(:oid => row[:oid]).update(:body       => vm.root.to_s,
                                                      :short_body => short.root.to_s,
                                                      :body_json  => json.to_json)
    end

    def migrate_vrouter_nic_context(context, nic, address, vlan, updates)
        return unless context && context.at_xpath('NETWORK')&.text&.casecmp('YES') == 0

        nic_id = nic.at_xpath('NIC_ID').text
        vlan_name = "ETH#{nic_id}_VLAN_ID"
        if vlan && context.at_xpath(vlan_name)&.text != vlan
            updates[vlan_name] = vlan
            set_vrouter_element(context, vlan_name, vlan)
        end

        legacy = context.at_xpath("ETH#{nic_id}_IP6")
        individual = nic.at_xpath('IP6_GLOBAL')&.text.to_s
        individual = nic.at_xpath('IP6')&.text.to_s if individual.empty?

        if address && legacy&.text == address && individual != address
            legacy.content = individual
            updates[legacy.name] = individual
        end

        floating_name = "ETH#{nic_id}_VROUTER_IP6"
        prefix_name = "#{floating_name}_PREFIX_LENGTH"
        prefix = nic.at_xpath('VROUTER_IP6_PREFIX_LENGTH')&.text
        if prefix && context.at_xpath(prefix_name)&.text != prefix
            updates[prefix_name] = prefix
            set_vrouter_element(context, prefix_name, prefix)
        end

        if address && context.at_xpath(floating_name)&.text.to_s.empty?
            global = nic.at_xpath('VROUTER_IP6_GLOBAL')&.text.to_s
            updates[floating_name] = global.empty? ? address : global
            set_vrouter_element(context, floating_name, updates[floating_name])
        end
    end

    def set_vrouter_element(parent, name, value)
        element = parent.at_xpath(name) || parent.add_child(parent.document.create_element(name))
        element.content = value
        element
    end
end
