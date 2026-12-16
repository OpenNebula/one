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

#include "ImageManager.h"
#include "ImagePool.h"
#include "DatastorePool.h"
#include "NebulaUtil.h"
#include "Quotas.h"
#include "TransferManager.h"
#include "VirtualMachine.h"
#include "VirtualMachinePool.h"
#include "Nebula.h"

using namespace std;

/* ************************************************************************** */
/* Driver Protocol Implementation                                             */
/* ************************************************************************** */

void ImageManager::_undefined(unique_ptr<image_msg_t> msg)
{
    NebulaLog::warn("ImM", "Received UNDEFINED msg: " + msg->payload());
}

/* -------------------------------------------------------------------------- */

void ImageManager::_stat(unique_ptr<image_msg_t> msg)
{
    NebulaLog::dddebug("ImM", [&](std::ostream& log)
    {
        log << "_stat: " << msg->payload();
    });

    if (msg->status() == "SUCCESS")
    {
        if (msg->payload().empty())
        {
            notify_request(msg->oid(), false, "Cannot get size from STAT");
        }

        notify_request(msg->oid(), true, msg->payload());
    }
    else
    {
        notify_request(msg->oid(), false, msg->payload());
    }
}

/* -------------------------------------------------------------------------- */

void ImageManager::_cp(unique_ptr<image_msg_t> msg)
{
    const auto& info = msg->payload();
    NebulaLog::dddebug("ImM", [&](std::ostream& log)
    {
        log << "_cp: " << info;
    });

    string source, format;
    int ds_id = -1;

    ostringstream oss;

    if (msg->status() == "SUCCESS")
    {
        // CP returns "<source> <format>". Only the format is a single word.
        source = one_util::trim(info);
        const auto sep = source.find_last_of(" \t\r\n\v\f");

        if (sep != string::npos)
        {
            format = source.substr(sep + 1);
            source.erase(sep);
        }
    }

    auto image = ipool->get(msg->oid());

    if (!image)
    {
        if (!source.empty())
        {
            oss << "CP operation succeeded but image no longer exists."
                << " Source image: " << source << ", may be left in datastore";

            NebulaLog::log("ImM", Log::ERROR, oss);
        }

        return;
    }

    ds_id = image->get_ds_id();

    if (source.empty())
    {
        goto error;
    }

    // A driver may pad the field separator. Keep any trailing space that
    // belongs to the registered path itself (e.g. a VirtioFS directory).
    if (source != image->get_path())
    {
        source = one_util::trim(source);
    }

    image->set_source(source);

    if (format.empty())
    {
        oss << "CP operation succeeded but image FORMAT was not returned.";
        goto error_common;
    }

    image->set_format(format);

    image->set_state_unlock();

    ipool->update(image.get());

    image.reset();

    oss << "Image (" << msg->oid() << ") copied and ready to use.";
    NebulaLog::log("ImM", Log::INFO, oss);

    monitor_datastore(ds_id);

    return;

error:
    oss << "Error copying image in the datastore";

    if (!info.empty() && (info[0] != '-'))
    {
        oss << ": " << info;
    }

error_common:
    NebulaLog::log("ImM", Log::ERROR, oss);

    image->set_template_error_message(oss.str());
    image->set_state(Image::ERROR);

    ipool->update(image.get());

    image.reset();

    monitor_datastore(ds_id);

    return;
}

/* -------------------------------------------------------------------------- */

