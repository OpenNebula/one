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

# Issues the TLS certificate of the oVirt API from the zone CA through
# onecert, run before the service starts (ExecStartPre of
# opennebula-ovirtapi.service).
#
# It maps the ovirtapi configuration to 'onecert issue ovirtapi': the pki
# section of ovirtapi-server.yml (managed, hostname, cert, key), the names
# Veeam connects to (app.public_ip) and the oned endpoint (app.one_xmlrpc).
# onecert records the names and the hook (pki_hook.sh), so the daily
# 'onecert renew' of opennebula-pki.timer reissues the certificate without
# this script and then runs the hook to make puma load it. The renewal finds
# oned as any other CLI command, on a node without oned the endpoint has to
# be in /var/lib/one/.one/one_endpoint.
#
# An unexpired certificate is kept when oned cannot be reached, the service
# starts with it.
#
# Exit codes: 0 done or nothing to do, 1 no CA, 2 error

require 'yaml'

ONE_LOCATION = ENV['ONE_LOCATION']

if ONE_LOCATION
    CONFIG_FILE = "#{ONE_LOCATION}/etc/ovirtapi-server.yml"
    ONECERT     = "#{ONE_LOCATION}/bin/onecert"
    PKI_DIR     = "#{ONE_LOCATION}/var/pki"
else
    CONFIG_FILE = '/etc/one/ovirtapi-server.yml'
    ONECERT     = '/usr/bin/onecert'
    PKI_DIR     = '/var/lib/one/pki'
end

SERVICE = 'ovirtapi'

# @return [Hash] configuration of the oVirt API
def load_config
    YAML.load_file(CONFIG_FILE) || {}
rescue StandardError => e
    STDERR.puts "Cannot read #{CONFIG_FILE}: #{e.message}"
    exit 2
end

# The certificate is managed by onecert when pki.managed is not false and
# cert and key are the files onecert writes. Any other path means a
# certificate brought by the operator.
def managed?(pki)
    return false if pki['managed'] == false

    cert = pki['cert'].to_s
    key  = pki['key'].to_s

    ['', "#{PKI_DIR}/#{SERVICE}.crt", "/var/lib/one/pki/#{SERVICE}.crt"].include?(cert) &&
        ['', "#{PKI_DIR}/#{SERVICE}.key", "/var/lib/one/pki/#{SERVICE}.key"].include?(key)
end

# Names Veeam connects to: pki.hostname (FQDN, HA virtual IP or name) and
# app.public_ip. onecert adds the local FQDN, hostname and localhost itself.
def hosts(conf)
    names = Array(conf.dig('pki', 'hostname')).map(&:to_s)

    public_ip = conf.dig('app', 'public_ip').to_s
    names << public_ip unless public_ip == 'nil'

    names.map(&:strip).reject(&:empty?).uniq
end

# oned endpoint ovirtapi is configured with
def endpoint(conf)
    host = conf.dig('app', 'one_xmlrpc').to_s
    port = conf.dig('app', 'endpoint_port') || 2633

    return if host.empty?

    "http://#{host}:#{port}/RPC2"
end

conf = load_config

unless managed?(conf['pki'] || {})
    # Stop daily renewals without touching the certificate or private key.
    ["#{PKI_DIR}/renewal/#{SERVICE}.conf", "#{PKI_DIR}/.#{SERVICE}.reload"].each do |path|
        File.unlink(path)
    rescue Errno::ENOENT
        next
    rescue SystemCallError => e
        STDERR.puts "Cannot stop renewal of #{SERVICE}: #{e.message}"
        exit 2
    end

    puts "#{SERVICE}: certificate not managed by onecert"
    exit 0
end

# --host is always given, an empty list forgets the names of a previous run
cmd = [ONECERT, 'issue', SERVICE, '--host', hosts(conf).join(','),
       '--hook', File.join(__dir__, 'pki_hook.sh')]

env = {}
env['ONE_XMLRPC'] = endpoint(conf) if !ENV['ONE_XMLRPC'] && endpoint(conf)

exec(env, *cmd)
