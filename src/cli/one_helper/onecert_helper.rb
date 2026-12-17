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

require 'socket'
require 'ipaddr'
require 'openssl'
require 'open3'
require 'json'
require 'yaml'
require 'fileutils'
require 'base64'

require 'one_helper'
require 'opennebula/pki'

# Helper for the onecert command. Generates service keys and certificate
# requests locally, gets them signed by the zone CA (one.pki.sign) and writes
# key and certificate to PKI_DIR, locally or on a host over ssh (--target).
# onecert knows nothing about the services: the names to certify come from
# the local host and --host, and the caller (a service unit, the backup
# driver) decides when to issue. Renewals are generic: every certificate
# issued on the machine has a record, RENEWAL_DIR/<service>.conf, with its
# extra names and its hook. 'renew' reissues the recorded certificates and
# runs their hook, an executable shipped with the service that makes it load
# the new certificate.
class OneCertHelper

    # Error with the exit code the CLI should return
    class Error < StandardError

        attr_reader :code

        def initialize(message, code = 2)
            super(message)
            @code = code
        end

    end

    ONE_LOCATION = ENV['ONE_LOCATION']

    PKI_DIR = if ONE_LOCATION
                  "#{ONE_LOCATION}/var/pki"
              else
                  '/var/lib/one/pki'
              end

    # Renewal records of the certificates issued on this machine
    RENEWAL_DIR = "#{PKI_DIR}/renewal"

    # Where host certificates (--target) are installed on the hypervisors
    REMOTE_PKI_DIR = '/var/lib/one/pki'

    # Certificates with less remaining validity are reissued
    RENEW_WINDOW = 30 * 24 * 3600

    SSH_OPTS = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15',
                '-o', 'ControlMaster=no', '-o', 'ControlPath=none']

    # @yield returns the API client
    def initialize(&client)
        @client = client
    end

    def pki
        @pki ||= OpenNebula::PKI.new(@client.call)
    rescue StandardError => e
        raise Error.new(e.message, 255)
    end

    # Runs a command, errors carrying an exit code are printed and the code
    # returned
    #
    # @return [Integer] exit code of the block or of the error
    def run
        yield
    rescue Error => e
        STDERR.puts e.message
        e.code
    end

    ########################################################################
    # CA management
    ########################################################################

    # @return [String, nil] CA certificate PEM, nil if there is no CA
    def ca_pem
        rc = pki.ca

        if OpenNebula.is_error?(rc)
            # the API reports every failure with the same error code
            return if rc.message =~ /No CA found/

            raise Error.new(rc.message, 2)
        end

        rc
    end

    # Creates the CA
    #
    # @return [Integer] exit code: 0 created, 1 exists, 2 API error
    def init(key_type, force)
        if ca_pem
            unless force
                STDERR.puts 'A CA already exists, use --force to replace it'
                return 1
            end

            STDERR.puts 'WARNING: replacing the CA invalidates every ' \
                        'certificate issued so far. Every service has to be ' \
                        'reissued (onecert renew) and every client, Veeam ' \
                        'included, has to import the new CA.'

            if STDIN.tty?
                STDERR.print 'Replace the CA? [y/N] '
                answer = STDIN.gets.to_s.strip

                return 1 unless answer.casecmp?('y') || answer.casecmp?('yes')
            end
        end

        rc = pki.init(key_type, force)

        raise Error.new(rc.message, 2) if OpenNebula.is_error?(rc)

        cert = OpenSSL::X509::Certificate.new(rc)

        puts "CA created: #{cert.subject}, #{key_type_str(cert)}, " \
             "valid until #{cert.not_after.strftime('%Y-%m-%d')}"
        puts "Import it into the clients with 'onecert ca'"

        0
    end

    # Prints the CA certificate
    #
    # @return [Integer] exit code: 0, 1 no CA
    def ca
        pem = ca_pem

        if pem.nil?
            STDERR.puts "No CA found, run 'onecert init' first"
            return 1
        end

        puts pem

        0
    end

    ########################################################################
    # Certificate issuance
    ########################################################################

    # Issues the certificate of a service when it is missing, inside the
    # renewal window, does not chain to the current CA or lacks a requested
    # SAN. Concurrent runs for the same certificate are serialized, the
    # later ones find it valid.
    #
    # @param service [String] service name
    # @param options [Hash]
    #   :host - Array of extra names/IPs
    #   :hook - executable run by renew
    #   :target - host
    #   :reload - command run on the target after a change
    #   :force
    # @return [Symbol] :issued or :valid
    def issue(service, options = {})
        target = options[:target]

        check_name(service)
        check_name(target, 'host') if target

        raise Error.new('--hook is for the certificates of this machine, ' \
                        'use --reload with --target', 2) \
            if target && options[:hook]

        where = target ? "#{service}@#{target}" : service

        locked(where) do
            status = issue_locked(service, where, options)

            # the reload of a previous issue may have failed
            remote(target, reload_script(service, options[:reload])) \
                if status == :valid && target && options[:reload]

            status
        end
    end

    def issue_locked(service, where, options)
        target = options[:target]

        if target
            cert_pem, key_pem = remote_cert(target, service)
        else
            cert_pem = read_file(cert_path(service))
            key_pem  = read_file(key_path(service))
        end

        begin
            pem = ca_pem
        rescue Error => e
            # oned is not needed to keep using a certificate
            raise if options[:force] || !usable?(cert_pem, key_pem)

            STDERR.puts "#{where}: cannot check the certificate, keeping " \
                        "the current one: #{e.message}"

            return :valid
        end

        if pem.nil?
            raise Error.new("no CA found, run 'onecert init' first", 1)
        end

        if target
            names, ips = remote_sans(target, options[:host])
        else
            extra = remember(service, options[:host], options[:hook])

            names, ips = local_sans(extra)
        end

        ca = OpenSSL::X509::Certificate.new(pem)

        reason = if options[:force]
                     'forced'
                 else
                     reissue_reason(cert_pem, key_pem, ca, names, ips)
                 end

        return :valid if reason.nil?

        key  = generate_key(ca)
        csr  = build_csr(key, names, ips)

        cert = pki.sign(csr.to_pem, service, target || fqdn)

        raise Error.new("cannot sign the certificate: #{cert.message}", 2) \
            if OpenNebula.is_error?(cert)

        if target
            remote_install(target, service, key.to_pem, cert, options[:reload])
        else
            local_install(service, key.to_pem, cert)
        end

        x509 = OpenSSL::X509::Certificate.new(cert)

        puts "#{where}: issued certificate #{x509.serial} (#{reason}) " \
             "for #{san_list(names, ips).join(', ')}, " \
             "expires #{x509.not_after.strftime('%Y-%m-%d')}"

        :issued
    end

    # Runs the block holding the lock of a certificate
    def locked(name)
        FileUtils.mkdir_p(PKI_DIR, :mode => 0o750)

        lock = File.open("#{PKI_DIR}/.#{name}.lock", File::RDWR | File::CREAT,
                         0o600)
    rescue SystemCallError => e
        raise Error.new("cannot lock the certificate: #{e.message}", 2)
    else
        begin
            lock.flock(File::LOCK_EX)

            yield
        ensure
            lock.close
        end
    end

    # Reissues every certificate recorded on this machine that needs it and
    # runs its hook. A failed hook is run again by the next renew, also when
    # there is nothing to reissue. One line is printed per reissued
    # certificate.
    #
    # @return [Integer] exit code: 0, 1 some renewals or hooks failed
    def renew
        failed = local_services.reject do |service|
            renewed  = attempt(service) { renew_cert(service) }
            reloaded = attempt(service) { run_hook(service) }

            renewed && reloaded
        end

        failed.empty? ? 0 : 1
    end

    # @return [Boolean] result of the block, false on error
    def attempt(service)
        yield
    rescue Error, SystemCallError => e
        STDERR.puts "#{service}: #{e.message}"
        false
    end

    # Reissues a certificate if needed and leaves its hook pending
    def renew_cert(service)
        FileUtils.touch(reload_path(service)) if issue(service) == :issued

        true
    end

    # Runs the hook recorded for a service when it is pending. The services
    # run as the user managing the certificates (oneadmin), so the hook needs
    # no privileges to signal them.
    #
    # @return [Boolean] false when the hook failed, it stays pending
    def run_hook(service)
        return true unless reload_pending?(service)

        hook = record(service)['hook'].to_s

        # run the file itself, never through a shell
        unless hook.empty? || system([hook, hook])
            STDERR.puts "#{service}: hook #{hook} failed, the service does " \
                        'not use the new certificate. The next renew runs it again'

            return false
        end

        FileUtils.rm_f(reload_path(service))

        true
    end

    # Read-only validation of the certificates issued on this machine
    #
    # @return [Integer] exit code: 0 ok, 1 attention needed
    def check(service = nil)
        check_name(service) if service

        services = service ? [service] : local_services

        pem = ca_pem

        if pem.nil?
            STDERR.puts "No CA found, run 'onecert init' first"
            return 1
        end

        if services.empty?
            puts 'No certificates found'
            return 0
        end

        ca = OpenSSL::X509::Certificate.new(pem)

        attention = 0

        services.each do |svc|
            names, ips = local_sans(extra_hosts(svc))

            cert_pem = read_file(cert_path(svc))
            key_pem  = read_file(key_path(svc))

            reason = reissue_reason(cert_pem, key_pem, ca, names, ips)
            reason ||= 'new certificate not loaded by the service' if reload_pending?(svc)

            if reason
                puts "#{svc}: #{reason}"
                attention += 1
            else
                cert = OpenSSL::X509::Certificate.new(cert_pem)
                days = ((cert.not_after - Time.now) / 86_400).floor

                puts "#{svc}: OK, serial #{cert.serial}, expires in " \
                     "#{days} days (#{cert.not_after.strftime('%Y-%m-%d')})"
            end
        end

        attention.zero? ? 0 : 1
    end

    # Issuance log
    #
    # @return [Integer] exit code
    def list(options)
        return list_empty(options) if ca_pem.nil?

        xml = pki.list

        raise Error.new(xml.message, 2) if OpenNebula.is_error?(xml)

        if options[:xml]
            puts xml.to_xml(true)
            return 0
        elsif options[:json]
            puts ::JSON.pretty_generate(xml.to_hash)
            return 0
        elsif options[:yaml]
            puts xml.to_hash.to_yaml(:indent => 4)
            return 0
        end

        created   = Time.at(xml['CA/CREATED'].to_i)
        not_after = Time.at(xml['CA/NOT_AFTER'].to_i)

        CLIHelper.print_header('CA INFORMATION', false)

        [['SUBJECT', xml['CA/SUBJECT']],
         ['KEY TYPE', xml['CA/KEY_TYPE']],
         ['CREATED', created.strftime('%Y-%m-%d %H:%M:%S')],
         ['VALID UNTIL', not_after.strftime('%Y-%m-%d')]].each do |k, v|
            puts "#{k.ljust(15)}: #{v}"
        end
        puts

        CLIHelper.print_header('ISSUED CERTIFICATES', false)

        certs = []

        xml.each('ISSUED/CERTIFICATE') do |c|
            certs << c.to_hash['CERTIFICATE']
        end

        LIST_TABLE.show(certs, options)

        0
    end

    # Output of list when there is no CA yet: an empty document in the
    # machine readable formats, a hint otherwise
    def list_empty(options)
        if options[:xml]
            puts '<PKI></PKI>'
        elsif options[:json]
            puts ::JSON.pretty_generate('PKI' => {})
        elsif options[:yaml]
            puts({ 'PKI' => {} }.to_yaml(:indent => 4))
        else
            puts "No CA found, run 'onecert init' first"
        end

        0
    end

    LIST_TABLE = CLIHelper::ShowTable.new(nil, nil) do
        column :SERIAL, 'Certificate serial number', :size => 6 do |d|
            d['SERIAL']
        end

        column :SERVICE, 'Service', :left, :size => 10 do |d|
            d['SERVICE']
        end

        column :TARGET, 'Host holding the certificate', :left,
               :size => 20, :adjust => true do |d|
            d['TARGET'].to_s.empty? ? '-' : d['TARGET']
        end

        column :EXPIRES, 'Expiration date', :size => 10 do |d|
            Time.at(d['NOT_AFTER'].to_i).strftime('%Y-%m-%d')
        end

        column :DAYS, 'Days left', :size => 5 do |d|
            ((d['NOT_AFTER'].to_i - Time.now.to_i) / 86_400).floor
        end

        column :SANS, 'Subject alternative names', :left, :size => 50 do |d|
            d['SANS']
        end

        default :SERIAL, :SERVICE, :TARGET, :EXPIRES, :DAYS, :SANS
    end

    ########################################################################
    # Certificate files and SANs
    ########################################################################

    # Service and host names end up in file names and in the ssh command
    def check_name(name, kind = 'service')
        return if name =~ /\A[a-zA-Z0-9][a-zA-Z0-9_.-]*\z/

        raise Error.new("invalid #{kind} name '#{name}'", 2)
    end

    def cert_path(service)
        "#{PKI_DIR}/#{service}.crt"
    end

    def key_path(service)
        "#{PKI_DIR}/#{service}.key"
    end

    # Marker of a new certificate the service did not load yet
    def reload_path(service, dir = PKI_DIR)
        "#{dir}/.#{service}.reload"
    end

    def reload_pending?(service)
        File.exist?(reload_path(service))
    end

    def record_path(service)
        "#{RENEWAL_DIR}/#{service}.conf"
    end

    # @return [Hash] renewal record of a certificate issued on this machine,
    #   empty without one:
    #     hosts [Array] extra names and IPs given with --host
    #     hook  [String] executable run by renew after a reissue (--hook)
    def record(service)
        path = record_path(service)
        conf = YAML.safe_load(read_file(path).to_s)

        conf.is_a?(Hash) ? conf : {}
    rescue Psych::Exception => e
        raise Error.new("invalid #{path}: #{e.message}", 2)
    end

    # @return [Array<String>] extra names given with --host when the
    #   certificate was issued
    def extra_hosts(service)
        Array(record(service)['hosts']).map(&:to_s)
    end

    # Records a certificate issued on this machine in
    # RENEWAL_DIR/<service>.conf: its extra names and its hook. renew
    # reissues the recorded certificates with the same SANs and runs their
    # hook. Removing the file stops the renewals.
    #
    # @param service [String]
    # @param hosts [Array, nil] names from --host, nil keeps the stored ones
    # @param hook [String, nil] path from --hook, nil keeps the stored one
    # @return [Array<String>] the extra names
    def remember(service, hosts, hook = nil)
        path = record_path(service)

        hosts = if hosts.nil?
                    extra_hosts(service)
                else
                    Array(hosts).map(&:strip).reject(&:empty?)
                end

        hook = (hook || record(service)['hook']).to_s.strip

        # renew runs from a systemd unit, a relative path means nothing there
        raise Error.new("--hook #{hook} is not an absolute path", 2) \
            unless hook.empty? || hook.start_with?('/')

        conf = { 'hosts' => hosts }
        conf['hook'] = hook unless hook.empty?

        content = "# Renewal record of the #{service} certificate, written by 'onecert issue'\n"
        content << conf.to_yaml

        return hosts if read_file(path) == content

        FileUtils.mkdir_p(RENEWAL_DIR, :mode => 0o750)

        write_atomic(path, content, 0o644)

        hosts
    rescue SystemCallError => e
        raise Error.new("cannot write #{path}: #{e.message}", 2)
    end

    # Certificates issued on this machine, the ones with a record. Host
    # certificates a front-end deployed here (--target) and any other file
    # in PKI_DIR are left alone.
    def local_services
        Dir.glob("#{RENEWAL_DIR}/*.conf").map {|f| File.basename(f, '.conf') }.sort
    end

    # Names and IPs for a local certificate: the FQDN, the short hostname,
    # the --host extras, the addresses the names resolve to and localhost.
    def local_sans(extra)
        names = [fqdn, Socket.gethostname]
        ips   = []

        classify(Array(extra), names, ips)

        names = clean_names(names)

        names.each {|n| ips.concat(resolve(n)) }

        [names + ['localhost'], (ips + ['127.0.0.1']).uniq]
    end

    # Names and IPs for a host certificate: the OpenNebula host name, the
    # --host extras and the addresses they resolve to. Nothing reported by
    # the host is certified.
    def remote_sans(target, extra)
        names = []
        ips   = []

        classify([target], names, ips)
        classify(Array(extra), names, ips)

        names = clean_names(names)

        names.each {|n| ips.concat(resolve(n)) }

        [names + ['localhost'], (ips + ['127.0.0.1']).uniq]
    end

    # Splits a list of entries into names and IP addresses
    def classify(entries, names, ips)
        entries.each do |e|
            e = e.to_s.strip

            next if e.empty? || e == 'nil'

            begin
                ips << IPAddr.new(e).to_s
            rescue IPAddr::Error
                names << e
            end
        end
    end

    def clean_names(names)
        names.map {|n| n.to_s.strip.downcase }
             .reject {|n| n.empty? || n == 'localhost' }
             .uniq
    end

    # @return [Array<String>] addresses of a name in the IPAddr notation,
    #   without the loopback and link-local ones
    def resolve(name)
        Socket.getaddrinfo(name, nil, nil, Socket::SOCK_STREAM)
              .map {|ai| IPAddr.new(ai[3].split('%').first) }
              .reject {|ip| ip.loopback? || ip.link_local? }
              .map(&:to_s)
              .uniq
    rescue SocketError, IPAddr::Error
        []
    end

    def fqdn
        out, status = Open3.capture2('hostname', '-f')

        name = status.success? ? out.strip : ''

        name.empty? ? Socket.gethostname : name
    end

    # Requested SAN list in the OpenSSL notation
    def san_list(names, ips)
        names.map {|n| "DNS:#{n}" } + ips.map {|i| "IP:#{i}" }
    end

    ########################################################################
    # Certificate checks
    ########################################################################

    # @param key_pem [String, nil] key PEM, nil without one. It is the private
    #   key of a local certificate, or the public part of the key of a host
    #   (--target), the private one never leaves it
    #
    # @return [String, nil] why the certificate has to be reissued, nil when
    #   it is valid
    def reissue_reason(cert_pem, key_pem, ca, names, ips)
        return 'no certificate' if cert_pem.nil? || cert_pem.strip.empty?

        begin
            cert = OpenSSL::X509::Certificate.new(cert_pem)
        rescue OpenSSL::X509::CertificateError
            return 'unreadable certificate'
        end

        reason = key_problem(cert, key_pem)

        return reason if reason

        signed = begin
            cert.issuer == ca.subject && cert.verify(ca.public_key)
        rescue OpenSSL::X509::CertificateError, OpenSSL::PKey::PKeyError
            false
        end

        return 'not signed by the current CA' unless signed

        left = cert.not_after - Time.now

        return 'expired' if left <= 0

        return "expires in #{(left / 86_400).floor} days" if left < RENEW_WINDOW

        # Extra SANs in the certificate are fine: a name that does not
        # resolve for a while must not change it
        missing = san_list(names, ips) - cert_sans(cert)

        return "missing #{missing.join(', ')}" unless missing.empty?

        nil
    end

    # @return [String, nil] why the key cannot be used with the certificate
    def key_problem(cert, key_pem)
        return 'no key' if key_pem.nil? || key_pem.strip.empty?

        key = OpenSSL::PKey.read(key_pem)

        match = if key.private?
                    cert.check_private_key(key)
                else
                    cert.public_key.to_pem == key.to_pem
                end

        'key does not match the certificate' unless match
    rescue OpenSSL::PKey::PKeyError
        'unreadable key'
    end

    # @return [Boolean] true for an unexpired certificate with its key
    def usable?(cert_pem, key_pem)
        cert = OpenSSL::X509::Certificate.new(cert_pem.to_s)

        cert.not_after > Time.now && key_problem(cert, key_pem).nil?
    rescue OpenSSL::X509::CertificateError
        false
    end

    # SANs of a certificate in the notation of san_list (DNS:x, IP:y), with
    # the addresses as IPAddr prints them
    def cert_sans(cert)
        ext = cert.extensions.find {|e| e.oid == 'subjectAltName' }

        return [] unless ext

        ext.value.split(',').map(&:strip).map do |san|
            type, value = san.split(':', 2)

            case type
            when 'DNS' then "DNS:#{value.to_s.downcase}"
            when 'IP Address', 'IP' then "IP:#{IPAddr.new(value)}"
            else san
            end
        rescue IPAddr::Error
            san
        end
    end

    ########################################################################
    # Keys, requests and installation
    ########################################################################

    def key_type_str(cert)
        key = cert.public_key

        key.is_a?(OpenSSL::PKey::EC) ? 'ECDSA P-256' : "RSA #{key.n.num_bits}"
    end

    # RSA 3072, or ECDSA P-256 when the CA is EC
    def generate_key(ca)
        if ca.public_key.is_a?(OpenSSL::PKey::EC)
            OpenSSL::PKey::EC.generate('prime256v1')
        else
            OpenSSL::PKey::RSA.new(3072)
        end
    end

    # Request with CN set to the primary name and the SANs as the only
    # requested extension, validity and usage are set by oned.
    def build_csr(key, names, ips)
        csr = OpenSSL::X509::Request.new
        csr.version    = 0
        csr.subject    = OpenSSL::X509::Name.new([['CN', names.first]])
        csr.public_key = key

        ef  = OpenSSL::X509::ExtensionFactory.new
        san = ef.create_extension('subjectAltName', san_list(names, ips).join(','))

        ext_req = OpenSSL::X509::Attribute.new(
            'extReq',
            OpenSSL::ASN1::Set([OpenSSL::ASN1::Sequence([san])])
        )

        csr.add_attribute(ext_req)
        csr.sign(key, OpenSSL::Digest.new('SHA256'))

        csr
    end

    def read_file(path)
        File.exist?(path) ? File.read(path) : nil
    end

    # Writes key and certificate atomically, the key with mode 0600
    def local_install(service, key_pem, cert_pem)
        FileUtils.mkdir_p(PKI_DIR, :mode => 0o750)

        write_atomic(key_path(service), key_pem, 0o600)
        write_atomic(cert_path(service), cert_pem, 0o644)
    rescue SystemCallError => e
        raise Error.new("cannot write the certificate: #{e.message}", 2)
    end

    def write_atomic(path, content, mode)
        tmp = "#{File.dirname(path)}/.#{File.basename(path)}.tmp"

        File.open(tmp, File::WRONLY | File::CREAT | File::TRUNC, mode) do |f|
            f.chmod(mode)
            f.write(content)
            f.fsync
        end

        File.rename(tmp, path)
    ensure
        File.unlink(tmp) if tmp && File.exist?(tmp)
    end

    # Reads the certificate of a host and the public part of its key. An
    # unreadable key is the same as no key, but a host without openssl is an
    # error.
    #
    # @return [Array<String, nil>] certificate and public key, nil without one
    def remote_cert(host, service)
        path = "#{REMOTE_PKI_DIR}/#{service}"

        out = remote(host, <<~EOS)
            set -e
            cat #{path}.crt 2>/dev/null || :
            if [ -e #{path}.key ]; then
                openssl pkey -in #{path}.key -pubout </dev/null || [ $? -ne 127 ]
            fi
        EOS

        ['CERTIFICATE', 'PUBLIC KEY'].map do |type|
            out[/-----BEGIN #{type}-----.*?-----END #{type}-----\n/m]
        end
    end

    # Runs the reload command on the host if it is pending. It stays pending,
    # and the script (set -e) fails, when the command fails.
    def reload_script(service, reload)
        marker = reload_path(service, REMOTE_PKI_DIR)

        <<~EOS
            set -e
            if [ -e #{marker} ]; then
                ( #{reload} ) </dev/null >&2
                rm -f #{marker}
            fi
        EOS
    end

    # Copies key and certificate to the host and runs the reload command
    # there, if any
    def remote_install(host, service, key_pem, cert_pem, reload = nil)
        dir = REMOTE_PKI_DIR

        mark_reload = "touch #{reload_path(service, dir)}" if reload

        script = <<~EOS
            set -e
            umask 077
            mkdir -p #{dir}
            chmod 750 #{dir}
            base64 -d > #{dir}/.#{service}.key.tmp <<'ONECERT_EOF'
            #{Base64.strict_encode64(key_pem)}
            ONECERT_EOF
            base64 -d > #{dir}/.#{service}.crt.tmp <<'ONECERT_EOF'
            #{Base64.strict_encode64(cert_pem)}
            ONECERT_EOF
            chmod 600 #{dir}/.#{service}.key.tmp
            chmod 644 #{dir}/.#{service}.crt.tmp
            #{mark_reload}
            mv -f #{dir}/.#{service}.key.tmp #{dir}/#{service}.key
            mv -f #{dir}/.#{service}.crt.tmp #{dir}/#{service}.crt
            #{reload_script(service, reload) if reload}
        EOS

        remote(host, script)
    end

    # Runs a script on a host through ssh as the current user
    def remote(host, script)
        cmd = ['ssh'] + SSH_OPTS + [host, 'bash', '-s']

        out, err, status = Open3.capture3(*cmd, :stdin_data => script)

        unless status.success?
            raise Error.new("command on #{host} failed " \
                            "(exit #{status.exitstatus}): #{err.strip}", 2)
        end

        STDERR.puts err unless err.strip.empty?

        out
    end

end