void ImageManager::_clone(unique_ptr<image_msg_t> msg)
{
    const auto& info = msg->payload();

    int     cloning_id;
    int     ds_id = -1;
    string  source, format;

    ostringstream oss;
    istringstream is(info);

    NebulaLog::dddebug("ImM", [&](std::ostream& log)
    {
        log << "_clone: " << info;
    });

    is >> skipws;

    auto image = ipool->get(msg->oid());

    if (image == nullptr)
    {
        if (msg->status() == "SUCCESS")
        {
            is >> source;

            if (!source.empty())
            {
                oss << "CLONE operation succeeded but image no longer exists."
                    << " Source image: " << source
                    << ", may be left in datastore";

                NebulaLog::log("ImM", Log::ERROR, oss);
            }
        }

        return;
    }

    ds_id      = image->get_ds_id();
    cloning_id = image->get_cloning_id();

    if (msg->status() != "SUCCESS")
    {
        goto error;
    }

    is >> source;

    if (is.fail())
    {
        goto error;
    }

    image->set_source(source);

    is >> format;

    if (!format.empty())
    {
        image->set_format(format);
    }

    image->set_state_unlock();

    image->clear_cloning_id();

    ipool->update(image.get());

    image.reset();

    NebulaLog::info("ImM", "Image cloned and ready to use.");

    release_cloning_image(cloning_id, msg->oid());

    monitor_datastore(ds_id);

    return;

error:
    oss << "Error cloning from Image " << cloning_id;

    if (!info.empty() && (info[0] != '-'))
    {
        oss << ": " << info;
    }

    NebulaLog::log("ImM", Log::ERROR, oss);

    image->set_template_error_message(oss.str());
    image->set_state(Image::ERROR);

    image->clear_cloning_id();

    ipool->update(image.get());

    image.reset();

    release_cloning_image(cloning_id, msg->oid());
}

/* -------------------------------------------------------------------------- */

void ImageManager::_mkfs(unique_ptr<image_msg_t> msg)
{
    NebulaLog::dddebug("ImM", [&](std::ostream& log)
    {
        log << "_mkfs: " << msg->payload();
    });

    int vm_id   = -1;
    int disk_id = -1;

    ostringstream    oss;

    string format;

    Nebula& nd                  = Nebula::instance();
    VirtualMachinePool * vmpool = nd.get_vmpool();
    TransferManager *  tm       = nd.get_tm();

    auto image = ipool->get(msg->oid());
    const string& source = msg->payload();

    if (!image)
    {
        if (msg->status() == "SUCCESS")
        {
            if (!source.empty())
            {
                oss << "MKFS operation succeeded but image no longer exists."
                    << " Source image: " << source << ", may be left in datastore";

                NebulaLog::log("ImM", Log::ERROR, oss);

                oss.str("");
            }
        }

        return;
    }
    else if (image->get_state() == Image::DELETE)
    {
        NebulaLog::info("ImM", "Ignoring mkfs callback, image is being deleted");

        return;
    }

    bool is_saving = image->is_saving();
    int  ds_id     = image->get_ds_id();

    if (is_saving)
    {
        image->get_template_attribute("SAVED_DISK_ID", disk_id);
        image->get_template_attribute("SAVED_VM_ID", vm_id);
    }

    if (msg->status() != "SUCCESS")
    {
        goto error_img;
    }

    image->set_source(source);

    if (!is_saving)
    {
        image->set_state_unlock();
    }

    ipool->update(image.get());

    image.reset();

    if (!is_saving)
    {
        NebulaLog::info("ImM", "Image created and ready to use");

        monitor_datastore(ds_id);

        return;
    }

    if ( auto vm = vmpool->get(vm_id) )
    {
        if (vm->set_saveas_disk(disk_id, source, msg->oid()) == -1)
        {
            goto error_save_state;
        }

        format = vm->get_disk(disk_id)->vector_value("FORMAT");

        if (format.empty())
        {
            format = vm->get_disk(disk_id)->vector_value("DRIVER");
        }

        tm->trigger_saveas_hot(vm_id);

        vmpool->update(vm.get());
    }
    else
    {
        goto error_save_get;
    }

    if (format.empty())
    {
        goto error_fmt;
    }

    if ((image = ipool->get(msg->oid())))
    {
        image->set_format(format);

        ipool->update(image.get());
    }

    image.reset();

    monitor_datastore(ds_id);

    return;

error_img:
    oss << "Error creating datablock";
    goto error;

error_fmt:
    oss << "Image created to save as a disk but VM disk does not contains either FORMAT or DRIVER attribute.";
    goto error_save;

error_save_get:
    oss << "Image created to save as a disk but VM does not exist.";
    goto error_save;

error_save_state:
    oss << "Image created to save as disk but VM is no longer running";

error_save:
    image = ipool->get(msg->oid());

    if (image == nullptr)
    {
        NebulaLog::log("ImM", Log::ERROR, oss);
        return;
    }

error:
    const auto& info = msg->payload();

    if (!info.empty() && (info[0] != '-'))
    {
        oss << ": " << info;
    }

    NebulaLog::log("ImM", Log::ERROR, oss);

    image->set_template_error_message(oss.str());
    image->set_state(Image::ERROR);

    ipool->update(image.get());

    image.reset();

    if (is_saving && vm_id != -1)
    {
        if (auto vm = vmpool->get(vm_id))
        {
            vm->clear_saveas_state();

            vm->clear_saveas_disk();

            vmpool->update(vm.get());
        }
    }

    monitor_datastore(ds_id);

    return;
}

