/* -------------------------------------------------------------------------- */
/* Copyright 2002-2026, OpenNebula Project, OpenNebula Systems                */
/*                                                                            */
/* Licensed under the Apache License, Version 2.0 (the "License"); you may    */
/* not use this file except in compliance with the License. You may obtain    */
/* a copy of the License at                                                   */
/*                                                                            */
/* http://www.apache.org/licenses/LICENSE-2.0                                 */
/*                                                                            */
/* Unless required by applicable law or agreed to in writing, software        */
/* distributed under the License is distributed on an "AS IS" BASIS,          */
/* WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.   */
/* See the License for the specific language governing permissions and        */
/* limitations under the License.                                             */
/* -------------------------------------------------------------------------- */

#ifndef DRIVER_H_
#define DRIVER_H_

#include <sys/types.h>
#include <sys/wait.h>
#include <unistd.h>
#include <fcntl.h>
#include <string.h>

#include <string>
#include <thread>
#include <atomic>
#include <mutex>
#include "StreamManager.h"

/**
 *  This class wraps the execution of a driver and setups a pipe as communication
 *  channel
 */
template <typename MSG>
class Driver
{
public:
    using message_t = MSG;

    /**
     *  A call to the start() method is needed to start the driver
     *    @param c the command to execute the driver
     *    @param a the arguments for the command
     *    @param ct max number of concurrent threads
     */
    Driver(const std::string& c, const std::string& a, int ct)
        : cmd(c)
        , arg(a)
        , concurrency(ct)
    {}

    ~Driver()
    {
        if (stream_thr.joinable())
        {
            stream_thr.join();
        }
    }

    /**
     *  Starts the driver and listener thread.
     *    @param error string
     *    @return 0 on success
     */
    int start(std::string& error)
    {
        if ( start_driver(error) == -1 )
        {
            return -1;
        }

        start_listener();

        return 0;
    }

    /**
     *  Stop the driver and the listener thread
     *    @param secs seconds to wait for the process to finish
     */
    void stop(int secs)
    {
        // No restart begins after this. One that is going on ends first, then
        // its new process is stopped
        terminate.store(true);

        std::lock_guard<std::mutex> lock(process_mutex);

        stop_driver(secs);
    }

    /**
     *  Send a message string to the driver
     */
    void write(const std::string&  str) const
    {
        std::lock_guard<std::mutex> lock(write_mutex);

        (void) write_all(to_drv, str);
    };

    /**
     *  Send a message to the driver
     */
    void write(const MSG& msg) const
    {
        std::string out;

        if (msg.write_to(out) == -1)
        {
            return;
        }

        write(out);
    };

    /**
     *  Register an action for a given message type. This function needs to be
     *  call before using start
     *    @param t message type
     *    @param a callback function
     */
    void register_action(typename MSG::msg_enum t,
                         std::function<void(std::unique_ptr<MSG>)> a)
    {
        streamer.register_action(t, a);
    };

    /**
     *  Set a callback to be called when the driver is restarted and reconnects
     */
    void set_reconnect_callback(std::function<void()> callback)
    {
        reconnect_callback = callback;
    }

protected:
    Driver() = default;

    void cmd_(const std::string& c) { cmd = c; }

    void arg_(const std::string& a) { arg = a; }

    void concurency_(int c) { concurrency = c; }

private:
    /**
     *  Communication pipe file descriptor (daemon <- driver)
     */
    int from_drv = -1;

    /**
     *  Communication pipe file descriptor (daemon -> driver)
     */
    int to_drv = -1;

    /**
     *  Serializes writes to the driver. Messages are written from several
     *  threads (API requests, driver listener callbacks) and are usually larger
     *  than PIPE_BUF, so unsynchronized writes can interleave and the driver
     *  silently drops the garbled lines.
     */
    mutable std::mutex write_mutex;

    /**
     *  Driver configuration: path and arguments
     */
    std::string cmd;

    std::string arg;

    int  concurrency = 0;

    /**
     *  Process ID of the driver
     */
    pid_t pid = -1;

    /**
     *  Class to read lines from the stream
     */
    StreamManager<MSG> streamer;

    std::thread stream_thr;

    /**
     *  Serializes stop() and the restart of the driver by the listener thread
     */
    std::mutex process_mutex;

    /**
     *  sync listner thread termination
     */
    std::atomic<bool> terminate = {false};

    /**
     *  Reconnect callback, called when the driver restarts
     */
    std::function<void()> reconnect_callback;

