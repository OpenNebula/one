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

require 'open3'

# rubocop:disable Style/ClassAndModuleChildren
module OneCfg::Common

    # Installed OpenNebula packages
    module Packages

        # rubocop:disable Style/FormatStringToken
        RPM_QUERY  = "rpm -qa --qf '%{NAME}\\n' 'opennebula*'"
        # rubocop:enable Style/FormatStringToken
        DPKG_QUERY = "dpkg-query -W -f '${Status} ${Package}\\n' 'opennebula*'"
        DPKG_INSTALLED = /^install ok installed /

        # Returns names of installed OpenNebula packages
        #
        # @return [Array] Package names, empty on installation from sources
        def self.installed
            @installed ||= query(RPM_QUERY) +
                           query(DPKG_QUERY).grep(DPKG_INSTALLED)
                                            .map {|l| l.split.last }
        end

        # Checks if any of the packages is installed. Without packages
        # to check or on installation from sources, it's always true.
        #
        # @param packages [Array, nil] Package names
        #
        # @return [Boolean] True if installed
        def self.installed?(packages)
            packages.nil? || installed.empty? || !(packages & installed).empty?
        end

        # Runs package manager query
        #
        # @param cmd [String] Command
        #
        # @return [Array] Output lines, empty on failure
        def self.query(cmd)
            return [] if OneCfg::ONE_LOCATION

            out, _err, rtn = Open3.capture3(cmd)

            rtn.success? ? out.lines.map(&:strip) : []
        end

    end

end
# rubocop:enable Style/ClassAndModuleChildren
