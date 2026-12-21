#!/usr/bin/env ruby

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

require 'load_opennebula_paths'
require_relative 'onebex'

case ARGV.shift
when 'reload'
    TransferManager::OneBEX.reload
when 'start'
    Signal.trap('TERM') { exit 0 }
    Signal.trap('INT')  { exit 0 }

    begin
        TransferManager::OneBEX.start(
            :vm_id      => ARGV[0],
            :ds_id      => ARGV[1],
            :backup_dir => ARGV[2]
        )
    rescue Errno::EPIPE, IOError
        exit 0
    end
when 'write_exports'
    TransferManager::OneBEX.write_exports(
        ARGV[0],
        ARGV[1],
        JSON.parse(ARGV[2])
    )
else
    abort 'Unknown OneBEX operation'
end
