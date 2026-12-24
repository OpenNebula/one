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

# This class provides basic helper functions to parse OpenNebula information
# and generate restic commands

require 'json'
require 'pathname'
require 'rexml/document'

require 'CommandManager'

require_relative '../../tm/lib/tm_action'

# This class abstracts the interface with a Restic repo
class Restic

    attr_reader :doc, :path, :repo_type, :sftp, :tmp_dir, :sparsify, :user

    RESTIC_BIN_PATHS = {
        :frontend => "#{ENV['ONE_LOCATION']&.then {|p| "#{p}/var" } || '/var/lib/one'}" \
                     '/remotes/datastore/restic/restic',
        :hypervisor => '/var/lib/one-remotes/datastore/restic/restic'
    }.freeze

    class << self

        def new(action, opts = {})
            return super unless self == Restic

            begin
                prefix = opts[:prefix] || ''
                doc    = REXML::Document.new(action).root
                value  = doc.elements["#{prefix}TEMPLATE/RESTIC_BACKEND"]&.text || 'SFTP'

                klass = case value.upcase
                        when 'SFTP'
                            Restic::SFTP
                        when 'S3'
                            Restic::S3
                        else
                            raise StandardError, "Unknown RESTIC_BACKEND: #{value}"
                        end

                klass.new(action, opts)
            rescue StandardError => e
                raise StandardError, "Wrong restic datastore configuration: #{e.message}"
            end
        end

    end

    def self.mk_repo_id(backupjob_id)
        "job_#{backupjob_id}"
    end

    def initialize(action, opts = {})
        @options = {
            :create_repo => false,
            :host_type   => :frontend,
            :prefix      => '',
            :repo_id     => nil,
            :repo_type   => :sftp
        }.merge!(opts)

        @doc    = REXML::Document.new(action).root
        @prefix = @options[:prefix]

        @default_rhost = nil

        @host_type = @options[:host_type]
        @repo_type = @options[:repo_type]

        @ds_id = @doc.elements["#{@prefix}ID"].text

        if @options[:repo_id].nil?
            img_bj = @doc.elements['IMAGE/TEMPLATE/BACKUP_JOB_ID']&.text
            img_bj ||= @doc.elements['IMAGE/BACKUP_JOB_ID']&.text

            vm_id  = @doc.elements['IMAGE/VMS/ID']&.text
            path   = @doc.elements['IMAGE/PATH']&.text

            if img_bj
                @repo_id = Restic.mk_repo_id(img_bj)
            elsif vm_id
                @repo_id = vm_id.to_i
            elsif path
                @repo_id = path.match('/(\d+)/backup/[^/]+$') {|m| m[1].to_i }
            else
                @repo_id = nil
            end
        else
            @repo_id = @options[:repo_id]
        end

        @restic_bin = RESTIC_BIN_PATHS[@host_type]

        passwd_s = @doc.elements["#{@prefix}TEMPLATE/RESTIC_PASSWORD"]
        @passwd  = passwd_s.text.sub(/\A['"](.*)['"]\z/, '\1')

        @bwlimit = safe_get("#{@prefix}TEMPLATE/RESTIC_BWLIMIT", -1)
        @maxproc = Integer(safe_get("#{@prefix}TEMPLATE/RESTIC_MAXPROC", -1))

        comp_s = safe_get("#{@prefix}TEMPLATE/RESTIC_COMPRESSION", 'auto')
        @comp  = comp_s.downcase
        @comp  = 'auto' unless ['auto', 'off', 'max'].include?(comp_s)

        conn_s = safe_get("#{@prefix}TEMPLATE/RESTIC_CONNECTIONS", 5)
        @conns = Integer(conn_s)

        @tmp_dir = safe_get("#{@prefix}TEMPLATE/RESTIC_TMP_DIR", '/var/tmp')

        sparsify_s = safe_get("#{@prefix}TEMPLATE/RESTIC_SPARSIFY", 'no')
        @sparsify  = sparsify_s.downcase == 'yes'

        # By default we perform aggressive pruning.

        # --max-repack-size size if set limits the total size of files to repack.
        @max_repack = safe_get("#{@prefix}TEMPLATE/RESTIC_PRUNE_MAX_REPACK", nil)

        raise StandardError, 'Invalid value for RESTIC_PRUNE_MAX_REPACK' \
            unless @max_repack.nil? || @max_repack.match(/^\d+[kKmMgGtT]?$/)

        # --max-unused limit allow unused data up to the specified limit within the repository.
        # If you want to minimize the space used by your repository, pass 0 to this option.
        @max_unused = safe_get("#{@prefix}TEMPLATE/RESTIC_PRUNE_MAX_UNUSED", '0')

        raise StandardError, 'Invalid value for RESTIC_PRUNE_MAX_UNUSED' \
            unless @max_unused.nil? || @max_unused.match(/^\d+[kKmMgGtT%]?$|^unlimited$/)
    rescue StandardError => e
        raise StandardError, "Wrong restic datastore configuration: #{e.message}"
    end

    def restic(cmd, opts = {})
        # A prune can hold the repository lock when a backup starts
        opts['retry-lock'] ||= '5m' if cmd.match?(/\A(?:stats|backup)(?:\s|\z)/)

        if @bwlimit != -1
            opts['limit-upload']   = @bwlimit
            opts['limit-download'] = @bwlimit
        end

        backend_options(cmd, opts)

        # Add connectins and compression options if different from defaults
        if cmd.match(/^backup|^restore|^dump/) && (@comp != 'auto')
            opts['compression'] = @comp
        end

        %("$RESTIC_BIN" #{opts_to_str(opts)} '--repo=#{@repo}' #{cmd})
    end

    def resticenv_sh(restic_bin = @restic_bin)
        env = []
        env << %(export RESTIC_BIN="#{restic_bin}")
        env << %(export RESTIC_PASSWORD='#{@passwd}')
        env << %(export GOMAXPROCS="#{@maxproc}") unless @maxproc == -1
        env.concat(backend_env_sh)

        env.join("\n")
    end

    def resticenv_rb(restic_bin = @restic_bin)
        ENV['RESTIC_BIN']      = restic_bin
        ENV['RESTIC_PASSWORD'] = @passwd
        ENV['GOMAXPROCS']      = @maxproc.to_s unless @maxproc == -1
        backend_env_rb
    end

    def [](xpath)
        @doc.elements[xpath].text
    end

    def confinement_env
        ['SSH_AUTH_SOCK', 'RESTIC_BIN', 'RESTIC_PASSWORD', 'GOMAXPROCS']
    end

    def repo_command(_name, _script, _opts = {})
        raise StandardError, 'Unknown Restic backend'
    end

    def downloader_commands(_tmp_path, _tmp_dir)
        raise StandardError, 'Unknown Restic backend'
    end

    def monitor_stats(_opts = {})
        raise StandardError, 'Unknown Restic backend'
    end

    # Ensures that an instance of Restic repo is created for a VM.
    #
    # @return [nil]
    def create_repo_if_not_exists
        script = <<~EOS
            set -e -o pipefail; shopt -qs failglob
            #{resticenv_sh(RESTIC_BIN_PATHS[:frontend])}
            #{restic('stats')} || {
                rc=$?
                [[ $rc -eq 10 ]] || exit "$rc"
                #{restic('init')}
            }
        EOS

        rc = LocalCommand.run '/bin/bash -s', nil, script

        raise StandardError, rc.stderr if rc.code != 0
    end

    # Gets (from Restic) full metadata of a specific snapshot.
    #
    # @param snap [String] Restic snapshot ID (short)
    #
    # @param rhost [String] hostname/IP of a node to run restic commands on
    #
    # @return [Hash] data struct containing snapshot's details
    def query_snapshot(snap, rhost = nil)
        rhost = resolve_rhost(rhost)

        script = <<~EOS
            set -e -o pipefail; shopt -qs failglob
            #{resticenv_sh}
            #{restic("snapshots '#{snap}'", 'no-lock' => nil, 'json' => nil)} | jq --slurp .
        EOS

        rc = run_action 'query_snapshot', script, rhost

        raise StandardError, rc.stderr if rc.code != 0

        snapshots = JSON.parse rc.stdout
        snapshots.flatten!

        raise StandardError, "No such snapshot: #{snap}" if snapshots.empty?

        snapshots[0]
    end

    # Pulls (from Restic) qcow2 images across all snapshots for a specifc VM disk.
    #
    # @param snaps [Array] list of Restic snapshot IDs (short)
    #
    # @param index [String, Integer] VM index of a disk
    #
    # @param rhost [String] hostname/IP of a node to run restic commands on
    #
    # @param wdir [String, nil] directory to pull artifacts into (optional)
    #
    # @return [Hash] data structure containing all discovered paths
    def pull_chain(snaps, index, rhost = nil, wdir = nil)
        rhost = resolve_rhost(rhost)

        paths = parse_paths(snaps, rhost, /^disk\.#{index}\./)
        pull_disks(paths[:disks], rhost, wdir)
        paths
    end

    # Reads (in Restic) a single non-disk document in a specifc snapshot.
    #
    # @param snap [String] Restic snapshot ID (short)
    #
    # @param path_filter [Regexp] expression to match document's basename
    #
    # @param rhost [String] hostname/IP of a node to run restic commands on
    #
    # @return [Hash, Hash] document contents and data struct containing all discovered paths
    def read_document(snap, path_filter, rhost = nil)
        rhost = resolve_rhost(rhost)

        paths    = parse_paths([snap], rhost)
        document = read_other(snap, paths[:other], rhost, path_filter)
        [document, paths]
    end

    # Pulls (from Restic) a complete set of VM disks and the latest non-disk documents.
    #
    # @param snaps [Array] list of Restic snapshot IDs (short)
    #
    # @param rhost [String] hostname/IP of a node to run restic commands on
    #
    # @param wdir [String, nil] directory to pull artifacts into (optional)
    #
    # @return [Hash] data structure containing all discovered paths
    def pull_snapshots(snaps, rhost = nil, wdir = nil)
        rhost = resolve_rhost(rhost)

        paths = parse_paths(snaps, rhost)
        pull_disks(paths[:disks], rhost, wdir)
        pull_other(snaps.last, paths[:other], rhost, wdir)
        paths
    end

    # Drops (from Restic) a set of snapshots. Prune is executed always,
    # but by default nothing should be pruned (performance optimization).
    #
    # @param snaps [Array] list of Restic snapshot IDs (short)
    #
    # @param rhost [String] hostname/IP of a node to run restic commands on
    #
    # @return [nil]
    def remove_snapshots(snaps, rhost = nil, opts = {})
        rhost = resolve_rhost(rhost)

        options = {
            :retries => 60,
            :delay   => 5 # seconds
        }.merge!(opts)

        args = {}
        args['prune']           = nil # always prune
        args['max-repack-size'] = @max_repack unless @max_repack.nil?
        args['max-unused']      = @max_unused unless @max_unused.nil?

        forget_cmd = restic "forget #{snaps.join(' ')}", args

        script = <<~EOS
            set -e -o pipefail; shopt -qs failglob
            #{resticenv_sh}
            #{forget_cmd}
        EOS

        # Users can trigger multiple concurrent backup image removals
        # (for a single VM). We wait here in a retry loop, because
        # forget/prune operations lock Restic exclusively.

        rc = run_with_lock_retry 'remove_snapshots', script, rhost, options

        raise StandardError, "Unable to remove snapshots: #{rc.stdout} #{rc.stderr}" \
            if rc.code != 0
    end

    private

    # Runs shell script locally or remotely depending on the :host_type.
    #
    # @param name [String] name of the action (arbitrary)
    #
    # @param script [String] multiline shell script (BASH)
    #
    # @param rhost [String] hostname/IP of a node to run restic commands on
    #
    # @return [Object] RC struct
    def run_action(name, script, rhost = nil)
        rhost = resolve_rhost(rhost)

        case @host_type
        when :frontend
            # NOTE: The rhost param is ignored when running on a FE.
            LocalCommand.run '/bin/bash -s', nil, script
        when :hypervisor
            host = if @repo_type == :local
                       "#{@user}@#{rhost}"
                   else
                       rhost
                   end
            TransferManager::Action.ssh name,
                                        :err_msg  => 'Restic action failed',
                                        :host     => host,
                                        :forward  => true,
                                        :cmds     => script,
                                        :nostdout => false,
                                        :nostderr => false
        end
    end

    # Runs a restic action with retry on exit code 11 (locked repository).
    #
    # @param name [String] name of the action (arbitrary)
    #
    # @param script [String] multiline shell script (BASH)
    #
    # @param rhost [String] hostname/IP of a node to run restic commands on
    #
    # @param opts [Hash] :retries (default 60), :delay in seconds (default 5)
    #
    # @return [Object] RC struct
    def run_with_lock_retry(name, script, rhost, opts = {})
        options = {
            :retries => 60,
            :delay   => 5
        }.merge!(opts)

        options[:retries] = options[:retries].to_i
        options[:delay]   = options[:delay].to_i

        rc = nil
        options[:retries].times do
            rc = run_action name, script, rhost
            break unless rc.code == 11

            sleep options[:delay]
        end

        rc
    end

    # Queries Restic for a complete list of file paths contained in
    # all requested snapshots.
    #
    # @param snaps [Array] list of Restic snapshot IDs (short)
    #
    # @param rhost [String] hostname/IP of a node to run restic commands on
    #
    # @param path_filter [Regexp] expression to match disk basenames
    #
    # @return [Hash] data struct, where all paths are grouped by the VM disk's index
    #                and/or by the Restic's snapshot ID (short).
    def parse_paths(snaps, rhost, path_filter = /^disk\.[0-9]+/)
        # NOTE: This simple API call works, because we deliberately put
        # specific files into Restic snapshots (instead of whole directories).

        script = [<<~EOS]
            set -e -o pipefail; shopt -qs failglob
            #{resticenv_sh}
        EOS

        snaps_quoted = snaps.map {|s| "'#{s}'" }

        script << restic("snapshots #{snaps_quoted.join(' ')}", 'no-lock' => nil,
                                                                'json'    => nil)

        rc = run_action 'parse_paths', script.join("\n"), rhost

        raise StandardError, rc.stderr if rc.code != 0

        items = JSON.parse rc.stdout

        disks_by_snap = {}
        other_by_snap = {}
        items.each do |item|
            snap = item['short_id']
            item['paths'].each do |path|
                name = Pathname.new(path).basename.to_s
                if name.match?(path_filter)
                    (disks_by_snap[snap] ||= []) << path
                else
                    (other_by_snap[snap] ||= []) << path
                end
            end
        end

        disks_by_index = {}
        disks_by_snap.values.flatten.each do |path|
            name   = Pathname.new(path).basename.to_s
            tokens = name.split('.')
            (disks_by_index[tokens[1]] ||= []) << path
        end

        raise StandardError, 'Backup does not contain any disks' \
            if disks_by_snap.empty? || disks_by_index.empty?

        {
            :disks => {
                :by_snap  => disks_by_snap,
                :by_index => disks_by_index,
                :uniq     => disks_by_index.values.flatten.uniq
            },
            :other => {
                :by_snap => other_by_snap,
                :uniq    => other_by_snap.values.flatten.uniq
            }
        }
    end

    # Pulls (from Restic) all VM disks specified in the "paths" data struct.
    #
    # @param disks [Hash] sub-hash of the "paths" data struct (paths[:disks])
    #
    # @param rhost [String] hostname/IP of a node to run restic commands on
    #
    # @param wdir [String, nil] directory to pull artifacts into (optional)
    #
    # @return [nil]
    def pull_disks(disks, rhost, wdir = nil, opts = {})
        options = {
            :retries => 60,
            :delay   => 15 # seconds
        }.merge!(opts)

        script = [<<~EOS]
            set -e -o pipefail; shopt -qs failglob
            #{resticenv_sh}
        EOS

        disks[:by_snap].each do |snap, disk_paths|
            disk_paths.each do |path|
                wdir = File.dirname(path) if wdir.nil?
                file = File.basename(path)

                rcmd = restic("dump '#{snap}' '#{path}'", 'quiet' => nil)

                script << "install -d '#{wdir}/'"
                script << "#{rcmd} > '#{wdir}/#{file}'"
            end
        end

        rc = run_with_lock_retry 'pull_disks', script.join("\n"), rhost, options

        raise StandardError, "Unable to pull disks: #{rc.stderr}" if rc.code != 0
    end

    # Pulls (from Restic) all non-disk documents for a specific snapshot.
    #
    # @param snap [String] Restic snapshot ID (short)
    #
    # @param other [Hash] sub-hash of the "paths" data struct (paths[:other])
    #
    # @param rhost [String] hostname/IP of a node to run restic commands on
    #
    # @param wdir [String, nil] directory to pull artifacts into (optional)
    #
    # @return [nil]
    def pull_other(snap, other, rhost, wdir = nil, opts = {})
        options = {
            :retries => 60,
            :delay   => 15 # seconds
        }.merge!(opts)

        script = [<<~EOS]
            set -e -o pipefail; shopt -qs failglob
            #{resticenv_sh}
        EOS

        other[:by_snap][snap].each do |path|
            wdir = File.dirname(path) if wdir.nil?
            file = File.basename(path)
            script << "install -d '#{wdir}/'"
            script << "#{restic("dump '#{snap}' '#{path}'", 'quiet' => nil)} > '#{wdir}/#{file}'"
        end

        rc = run_with_lock_retry 'pull_other', script.join("\n"), rhost, options

        raise StandardError, "Unable to pull files (non-disk): #{rc.stderr}" \
            if rc.code != 0
    end

    # Reads (in Restic) a single non-disk document in a specific snapshot.
    #
    # @param snap [String] Restic snapshot ID (short)
    #
    # @param other [Hash] sub-hash of the "paths" data struct (paths[:other])
    #
    # @param rhost [String] hostname/IP of a node to run restic commands on
    #
    # @param path_filter [Regexp] expression to match document's basename
    #
    # @return [String] document's payload (raw)
    def read_other(snap, other, rhost, path_filter)
        path = other[:by_snap][snap].find do |p|
            path_filter.match? File.basename(p)
        end

        return if path.nil?

        script = <<~EOS
            set -e -o pipefail; shopt -qs failglob
            #{resticenv_sh}
            #{restic("dump '#{snap}' '#{path}'", 'quiet' => nil)}
        EOS

        rc = run_with_lock_retry 'read_other', script, rhost

        raise StandardError, "Unable to read document (non-disk): #{rc.stderr}" \
            if rc.code != 0

        rc.stdout
    end

    def safe_get(name, default)
        @doc.elements[name].text
    rescue StandardError
        default
    end

    def resolve_rhost(rhost)
        rhost.nil? ? @default_rhost : rhost
    end

    def backend_options(_cmd, _opts); end

    def backend_env_sh
        []
    end

    def backend_env_rb; end

    def opts_to_str(opts = {})
        opt_values = opts.to_a.flat_map do |key, value|
            if value.is_a?(Array)
                value.map {|v| [key, v] }
            else
                [[key, value]]
            end
        end

        opt_values.map do |kv|
            "'--#{kv.compact.join('=').delete(%("'))}'" # paranoid about shell injection
        end.join(' ')
    end

end

class Restic

    # Restic SFTP backend.
    class SFTP < Restic

        DOWNLOAD_SSH_OPTS = '-q -o ControlMaster=no -o ControlPath=none -o ForwardAgent=yes'

        def initialize(action, opts = {})
            super

            @host_type = :hypervisor if @host_type == :auto
            @repo_type = if @repo_type == :auto && @host_type == :frontend
                             :sftp
                         elsif @repo_type == :auto
                             :local
                         else
                             @repo_type
                         end

            @restic_bin = RESTIC_BIN_PATHS[@host_type]

            @user = safe_get("#{@prefix}TEMPLATE/RESTIC_SFTP_USER", 'oneadmin')
            @sftp = @doc.elements["#{@prefix}TEMPLATE/RESTIC_SFTP_SERVER"].text
            base  = @doc.elements["#{@prefix}BASE_PATH"].text

            @default_rhost = @sftp

            @path = if @repo_id.nil?
                        Pathname.new(base).cleanpath.to_s
                    else
                        Pathname.new("#{base}/#{@repo_id}").cleanpath.to_s
                    end

            @repo = case @repo_type
                    when :sftp
                        "sftp:#{@user}@#{@sftp}:#{@path}"
                    when :local
                        @path
                    else
                        raise StandardError, 'Unknown Restic repo type'
                    end

            create_repo_if_not_exists if @options[:create_repo] && @repo_id
        end

        def repo_command(name, script, opts = {})
            TransferManager::Action.ssh name,
                                        :err_msg  => 'Restic repository command failed',
                                        :host     => "#{@user}@#{@sftp}",
                                        :forward  => true,
                                        :cmds     => script,
                                        :nostdout => opts.fetch(:nostdout, false),
                                        :nostderr => opts.fetch(:nostderr, false)
        end

        def downloader_commands(tmp_path, tmp_dir)
            [
                "ssh #{DOWNLOAD_SSH_OPTS} '#{@user}@#{@sftp}' cat '#{tmp_path}'",
                "ssh #{DOWNLOAD_SSH_OPTS} '#{@user}@#{@sftp}' rm -rf '#{tmp_dir}/'"
            ]
        end

        def monitor_stats(opts = {})
            one_version = File.open(opts[:version_file], &:gets).strip

            script = <<~EOS
                set -e -o pipefail; shopt -qs failglob

                mkdir -p '#{@path}/'

                # Check if the correct restic binary is available.
                [[ -x /var/lib/one-remotes/datastore/restic/restic ]] && \
                [[ -f /var/lib/one-remotes/VERSION ]] && \
                [[ '#{one_version}' = $(head -1 /var/lib/one-remotes/VERSION) ]] && \
                echo true || echo false

                # Collect filesystem stats.
                df -PBM '#{@path}/' | tail -1
            EOS

            rc = SSHCommand.run '/bin/bash -s',
                                "#{@user}@#{@sftp}",
                                nil,
                                script,
                                nil

            raise StandardError, "Error parsing repo stats: #{rc.stderr}" \
                if rc.code != 0

            stdout_lines = rc.stdout.lines

            raise StandardError, "Error parsing repo stats: #{rc.stdout}" \
                if stdout_lines.size < 2

            restic_found = stdout_lines[-2].strip
            stats        = stdout_lines[-1].split

            raise StandardError, "Error parsing repo stats: #{rc.stdout}" \
                if stats.size < 4

            if restic_found == 'false'
                sync_manager = HostSyncManager.new
                rc = sync_manager.update_remotes "#{@user}@#{@sftp}",
                                                 nil,
                                                 :rsync,
                                                 ['VERSION', 'datastore/restic/restic']

                raise StandardError, 'Unable to sync the restic binary to ' \
                    "the backup server '#{@sftp}': /var/lib/one-remotes " \
                    "must exist on it and be owned by '#{@user}'" \
                    if rc != 0
            end

            {
                :used_mb  => stats[2],
                :total_mb => stats[1],
                :free_mb  => stats[3]
            }
        end

        private

        def backend_options(cmd, opts)
            return unless cmd.match(/^backup|^restore|^dump/)

            opts['option'] = "sftp.connections=#{@conns}" if @conns != 5
        end

    end

end

class Restic

    # Restic S3 backend.
    class S3 < Restic

        def initialize(action, opts = {})
            super

            @host_type  = :frontend if @host_type == :auto
            @repo_type  = :s3

            @restic_bin = RESTIC_BIN_PATHS[@host_type]

            @s3_key    = safe_get("#{@prefix}TEMPLATE/RESTIC_S3_ACCESS_KEY_ID", nil)
            @s3_secret = safe_get("#{@prefix}TEMPLATE/RESTIC_S3_SECRET_ACCESS_KEY", nil)
            @s3_region = safe_get("#{@prefix}TEMPLATE/RESTIC_S3_REGION", 'us-east-1')
            @s3_bucket = safe_get("#{@prefix}TEMPLATE/RESTIC_S3_BUCKET", nil)

            @s3_endpoint = safe_get(
                "#{@prefix}TEMPLATE/RESTIC_S3_ENDPOINT",
                's3.amazonaws.com'
            ).sub(%r{/*\z}, '')

            @s3_force_path = safe_get(
                "#{@prefix}TEMPLATE/RESTIC_S3_FORCE_PATH_STYLE",
                'no'
            ).downcase == 'yes'

            @s3_cacert       = safe_get("#{@prefix}TEMPLATE/RESTIC_S3_CACERT", nil)
            @s3_insecure_tls = safe_get(
                "#{@prefix}TEMPLATE/RESTIC_S3_INSECURE_TLS",
                'no'
            ).downcase == 'yes'

            raise StandardError, 'Missing RESTIC_S3_ACCESS_KEY_ID' if @s3_key.nil?
            raise StandardError, 'Missing RESTIC_S3_SECRET_ACCESS_KEY' if @s3_secret.nil?
            raise StandardError, 'Missing RESTIC_S3_BUCKET' if @s3_bucket.nil?

            @path = @repo_id.to_s

            @repo = if @s3_endpoint.start_with?('s3:')
                        [@s3_endpoint, @s3_bucket, @path].reject(&:empty?).join('/')
                    else
                        ["s3:#{@s3_endpoint}", @s3_bucket, @path].reject(&:empty?).join('/')
                    end

            create_repo_if_not_exists if @options[:create_repo] && @repo_id
        end

        def confinement_env
            super + [
                'AWS_ACCESS_KEY_ID',
                'AWS_SECRET_ACCESS_KEY',
                'AWS_DEFAULT_REGION',
                'AWS_REGION'
            ]
        end

        def repo_command(_name, script, _opts = {})
            LocalCommand.run '/bin/bash -s', nil, script
        end

        def downloader_commands(tmp_path, tmp_dir)
            [
                "cat '#{tmp_path}'",
                "rm -rf '#{tmp_dir}/'"
            ]
        end

        def monitor_stats(opts = {})
            ipool = OpenNebula::ImagePool.new(OpenNebula::Client.new)
            rc    = ipool.info_all

            raise StandardError, rc.message if OpenNebula.is_error?(rc)

            used_mb  = ipool.inject(0) do |sum, image|
                next sum unless image['DATASTORE_ID'].to_i == opts[:ds_id].to_i
                next sum unless image['TYPE'].to_i == 6 # BACKUP

                sum + image['SIZE'].to_i
            end

            total_mb = safe_get("#{@prefix}TEMPLATE/TOTAL_MB", 1048576).to_i
            free_mb  = [total_mb - used_mb, 0].max

            {
                :used_mb  => used_mb,
                :total_mb => total_mb,
                :free_mb  => free_mb
            }
        end

        private

        def backend_options(_cmd, opts)
            options = []
            options << 's3.bucket-lookup=path' if @s3_force_path
            opts['option'] = [opts['option'], *options].compact unless options.empty?
            opts['cacert'] = @s3_cacert unless @s3_cacert.nil? || @s3_cacert.empty?
            opts['insecure-tls'] = nil if @s3_insecure_tls
        end

        def backend_env_sh
            [
                %(export AWS_ACCESS_KEY_ID='#{@s3_key}'),
                %(export AWS_SECRET_ACCESS_KEY='#{@s3_secret}'),
                %(export AWS_DEFAULT_REGION='#{@s3_region}'),
                %(export AWS_REGION='#{@s3_region}')
            ]
        end

        def backend_env_rb
            ENV['AWS_ACCESS_KEY_ID']     = @s3_key
            ENV['AWS_SECRET_ACCESS_KEY'] = @s3_secret
            ENV['AWS_DEFAULT_REGION']    = @s3_region
            ENV['AWS_REGION']            = @s3_region
        end

    end

end
