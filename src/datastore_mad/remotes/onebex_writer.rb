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

ONE_LOCATION = ENV['ONE_LOCATION'] unless defined?(ONE_LOCATION)

if !ONE_LOCATION
    RUBY_LIB_LOCATION ||= '/usr/lib/one/ruby'
    GEMS_LOCATION     ||= '/usr/share/one/gems'
    VAR_LOCATION      ||= '/var/lib/one'
else
    RUBY_LIB_LOCATION ||= ONE_LOCATION + '/lib/ruby'
    GEMS_LOCATION     ||= ONE_LOCATION + '/share/gems'
    VAR_LOCATION      ||= ONE_LOCATION + '/var'
end

# %%RUBYGEMS_SETUP_BEGIN%%
require 'load_opennebula_paths'
# %%RUBYGEMS_SETUP_END%%

$LOAD_PATH << RUBY_LIB_LOCATION
$LOAD_PATH << File.dirname(__FILE__)

require 'socket'

# Serves interactive restore frames with a fixed pool of connection workers.
class OneBEXWriter

    CHUNK_SIZE = 1024 * 1024

    def initialize(bind_addr, port, destination)
        @destination = destination

        @clients     = []
        @mutex       = Mutex.new
        @error       = nil
        @max_threads = Integer(ENV.fetch('ONE_BEX_WRITER_MAX_THREADS', '4'), 10)

        File.open(@destination, 'wb') {}
        @server = TCPServer.new(bind_addr, port)
    end

    def run
        pipe_r, pipe_w = IO.pipe

        Thread.new do
            pipe_r.read(1)
            stop('Restore interrupted')
        end

        Signal.trap(:TERM) { pipe_w.write('W') rescue nil }

        workers = Array.new(@max_threads) { Thread.new { accept_connections } }

        workers.each(&:join)

        raise @error if @error

        @finish_client&.close
    end

    private

    def accept_connections
        loop do
            socket = @server.accept

            @mutex.synchronize do
                return socket.close if @error

                @clients << socket
            end

            handle_connection(socket)
        rescue IOError, Errno::EBADF
            break if @server.closed?

            raise
        end
    end

    def handle_connection(client)
        client.binmode

        # One frame per connection: DATA (0x00) or FINISH (0x01).
        frame_type = client.read(1)

        case frame_type
        when "\x00"
            write_data(client)
        when "\x01"
            # Keep FINISH open until active data writers finalize.
            @finish_client = client
            @server.close
        when nil
            return
        else
            raise "Invalid OneBEX frame type: #{frame_type.unpack1('C')}"
        end
    rescue StandardError => e
        return if e.is_a?(IOError) && client.closed?

        stop(e)
    ensure
        @mutex.synchronize { @clients.delete(client) }
        client.close rescue nil unless frame_type == "\x01"
    end

    def write_data(client)
        start_byte, bytes_to_write, total_size = read_exact(client, 24).unpack('Q>Q>Q>')

        # Each connection owns its file offset.
        File.open(@destination, 'r+b') do |file|
            if total_size > 0 && file.size.zero? # rubocop:disable Style/ZeroLengthPredicate
                file.truncate(total_size)
            end

            file.seek(start_byte)
            copy_exact(client, file, bytes_to_write)
            file.flush
            file.fsync
        end
    end

    # Unblock workers waiting for data after SIGTERM or a restore error.
    def stop(error)
        @mutex.synchronize do
            @error ||= error

            @server.close rescue nil
            @clients.each {|client| client.close rescue nil }
        end
    end

    def read_exact(io, size)
        data = +''

        while data.bytesize < size
            chunk = io.read(size - data.bytesize)

            raise EOFError, 'Unexpected EOF' if chunk.nil? || chunk.empty?

            data << chunk
        end

        data
    end

    # Copies size bytes from io to file in chunks
    def copy_exact(io, file, size)
        remaining = size
        buffer    = +''

        while remaining > 0
            chunk = io.read([CHUNK_SIZE, remaining].min, buffer)

            raise EOFError, 'Unexpected EOF' if chunk.nil? || chunk.empty?

            bytes_written = file.write(chunk)

            if bytes_written != chunk.bytesize
                raise StandardError,
                      "Partial write: #{bytes_written}/" \
                      "#{chunk.bytesize} bytes written"
            end

            remaining -= chunk.bytesize
        end
    end

end

begin
    bind  = ARGV[0]
    port  = Integer(ARGV[1], 10)
    dst   = ARGV[2]

    OneBEXWriter.new(bind, port, dst).run
rescue StandardError => e
    STDERR.puts e.full_message
    exit(-1)
end
