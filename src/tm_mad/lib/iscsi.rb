#!/usr/bin/env ruby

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

require_relative 'scsi'

# iSCSI Functions Module
#
# This module finds the paths to a LUN through the host's iSCSI sessions to
# the provider's target, one path per session. Scanning the LUN and building
# the multipath device on top of those paths is common to every transport and
# lives in Scsi.
#
# Besides what Scsi requires, the provider must respond to target, the IQN of
# the array's iSCSI target.
module Iscsi

    include Scsi

    def scsi_paths(host)
        sessions = portal_sessions(host, @provider.target)
        raise "No iSCSI sessions for target #{@provider.target}" if sessions.empty?

        errors = []
        mutex  = Mutex.new

        threads = sessions.map do |session|
            Thread.new do
                begin
                    hctl = session_data(host, session[:session])
                    raise "session #{session[:session]} not found in sysfs" unless hctl

                    {
                        :host    => hctl[:host],
                        :channel => hctl[:channel],
                        :target  => hctl[:target],
                        :sysfs   => "/sys/class/iscsi_host/host#{hctl[:host]}/device/" \
                                    "session#{session[:session]}",
                        :label   => "portal #{session[:portal]}"
                    }
                rescue StandardError => e
                    mutex.synchronize { errors << "portal #{session[:portal]}: #{e.message}" }
                    nil
                end
            end
        end

        paths = threads.map(&:value).compact

        errors.each do |error|
            OpenNebula::DriverLogger.log_warning "Skipping iSCSI session on #{error}"
        end

        raise "No usable iSCSI session for target #{@provider.target}" if paths.empty?

        paths
    end

    def session_data(host, session)
        glob_pattern = "/sys/class/iscsi_host/host*/device/session#{session}/target*"
        rc = @provider.action.ssh(
            :cmds => "ls -d #{glob_pattern}",
            :host => host,
            :nostdout => false,
            :silent => true
        )
        # return if rc.code != 0

        paths = rc.stdout.to_s.split("\n").compact

        if paths.any?
            _, channel, target = paths.first.split('/').last.split(':')
        else
            target = channel = '-'
            glob_pattern = "/sys/class/iscsi_host/host*/device/session#{session}"
            rc = @provider.action.ssh(
                :cmds => "ls -d #{glob_pattern}",
                :host => host,
                :nostdout => false,
                :silent => true
            )

            # A session that vanished between listing and lookup has no
            # entry; fall through to the raise rather than returning nil,
            # which callers would index
            paths = rc.code == 0 ? rc.stdout.to_s.split("\n").compact : []
        end

        if paths.empty?
            raise "Could not find iSCSI device for session #{session} with LUN ID #{id}"
        end

        scsi_host = paths.first[/host(\d+)/, 1]

        { :host => scsi_host, :channel => channel, :target => target, :id => id }
    end

    def portal_sessions(host, target)
        session_command =  "sudo iscsiadm -m session -P3 | awk -v target=\"#{target}\" '"
        # The IQN has to match whole: as a substring, target ...:vs.3 would
        # also take the sessions to ...:vs.30
        session_command << <<~AWK
            /^Target:/ {
                if ($2 == target) {
                    in_target = 1
                } else {
                    in_target = 0
                }
                next
            }

            in_target && /Current Portal:/ {
                # Split on ": " to get the portal value (e.g., "10.0.1.204:3260,1029")
                split($0, parts, ": ")
                portal = parts[2]
                sub(/,.*/, "", portal)
                next
            }

            in_target && /SID:/ {
                print portal, $NF
            }'
        AWK

        rc = @provider.action.ssh(
            :cmds => session_command,
            :host => host,
            :nostdout => false,
            :nostderr => false,
            :forward => true,
            :silent => true
        )
        raise "Could not get sessions for target #{target}: #{rc.stderr}" if rc.code != 0

        rc.stdout.split("\n").map {|s| { :portal => s.split[0], :session => s.split[1] } }
    end

end