/* -------------------------------------------------------------------------- */

void ImageManager::_rm(unique_ptr<image_msg_t> msg)
{
    NebulaLog::dddebug("ImM", [&](std::ostream& log)
    {
        log << "_rm: " << msg->payload();
    });

    int img_id = msg->oid();
    int ds_id = -1;
    int uid;
    int gid;
    int rc;

    string tmp_error;
    string source;

    long long size;
    long long snap_size;

    ostringstream oss;

    int backup_vm_id = -1;

    bool success = msg->status() == "SUCCESS";

    if ( auto image = ipool->get(img_id) )
    {
        bool force = false;
        image->get_template_attribute("FORCE_DELETE", force);

        success = success || force;

        if (!success)
        {
            oss << "Error removing image from datastore. Retry the operation "
                << "or manually remove image source " << source << " and run "
                << "the delete --force operation to completely delete the image";

            image->set_template_error_message(oss.str());

            image->set_state(Image::ERROR);

            ipool->update(image.get());

            goto error;
        }

        ds_id  = image->get_ds_id();
        uid    = image->get_uid();
        gid    = image->get_gid();
        source = image->get_source();
        size   = image->get_size();
        snap_size = (image->get_snapshots()).total_size();

        if ( image->get_type() == Image::BACKUP )
        {
            auto ids  = image->get_running_ids();
            auto first = ids.cbegin();

            if (first != ids.cend())
            {
                backup_vm_id = *first;
            }
        }

        rc = ipool->drop(image.get(), tmp_error);

        if (rc < 0)
        {
            goto error_drop;
        }
    }
    else
    {
        return;
    }

    // Remove Image reference from Datastore
    if ( auto ds = dspool->get(ds_id) )
    {
        ds->del_image(img_id);
        dspool->update(ds.get());
    }

    // Update Group & User quota counters
    Quotas::ds_del(uid, gid, ds_id, size + snap_size);

    // Remove Image reference from VM backups
    if ( backup_vm_id != -1 )
    {
        VirtualMachinePool * vmpool = Nebula::instance().get_vmpool();

        if ( auto vm = vmpool->get(backup_vm_id) )
        {
            vm->backups().del(img_id);

            //Reset increment pointers when removing active incremental backup
            if (vm->backups().incremental_backup_id() == img_id)
            {
                vm->backups().last_increment_id(-1);

                vm->backups().incremental_backup_id(-1);
            }

            vmpool->update(vm.get());
        }

        // TODO BACKUP QUOTA ROLLBACK
    }

    NebulaLog::info("ImM", "Image successfully removed.");

    monitor_datastore(ds_id);

    return;

error_drop:
    oss << "Error removing image from DB: " << tmp_error
        << ". Remove image source " << source << " to completely delete image.";

    NebulaLog::log("ImM", Log::ERROR, oss);
    return;

error:
    const auto& info = msg->payload();

    if (!info.empty() && (info[0] != '-'))
    {
        oss << ": " << info;
    }

    NebulaLog::log("ImM", Log::ERROR, oss);

    return;
}

/* -------------------------------------------------------------------------- */

