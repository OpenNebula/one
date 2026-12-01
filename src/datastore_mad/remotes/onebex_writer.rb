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

bind_addr = ARGV[0]
port      = ARGV[1].to_i
to        = ARGV[2]

def read_exact(io, size)
    data = +''

    while data.bytesize < size
        chunk = io.read(size - data.bytesize)

        raise EOFError, 'Unexpected EOF' if chunk.nil? || chunk.empty?

        data << chunk
    end

    data
end

CHUNK_SIZE = 1024 * 1024

# Copies size bytes from io to file in chunks, a DATA frame can hold a whole
# image upload and must not be buffered in memory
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

server = nil
socket = nil
pipe_r = nil
pipe_w = nil

begin
    if bind_addr.nil? || bind_addr.empty?
        raise StandardError, 'Missing bind address'
    end

    if port <= 0
        raise StandardError, 'Missing or invalid port'
    end

    if to.nil? || to.empty?
        raise StandardError, 'Missing destination path'
    end

    File.open(to, 'wb') {}

    server = TCPServer.new(bind_addr, port)

    pipe_r, pipe_w = IO.pipe

    Thread.new do
        loop do
            rs, _ws, _es = IO.select([pipe_r])
            break if rs[0] == pipe_r
        end

        server.close rescue nil
        socket.close rescue nil
    end

    Signal.trap(:TERM) do
        pipe_w.write('W') rescue nil
    end

    loop do
        begin
            socket = server.accept
            socket.binmode

            #-------------------------------------------------------------------
            # OneBEX frame types:
            #
            #   0x00 - DATA
            #          Followed by:
            #            start byte : uint64
            #            data size  : uint64
            #            total size : uint64
            #            payload    : data size bytes
            #
            #   0x01 - FINISH
            #          No additional data. Terminates the server.
            #-------------------------------------------------------------------
            frame_type = socket.read(1)
            next if frame_type.nil?

            frame_type = frame_type.unpack1('C')

            case frame_type
            when 0x01
                break

            when 0x00
                header = read_exact(socket, 24)

                start_byte, bytes_to_write, total_size =
                    header.unpack('Q>Q>Q>')

                File.open(to, 'r+b') do |file|
                    if total_size > 0 && file.size.zero? # rubocop:disable Style/ZeroLengthPredicate
                        file.truncate(total_size)
                    end

                    file.seek(start_byte)

                    copy_exact(socket, file, bytes_to_write)

                    file.flush
                    file.fsync
                end

            else
                raise StandardError,
                      "Invalid OneBEX frame type: #{frame_type}"
            end
        rescue IOError, Errno::EBADF
            break if server.closed?

            raise
        ensure
            socket.close rescue nil
            socket = nil
        end
    end
rescue StandardError => e
    STDERR.puts e.full_message
    exit(-1)
ensure
    socket.close rescue nil
    server.close rescue nil
    pipe_r.close rescue nil
    pipe_w.close rescue nil
end
