#!/usr/bin/env ruby

# -------------------------------------------------------------------------- #
# Copyright 2019-2025, OpenNebula Systems S.L.                               #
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

require_relative 'scsi'

# Fibre Channel Functions Module
#
# This module finds the paths to a LUN through the host's FC remote ports that
# belong to the provider's array, one path per remote port. Unlike iSCSI there
# is no login: the HBAs log in to the fabric on their own. The zoning, the
# host's WWPNs on the array and the LUN mapping are all set up beforehand,
# this module only looks for the devices. Scanning the LUN and building the
# multipath device on top of those paths is common to every transport and
# lives in Scsi.
#
# Besides what Scsi requires, the provider must respond to target_wwpns, the
# WWPNs of the array's FC target ports in any of the usual notations
# (0x2100..., 21:00:..., 2100...). They tell this array's ports apart from
# those of any other array zoned to the host, which can use the same LUN ids.
module FibreChannel

    include Scsi

    # Remote ports the host is logged in to that are SCSI targets, one per
    # line: rport name, WWPN and SCSI target id
    REMOTE_PORTS_COMMAND = <<~BASH
        for r in /sys/class/fc_remote_ports/rport-*; do
            [ -e "$r/port_name" ] || continue
            [ "$(cat "$r/port_state")" = 'Online' ] || continue
            case "$(cat "$r/roles")" in *'FCP Target'*) ;; *) continue ;; esac
            echo "$(basename "$r") $(cat "$r/port_name") $(cat "$r/scsi_target_id")"
        done
    BASH

    # 16 lowercase hex digits, how sysfs writes a WWPN minus its 0x prefix
    def self.normalize_wwpn(wwpn)
        hex = wwpn.to_s.strip.downcase.delete_prefix('0x').delete(':-')
        raise ArgumentError, "Invalid WWPN: #{wwpn}" unless hex.match?(/\A\h{16}\z/)

        hex
    end

    # 21:00:00:24:ff:7f:1a:2b, the notation most arrays take
    def self.colon_wwpn(wwpn)
        normalize_wwpn(wwpn).scan(/../).join(':')
    end

    def scsi_paths(host)
        wanted = Array(@provider.target_wwpns).map {|w| FibreChannel.normalize_wwpn(w) }
        raise 'No FC target WWPNs given for the array' if wanted.empty?

        rc = @provider.action.ssh(
            :cmds => REMOTE_PORTS_COMMAND,
            :host => host,
            :nostdout => false,
            :nostderr => false,
            :silent => true
        )
        raise "Could not list FC remote ports: #{rc.stderr}" if rc.code != 0

        paths = rc.stdout.split("\n").map do |line|
            rport, wwpn, target = line.split
            next if target.nil? || target == '-1'
            next unless wanted.include?(FibreChannel.normalize_wwpn(wwpn))

            # rport-H:C-N, H the SCSI host of the HBA port and C the channel
            hc = rport.match(/\Arport-(\d+):(\d+)-\d+\z/)
            next unless hc

            {
                :host    => hc[1],
                :channel => hc[2],
                :target  => target,
                :sysfs   => "/sys/class/fc_remote_ports/#{rport}/device",
                :label   => "#{rport} (#{FibreChannel.colon_wwpn(wwpn)})"
            }
        end.compact

        if paths.empty?
            ports = wanted.map {|w| FibreChannel.colon_wwpn(w) }.join(', ')
            raise "None of the array FC ports (#{ports}) is online from this host, " \
                  'check the switch zoning and the HBA links'
        end

        paths
    end

end