void ImageManager::_monitor(unique_ptr<image_msg_t> msg)
{
    NebulaLog::dddebug("ImM", [&](std::ostream& log)
    {
        log << "_monitor: " << msg->payload();
    });

    ostringstream oss;

    string dsinfo64 = msg->payload();

    if (dsinfo64.empty())
    {
        oss << "Error monitoring datastore " << msg->oid()
            << ". Bad monitor data: " << dsinfo64;

        NebulaLog::log("ImM", Log::ERROR, oss);
        return;
    }

    string dsinfo;

    ssl_util::base64_decode(dsinfo64, dsinfo);

    if (msg->status() != "SUCCESS")
    {
        oss << "Error monitoring datastore " << msg->oid() << ": " << dsinfo64;

        if (!dsinfo.empty())
        {
            oss << ". Decoded info: " << dsinfo;
        }

        NebulaLog::log("ImM", Log::ERROR, oss);

        return;
    }

    Template monitor_data;

    char*  error_msg;
    int    rc = monitor_data.parse(dsinfo, &error_msg);

    if (rc != 0)
    {
        oss << "Error parsing datastore information: " << error_msg
            << ". Monitoring information: " << endl << dsinfo;

        NebulaLog::log("ImM", Log::ERROR, oss);

        free(error_msg);

        return;
    }

    float  total, free, used;
    string ds_name;

    monitor_data.get("TOTAL_MB", total);
    monitor_data.get("FREE_MB", free);
    monitor_data.get("USED_MB", used);

    auto ds = dspool->get(msg->oid());

    if (!ds)
    {
        return;
    }

    ds_name = ds->get_name();

    ds->update_monitor(total, free, used);

    dspool->update(ds.get());

    oss << "Datastore " << ds_name << " (" << msg->oid()
        << ") successfully monitored.";

    NebulaLog::debug("ImM", oss.str());

    return;
}

/* -------------------------------------------------------------------------- */

void ImageManager::_snap_delete(unique_ptr<image_msg_t> msg)
{
    NebulaLog::dddebug("ImM", [&](std::ostream& log)
    {
        log << "_snap_delete: " << msg->payload();
    });

    long long   snap_size;
    int         ds_id, uid, gid;

    auto image = ipool->get(msg->oid());

    if (!image)
    {
        return;
    }

    image->set_state_unlock();

    int snap_id = image->get_target_snapshot();

    if (snap_id == -1)
    {
        NebulaLog::error("ImM", "No target snapshot in callback");

        ipool->update(image.get());

        return;
    }

    if (msg->status() == "SUCCESS")
    {
        ds_id     = image->get_ds_id();
        uid       = image->get_uid();
        gid       = image->get_gid();
        snap_size = (image->get_snapshots()).snapshot_size(snap_id);

        image->delete_snapshot(snap_id);
    }
    else
    {
        ostringstream oss;

        oss << "Error removing snapshot " << snap_id
            << " from image " << msg->oid();

        const auto& info = msg->payload();

        if (!info.empty() && (info[0] != '-'))
        {
            oss << ": " << info;
        }

        image->set_template_error_message(oss.str());

        NebulaLog::log("ImM", Log::ERROR, oss);
    }

    image->clear_target_snapshot();

    ipool->update(image.get());

    image.reset();

    if (msg->status() == "SUCCESS")
    {
        Template quotas;

        quotas.add("DATASTORE", ds_id);
        quotas.add("SIZE", snap_size);
        quotas.add("IMAGES", 0);

        Quotas::ds_del(uid, gid, &quotas);
    }
}

/* -------------------------------------------------------------------------- */

void ImageManager::_snap_revert(unique_ptr<image_msg_t> msg)
{
    NebulaLog::dddebug("ImM", [&](std::ostream& log)
    {
        log << "_snap_revert: " << msg->payload();
    });

    auto image = ipool->get(msg->oid());

    if (!image)
    {
        return;
    }

    int uid = image->get_uid();
    int gid = image->get_gid();

    int snap_id = image->get_target_snapshot();

    Template ds_quotas;

    image->set_state_unlock();

    if (snap_id == -1)
    {
        NebulaLog::error("ImM", "No target snapshot in callback");

        ipool->update(image.get());

        return;
    }

    if (msg->status() == "SUCCESS")
    {
        image->revert_snapshot(snap_id, ds_quotas);
    }
    else
    {
        ostringstream oss;
        oss << "Error reverting image " << msg->oid()
            << " to snapshot " << snap_id;

        const auto& info = msg->payload();

        if (!info.empty() && (info[0] != '-'))
        {
            oss << ": " << info;
        }

        image->set_template_error_message(oss.str());

        NebulaLog::log("ImM", Log::ERROR, oss);
    }

    image->clear_target_snapshot();

    ipool->update(image.get());

    Quotas::ds_del(uid, gid, &ds_quotas);
}

