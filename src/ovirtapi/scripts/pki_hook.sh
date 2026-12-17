#!/bin/sh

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

# onecert hook of the oVirt API, registered by pki.rb (onecert issue --hook)
# and run by 'onecert renew' as oneadmin after the ovirtapi certificate was
# reissued. On USR2 puma restarts in place, with the same PID and listening
# sockets, and loads the new certificate. The service runs as oneadmin, so
# the signal needs no privileges.

pid=$(systemctl show -p MainPID --value opennebula-ovirtapi) || exit 1

# Not running: the certificate is loaded when the service starts
[ "${pid:-0}" -gt 0 ] || exit 0

exec kill -USR2 "$pid"
