#!/bin/bash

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

HID=$2

STDIN=`cat -`

CLIENT_PID_FILE=/tmp/one-monitord-$HID.pid

(
[ -f "$CLIENT_PID_FILE" ] || exit 0
running_pid=$(<"$CLIENT_PID_FILE") || exit 0
[[ $running_pid =~ ^[1-9][0-9]*$ ]] || exit 0

# Between fork and exec a probe still has the client's command line.
# Exclude both the active client and its children from duplicate cleanup.
# Match the PID file's host ID even when a later test reuses it with a new name.
# Expected columns: PID PPID ruby /path/monitord-client.rb dummy HID HNAME
ps -ww -eo pid=,ppid=,args= | awk -v active="$running_pid" -v hid="$HID" '
    $1 != active && $2 != active && NF == 7 &&
    $4 ~ /\/monitord-client\.rb$/ && $5 == "dummy" && $6 == hid {
        print $1
    }
' | while read -r pid; do
    kill "$pid" || echo "Could not stop duplicate monitor client $pid" >&2
done

oned=`ps auxwww | grep oned | grep -v grep | wc -l`

if [ ${oned} -eq 0 ]; then
    kill "$running_pid"
fi

) > /dev/null