/* -------------------------------------------------------------------------- */

void ImageManager::_snap_flatten(unique_ptr<image_msg_t> msg)
{
    NebulaLog::dddebug("ImM", [&](std::ostream& log)
    {
        log << "_snap_flatten: " << msg->payload();
    });

    long long   snap_size;
    int         ds_id, uid, gid;

    auto image = ipool->get(msg->oid());

    if ( !image )
    {
        return;
    }

    if (msg->status() == "SUCCESS")
    {
        ds_id     = image->get_ds_id();
        uid       = image->get_uid();
        gid       = image->get_gid();
        snap_size = (image->get_snapshots()).total_size();

        image->clear_snapshots();
    }
    else
    {
        ostringstream oss;
        oss << "Error flattening image snapshot";

        const auto& info = msg->payload();

        if (!info.empty() && (info[0] != '-'))
        {
            oss << ": " << info;
        }

        image->set_template_error_message(oss.str());

        NebulaLog::log("ImM", Log::ERROR, oss);
    }

    image->set_state_unlock();

    image->clear_target_snapshot();

    ipool->update(image.get());

    image.reset();

    if (msg->status() == "SUCCESS")
    {
        Template quotas;

        quotas.add("DATASTORE", ds_id);
        quotas.add("SIZE", snap_size);
        quotas.add("IMAGES", 0);

        Quotas::ds_del(uid, gid, &quotas);
    }
}

/* -------------------------------------------------------------------------- */

void ImageManager::_resize(unique_ptr<image_msg_t> msg)
{
    NebulaLog::dddebug("ImM", "_resize: " + msg->payload());

    ResizeQuota rq {};

    bool reserved = false;

    {
        lock_guard<mutex> lock(resize_quotas_mutex);

        auto it = resize_quotas.find(msg->oid());

        if (it != resize_quotas.end())
        {
            rq       = it->second;
            reserved = true;

            resize_quotas.erase(it);
        }
    }

    auto image = ipool->get(msg->oid());

    if ( !image )
    {
        /* The image was deleted while the driver was resizing it. Its delete
         * refunded the size the image had before the resize, the reservation
         * for the increment is still charged.
         */
        if (reserved)
        {
            refund_resize_quota(rq);
        }

        return;
    }

    int ds_id = image->get_ds_id();

    bool success = false;

    if (msg->status() == "SUCCESS")
    {
        long long new_size = 0;

        istringstream iss(one_util::trim(msg->payload()));
        iss >> new_size;

        long long cur_size = image->get_size();

        /* Drivers echo back the size they were asked for. Accepting anything
         * else would record growth that no quota was reserved for, and the
         * callback thread has no way to charge the difference.
         */
        bool size_ok = !iss.fail() && iss.eof() && new_size > 0 &&
                       new_size > cur_size &&
                       (!reserved || new_size == cur_size + rq.delta);

        if (size_ok)
        {
            image->set_size(new_size);
            success = true;
        }
        else
        {
            ostringstream oss;

            if (new_size > 0 && new_size <= cur_size)
            {
                oss << "Error resizing image: driver returned size ("
                    << new_size << " MiB) not greater than current ("
                    << cur_size << " MiB)";
            }
            else if (new_size > 0 && reserved)
            {
                oss << "Error resizing image: driver returned size ("
                    << new_size << " MiB) instead of the requested ("
                    << cur_size + rq.delta << " MiB)";
            }
            else
            {
                oss << "Error resizing image: driver returned invalid size";
            }

            image->set_template_error_message(oss.str());

            NebulaLog::log("ImM", Log::ERROR, oss);
        }
    }
    else
    {
        ostringstream oss;
        oss << "Error resizing image";

        const auto& info = msg->payload();

        if (!info.empty() && (info[0] != '-'))
        {
            oss << ": " << info;
        }

        image->set_template_error_message(oss.str());

        NebulaLog::log("ImM", Log::ERROR, oss);
    }

    image->set_state_unlock();

    ipool->update(image.get());

    image.reset();

    if (success)
    {
        monitor_datastore(ds_id);
    }
    else if (reserved)
    {
        refund_resize_quota(rq);
    }
    else
    {
        NebulaLog::log("ImM", Log::WARNING,
            "Cannot rollback resize quota: reserved delta is unknown");
    }
}