    /**
     *  Starts the driver. This function creates a new process and sets up the
     *  communication pipes.
     *    @param error string
     *    @return 0 on success
     */
    int start_driver(std::string& error);

    /**
     *  Stop the driver, closes the pipes.
     *    @param secs seconds to wait for the process to finish
     */
    void stop_driver(int secs);

    /**
     *  Starts the listener thread. The thread will reload the driver process if
     *  it fails (EOF on pipe)
     */
    void start_listener();
};

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */
/* Driver Template Implementation                                             */
/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

template<typename MSG>
void Driver<MSG>
::stop_driver(int secs)
{
    if ( pid == -1 )
    {
        return;
    }

    {
        std::lock_guard<std::mutex> lock(write_mutex);

        (void) write_all(to_drv, "FINALIZE\n");

        close(from_drv);
        close(to_drv);
    }

    bool success = false;

    for (int i=0; i < secs; ++i)
    {
        int status;

        if ( waitpid(pid, &status, WNOHANG) != 0 )
        {
            success = true;
            break;
        }

        sleep(1);
    }

    if (!success)
    {
        kill(pid, SIGKILL);
    };
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

template<typename MSG>
int Driver<MSG>
::start_driver(std::string& error)
{
    // Open communication pipes
    int to_drv_pipe[2];
    int from_drv_pipe[2];

    if ( pipe(to_drv_pipe) == -1 || pipe(from_drv_pipe) == -1 )
    {
        error = "Cannot create driver pipes, ";
        error.append(strerror(errno));

        return -1;
    }

    //Create a new process for the driver
    pid = fork();

    switch (pid)
    {
        case -1: // Error
            error = "Error forking to start driver, ";
            error.append(strerror(errno));
            return -1;

        case 0:  // Child process (driver)
            close(to_drv_pipe[1]);
            close(from_drv_pipe[0]);

            if ( dup2(to_drv_pipe[0], 0) != 0 || dup2(from_drv_pipe[1], 1) != 1 )
            {
                error = "Error setting communication pipes, ";
                error.append(strerror(errno));
                return -1;
            }

            close(to_drv_pipe[0]);
            close(from_drv_pipe[1]);

            close(2);

            execlp(cmd.c_str(), cmd.c_str(), arg.c_str(), (char*)NULL);

            error = "Error starting driver, ";
            error.append(strerror(errno));
            return -1;

        default:
            break;
    }

    // Parent process (daemon)
    close(to_drv_pipe[0]);
    close(from_drv_pipe[1]);

    to_drv   = to_drv_pipe[1];
    from_drv = from_drv_pipe[0];

    fcntl(to_drv, F_SETFD, FD_CLOEXEC);
    fcntl(from_drv, F_SETFD, FD_CLOEXEC);

    //Send INIT command and wait for response (INIT [SUCCESS|FAILURE]) up to 10s
    char   buffer[32];
    fd_set rfds;

    struct timeval tv;

    FD_ZERO(&rfds);
    FD_SET(from_drv, &rfds);

    tv.tv_sec  = 10;
    tv.tv_usec = 0;

    write("INIT\n");

    int rc = select(from_drv + 1, &rfds, 0, 0, &tv);

    if ( rc <= 0 )
    {
        error = "Driver initialization time out\n";
        return -1;
    }

    rc = read(from_drv, (void *) buffer, sizeof(char) * 31);

    if ( rc < 0 )
    {
        error = "Driver initialization failed, unable to read from driver\n";
        return -1;
    }

    buffer[rc]='\0';

    std::istringstream iss(buffer);

    std::string action;
    std::string result;

    iss >> action >> result >> std::ws;

    if ( action != "INIT" || result != "SUCCESS" )
    {
        error = "Driver initialization failed, expected INIT SUCCESS message\n";
        return -1;
    }

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

template<typename MSG>
void Driver<MSG>
::start_listener()
{
    streamer.fd(from_drv);

    stream_thr = std::thread([this]()
    {
        while(streamer.action_loop(concurrency) == -1)
        {
            {
                std::lock_guard<std::mutex> lock(process_mutex);

                if (terminate.load())
                {
                    break;
                }

                std::string error;

                stop_driver(1);

                start_driver(error);

                streamer.fd(from_drv);
            }

            // A stop() that waited for the restart may have closed the pipes by
            // now: neither write to the driver nor read from it
            if (terminate.load())
            {
                break;
            }

            if (reconnect_callback) reconnect_callback();
        }
    });
}

#endif /*DRIVER_H_*/