/* -------------------------------------------------------------------------- */

void ImageManager::refund_resize_quota(const ResizeQuota& rq)
{
    Template quotas;

    quotas.add("DATASTORE", rq.ds_id);
    quotas.add("SIZE", rq.delta);
    quotas.add("IMAGES", 0);

    Quotas::ds_del(rq.uid, rq.gid, &quotas);
}

/* -------------------------------------------------------------------------- */

void ImageManager::_restore(unique_ptr<image_msg_t> msg)
{
    NebulaLog::dddebug("ImM", [&](std::ostream& log)
    {
        log << "_restore: " << msg->payload();
    });

    if (msg->status() == "SUCCESS")
    {
        if (msg->payload().empty())
        {
            notify_request(msg->oid(), false,
                           "Cannot get info about restored disk images");
            return;
        }

        NebulaLog::log("ImM", Log::INFO, "Backup successfully restored: "
                       + msg->payload());

        notify_request(msg->oid(), true, msg->payload());
    }
    else
    {
        notify_request(msg->oid(), false, msg->payload());
    }
}

/* -------------------------------------------------------------------------- */

void ImageManager::_increment_flatten(unique_ptr<image_msg_t> msg)
{
    NebulaLog::dddebug("ImM", [&](std::ostream& log)
    {
        log << "_increment_flatten: " << msg->payload();
    });

    auto image = ipool->get(msg->oid());

    if ( !image )
    {
        return;
    }

    bool error = false;

    long long size_orig;
    long long size_new;

    int ds_id = image->get_ds_id();
    int uid   = image->get_uid();
    int gid   = image->get_gid();

    auto ids   = image->get_running_ids();
    auto first = ids.cbegin();

    int vm_id  = -1;

    if (first != ids.cend())
    {
        vm_id = *first;
    }

    if (msg->status() == "SUCCESS")
    {
        auto& increments = image->increments();

        size_orig = image->get_size();

        string size_mb;
        string chain;

        istringstream is(msg->payload());

        is >> size_mb;

        is >> chain;

        int rc = increments.update_increments(chain, size_mb);

        size_new = increments.total_size();

        image->set_size(size_new);

        error = rc == -1;
    }
    else
    {
        error = true;
    }

    if (error)
    {
        ostringstream oss;
        oss << "Error flattening backup increments";

        const auto& info = msg->payload();

        if (!info.empty() && (info[0] != '-'))
        {
            oss << ": " << info;
        }

        image->set_template_error_message(oss.str());

        NebulaLog::log("ImM", Log::ERROR, oss);
    }

    image->set_state_unlock();

    ipool->update(image.get());

    image.reset();

    if (msg->status() == "SUCCESS")
    {
        Template quotas;

        quotas.add("DATASTORE", ds_id);
        quotas.add("SIZE", size_orig - size_new);
        quotas.add("IMAGES", 0);

        Quotas::ds_del(uid, gid, &quotas);
    }

    /* ---------------------------------------------------------------------- */
    /* Update VM state to RUNNING/POWEROFF after increment_flatten            */
    /* ---------------------------------------------------------------------- */
    if ( vm_id != -1 )
    {
        VirtualMachinePool* vmpool = Nebula::instance().get_vmpool();

        if (auto vm = vmpool->get(vm_id))
        {
            vm->backups().active_flatten(false);

            vmpool->update(vm.get());
        }
    }
}

/* -------------------------------------------------------------------------- */

void ImageManager::_log(unique_ptr<image_msg_t> msg)
{
    NebulaLog::log("ImM", log_type(msg->status()[0]), msg->payload());
}
