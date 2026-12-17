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

#include "PKI.h"
#include "Nebula.h"
#include "SqlDB.h"
#include "NebulaLog.h"
#include "NebulaUtil.h"

#include <openssl/asn1.h>
#include <openssl/bio.h>
#include <openssl/err.h>
#include <openssl/ec.h>
#include <openssl/evp.h>
#include <openssl/obj_mac.h>
#include <openssl/pem.h>
#include <openssl/rsa.h>
#include <openssl/x509.h>
#include <openssl/x509v3.h>

#include <sstream>
#include <memory>

using namespace std;

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

const char * PKI::ca_table = "pki";
const char * PKI::ca_names = "oid, key_type, ca_cert, ca_key, created, not_after, "
                             "next_serial";
const char * PKI::ca_bootstrap = "CREATE TABLE IF NOT EXISTS pki (oid INTEGER PRIMARY KEY, "
                                 "key_type VARCHAR(16), ca_cert MEDIUMTEXT, ca_key MEDIUMTEXT, "
                                 "created BIGINT, not_after BIGINT, next_serial BIGINT UNSIGNED)";

const char * PKI::issued_table = "pki_issued";
const char * PKI::issued_names = "serial, service, target, sans, not_before, not_after";
const char * PKI::issued_bootstrap = "CREATE TABLE IF NOT EXISTS pki_issued "
                                     "(serial BIGINT UNSIGNED PRIMARY KEY, service VARCHAR(128), "
                                     "target VARCHAR(256), sans MEDIUMTEXT, not_before BIGINT, "
                                     "not_after BIGINT)";

/* -------------------------------------------------------------------------- */
/* OpenSSL helpers                                                            */
/* -------------------------------------------------------------------------- */

namespace
{
    struct BIODeleter
    {
        void operator()(BIO * b) const { BIO_free(b); }
    };

    struct PKEYDeleter
    {
        void operator()(EVP_PKEY * k) const { EVP_PKEY_free(k); }
    };

    struct X509Deleter
    {
        void operator()(X509 * x) const { X509_free(x); }
    };

    struct X509ReqDeleter
    {
        void operator()(X509_REQ * r) const { X509_REQ_free(r); }
    };

    struct X509NameDeleter
    {
        void operator()(X509_NAME * n) const { X509_NAME_free(n); }
    };

    struct ExtStackDeleter
    {
        void operator()(STACK_OF(X509_EXTENSION) * s) const
        {
            sk_X509_EXTENSION_pop_free(s, X509_EXTENSION_free);
        }
    };

    using bio_ptr     = unique_ptr<BIO, BIODeleter>;
    using pkey_ptr    = unique_ptr<EVP_PKEY, PKEYDeleter>;
    using x509_ptr    = unique_ptr<X509, X509Deleter>;
    using req_ptr     = unique_ptr<X509_REQ, X509ReqDeleter>;
    using name_ptr    = unique_ptr<X509_NAME, X509NameDeleter>;
    using exts_ptr    = unique_ptr<STACK_OF(X509_EXTENSION), ExtStackDeleter>;

    string ssl_error()
    {
        char buf[256];

        unsigned long e = ERR_get_error();

        if (e == 0)
        {
            return "unknown OpenSSL error";
        }

        ERR_error_string_n(e, buf, sizeof(buf));

        ERR_clear_error();

        return buf;
    }

    string bio_to_string(BIO * bio)
    {
        char * data = nullptr;

        long len = BIO_get_mem_data(bio, &data);

        if (len <= 0 || data == nullptr)
        {
            return "";
        }

        return string(data, len);
    }

    bio_ptr string_to_bio(const string& str)
    {
        return bio_ptr(BIO_new_mem_buf(str.data(), static_cast<int>(str.size())));
    }

    /**
     *  Generates a private key, RSA 4096 or ECDSA P-256
     */
    pkey_ptr generate_key(PKI::KeyType kt)
    {
        if (kt == PKI::RSA)
        {
            return pkey_ptr(EVP_RSA_gen(4096));
        }

        return pkey_ptr(EVP_EC_gen("P-256"));
    }

    /**
     *  Adds a X509v3 extension to the certificate from its string
     *  representation (e.g. "critical,CA:FALSE")
     */
    bool add_extension(X509 * cert, X509 * issuer, int nid, const char * value)
    {
        X509V3_CTX ctx;

        X509V3_set_ctx_nodb(&ctx);
        X509V3_set_ctx(&ctx, issuer, cert, nullptr, nullptr, 0);

        X509_EXTENSION * ext = X509V3_EXT_conf_nid(nullptr, &ctx, nid, value);

        if (ext == nullptr)
        {
            return false;
        }

        int rc = X509_add_ext(cert, ext, -1);

        X509_EXTENSION_free(ext);

        return rc == 1;
    }

    string pem_encode(X509 * cert)
    {
        bio_ptr bio(BIO_new(BIO_s_mem()));

        if (!bio || PEM_write_bio_X509(bio.get(), cert) != 1)
        {
            return "";
        }

        return bio_to_string(bio.get());
    }

    string pem_encode(EVP_PKEY * key)
    {
        bio_ptr bio(BIO_new(BIO_s_mem()));

        if (!bio || PEM_write_bio_PrivateKey(bio.get(), key, nullptr, nullptr, 0,
                                             nullptr, nullptr) != 1)
        {
            return "";
        }

        return bio_to_string(bio.get());
    }

    x509_ptr pem_to_cert(const string& pem)
    {
        bio_ptr bio = string_to_bio(pem);

        if (!bio)
        {
            return nullptr;
        }

        return x509_ptr(PEM_read_bio_X509(bio.get(), nullptr, nullptr, nullptr));
    }

    pkey_ptr pem_to_key(const string& pem)
    {
        bio_ptr bio = string_to_bio(pem);

        if (!bio)
        {
            return nullptr;
        }

        return pkey_ptr(PEM_read_bio_PrivateKey(bio.get(), nullptr, nullptr,
                                                nullptr));
    }

    string name_oneline(X509_NAME * name)
    {
        bio_ptr bio(BIO_new(BIO_s_mem()));

        if (!bio)
        {
            return "";
        }

        X509_NAME_print_ex(bio.get(), name, 0, XN_FLAG_RFC2253);

        return bio_to_string(bio.get());
    }

    string extension_to_string(X509_EXTENSION * ext)
    {
        bio_ptr bio(BIO_new(BIO_s_mem()));

        if (!bio)
        {
            return "";
        }

        if (X509V3_EXT_print(bio.get(), ext, 0, 0) != 1)
        {
            return "";
        }

        return bio_to_string(bio.get());
    }
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int PKI::bootstrap(SqlDB * db)
{
    ostringstream oss;

    oss.str(ca_bootstrap);

    int rc = db->exec_local_wr(oss);

    oss.str(issued_bootstrap);

    rc += db->exec_local_wr(oss);

    return rc;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

bool PKI::str_to_key_type(const string& str, KeyType& kt)
{
    string s = str;

    one_util::toupper(s);

    if (s.empty() || s == "RSA")
    {
        kt = RSA;
    }
    else if (s == "EC" || s == "ECDSA")
    {
        kt = EC;
    }
    else
    {
        return false;
    }

    return true;
}

string PKI::key_type_to_str(KeyType kt)
{
    return kt == EC ? "EC" : "RSA";
}

/* -------------------------------------------------------------------------- */
/* DB access                                                                  */
/* -------------------------------------------------------------------------- */

int PKI::select_ca_cb(void * _ca, int num, char ** values, char ** names)
{
    CARecord * ca = static_cast<CARecord *>(_ca);

    if (num != 7 || values[0] == nullptr)
    {
        return -1;
    }

    ca->found = true;

    str_to_key_type(values[1] ? values[1] : "", ca->key_type);

    ca->cert = values[2] ? values[2] : "";
    ca->key  = values[3] ? values[3] : "";

    ca->created   = values[4] ? strtol(values[4], nullptr, 10) : 0;
    ca->not_after = values[5] ? strtol(values[5], nullptr, 10) : 0;

    ca->next_serial = values[6] ? strtoull(values[6], nullptr, 10) : 1;

    return 0;
}

/* -------------------------------------------------------------------------- */

int PKI::select_ca(CARecord& ca)
{
    ostringstream oss;

    ca.found = false;

    set_callback(static_cast<Callbackable::Callback>(&PKI::select_ca_cb),
                 static_cast<void *>(&ca));

    oss << "SELECT " << ca_names << " FROM " << ca_table << " WHERE oid = 0";

    int rc = db->exec_rd(oss, this);

    unset_callback();

    if (rc != 0)
    {
        return -1;
    }

    return ca.found ? 0 : -1;
}

/* -------------------------------------------------------------------------- */

int PKI::insert_ca(const CARecord& ca, bool replace)
{
    ostringstream oss;

    char * sql_cert = db->escape_str(ca.cert);
    char * sql_key  = db->escape_str(ca.key);

    if (sql_cert == nullptr || sql_key == nullptr)
    {
        db->free_str(sql_cert);
        db->free_str(sql_key);

        return -1;
    }

    oss << (replace ? "REPLACE" : "INSERT") << " INTO " << ca_table
        << " (" << ca_names << ") VALUES (0, '"
        << key_type_to_str(ca.key_type) << "', '" << sql_cert << "', '"
        << sql_key << "', " << ca.created << ", " << ca.not_after << ", "
        << ca.next_serial << ")";

    db->free_str(sql_cert);
    db->free_str(sql_key);

    return db->exec_wr(oss);
}

/* -------------------------------------------------------------------------- */

int PKI::insert_issued(uint64_t serial, const string& service,
                       const string& target, const string& sans,
                       time_t not_before, time_t not_after)
{
    ostringstream oss;

    char * sql_service = db->escape_str(service);
    char * sql_target  = db->escape_str(target);
    char * sql_sans    = db->escape_str(sans);

    if (sql_service == nullptr || sql_target == nullptr || sql_sans == nullptr)
    {
        db->free_str(sql_service);
        db->free_str(sql_target);
        db->free_str(sql_sans);

        return -1;
    }

    oss << "INSERT INTO " << issued_table << " (" << issued_names << ") VALUES ("
        << serial << ", '" << sql_service << "', '" << sql_target << "', '"
        << sql_sans << "', " << not_before << ", " << not_after << ")";

    db->free_str(sql_service);
    db->free_str(sql_target);
    db->free_str(sql_sans);

    return db->exec_wr(oss);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int PKI::init(KeyType kt, bool force, string& ca_pem, string& error)
{
    lock_guard<mutex> lock(_mutex);

    string subject = "OpenNebula Zone " +
                     to_string(Nebula::instance().get_zone_id()) + " CA";

    CARecord ca;

    bool replace = select_ca(ca) == 0;

    if (replace && !force)
    {
        error = "A CA already exists";
        return -1;
    }

    // -------------------------------------------------------------------------
    // CA key, RSA 4096 or ECDSA P-256
    // -------------------------------------------------------------------------
    pkey_ptr key = generate_key(kt);

    if (!key)
    {
        error = "Cannot generate CA key: " + ssl_error();
        return -2;
    }

    // -------------------------------------------------------------------------
    // Self-signed CA certificate
    // -------------------------------------------------------------------------
    x509_ptr cert(X509_new());

    if (!cert)
    {
        error = "Cannot allocate CA certificate: " + ssl_error();
        return -2;
    }

    time_t now = time(nullptr);

    X509_set_version(cert.get(), 2);

    ASN1_INTEGER_set_uint64(X509_get_serialNumber(cert.get()), 1);

    ASN1_TIME_set(X509_getm_notBefore(cert.get()), now);
    ASN1_TIME_set(X509_getm_notAfter(cert.get()), now + CA_VALIDITY);

    X509_NAME * name = X509_get_subject_name(cert.get());

    X509_NAME_add_entry_by_txt(name, "O", MBSTRING_UTF8,
                               reinterpret_cast<const unsigned char *>("OpenNebula"),
                               -1, -1, 0);
    X509_NAME_add_entry_by_txt(name, "CN", MBSTRING_UTF8,
                               reinterpret_cast<const unsigned char *>(subject.c_str()),
                               -1, -1, 0);

    X509_set_issuer_name(cert.get(), name);

    X509_set_pubkey(cert.get(), key.get());

    if (!add_extension(cert.get(), cert.get(), NID_basic_constraints,
                       "critical,CA:TRUE") ||
        !add_extension(cert.get(), cert.get(), NID_key_usage,
                       "critical,keyCertSign,cRLSign") ||
        !add_extension(cert.get(), cert.get(), NID_subject_key_identifier, "hash"))
    {
        error = "Cannot set CA certificate extensions: " + ssl_error();
        return -2;
    }

    if (X509_sign(cert.get(), key.get(), EVP_sha256()) == 0)
    {
        error = "Cannot sign CA certificate: " + ssl_error();
        return -2;
    }

    ca.key_type    = kt;
    ca.cert        = pem_encode(cert.get());
    ca.key         = pem_encode(key.get());
    ca.created     = now;
    ca.not_after   = now + CA_VALIDITY;

    if (!replace)
    {
        ca.next_serial = 2;
    }

    if (ca.cert.empty() || ca.key.empty())
    {
        error = "Cannot encode CA certificate or key: " + ssl_error();
        return -2;
    }

    if (insert_ca(ca, replace) != 0)
    {
        error = "Cannot store the CA in the database";
        return -2;
    }

    ca_pem = ca.cert;

    if (replace)
    {
        ostringstream oss;

        oss << "DELETE FROM " << issued_table;

        if (db->exec_wr(oss) != 0)
        {
            NebulaLog::warn("PKI", "Cannot delete the issuance log of the old CA");
        }
    }

    NebulaLog::info("PKI", "Created " + key_type_to_str(kt) + " CA " +
                    name_oneline(name));

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

void PKI::init_default()
{
    string ca_pem;
    string error;

    if (init(RSA, false, ca_pem, error) == -2)
    {
        NebulaLog::error("PKI", "Cannot create the zone CA, create it with "
                         "'onecert init': " + error);
    }
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int PKI::ca_certificate(string& ca_pem)
{
    CARecord ca;

    if (select_ca(ca) != 0)
    {
        return -1;
    }

    ca_pem = ca.cert;

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int PKI::sign(const string& csr_pem, const string& service,
              const string& target, string& cert_pem, string& error)
{
    lock_guard<mutex> lock(_mutex);

    CARecord ca;

    if (select_ca(ca) != 0)
    {
        error = "No CA found";
        return -1;
    }

    x509_ptr ca_cert = pem_to_cert(ca.cert);
    pkey_ptr ca_key  = pem_to_key(ca.key);

    if (!ca_cert || !ca_key)
    {
        error = "Cannot load the CA from the database: " + ssl_error();
        return -2;
    }

    // -------------------------------------------------------------------------
    // Parse and verify the request
    // -------------------------------------------------------------------------
    bio_ptr bio = string_to_bio(csr_pem);

    req_ptr req(bio ? PEM_read_bio_X509_REQ(bio.get(), nullptr, nullptr, nullptr)
                    : nullptr);

    if (!req)
    {
        error = "Cannot parse the certificate request: " + ssl_error();
        return -2;
    }

    pkey_ptr req_key(X509_REQ_get_pubkey(req.get()));

    if (!req_key || X509_REQ_verify(req.get(), req_key.get()) != 1)
    {
        error = "Invalid certificate request signature: " + ssl_error();
        return -2;
    }

    if (EVP_PKEY_is_a(req_key.get(), "RSA"))
    {
        if (EVP_PKEY_get_bits(req_key.get()) < 2048)
        {
            error = "RSA keys must be at least 2048 bits";
            return -2;
        }
    }
    else if (!EVP_PKEY_is_a(req_key.get(), "EC"))
    {
        error = "Unsupported key type in certificate request, use RSA or EC";
        return -2;
    }

    // Only the subjectAltName extension is honored from the request
    exts_ptr req_exts(X509_REQ_get_extensions(req.get()));

    X509_EXTENSION * san = nullptr;

    if (req_exts)
    {
        for (int i = 0; i < sk_X509_EXTENSION_num(req_exts.get()); ++i)
        {
            X509_EXTENSION * ext = sk_X509_EXTENSION_value(req_exts.get(), i);

            int nid = OBJ_obj2nid(X509_EXTENSION_get_object(ext));

            if (nid == NID_subject_alt_name)
            {
                san = ext;
            }
            else
            {
                error = "Unsupported extension in certificate request: ";
                error += OBJ_nid2sn(nid);

                return -2;
            }
        }
    }

    // -------------------------------------------------------------------------
    // Build the certificate, validity and extensions are set by the CA
    // -------------------------------------------------------------------------
    x509_ptr cert(X509_new());

    if (!cert)
    {
        error = "Cannot allocate certificate: " + ssl_error();
        return -2;
    }

    time_t now = time(nullptr);

    time_t not_before = now - 300; // tolerate small clock skew
    time_t not_after  = now + LEAF_VALIDITY;

    uint64_t serial = ca.next_serial;

    X509_set_version(cert.get(), 2);

    ASN1_INTEGER_set_uint64(X509_get_serialNumber(cert.get()), serial);

    ASN1_TIME_set(X509_getm_notBefore(cert.get()), not_before);
    ASN1_TIME_set(X509_getm_notAfter(cert.get()), not_after);

    X509_set_subject_name(cert.get(), X509_REQ_get_subject_name(req.get()));
    X509_set_issuer_name(cert.get(), X509_get_subject_name(ca_cert.get()));

    X509_set_pubkey(cert.get(), req_key.get());

    if (!add_extension(cert.get(), ca_cert.get(), NID_basic_constraints,
                       "critical,CA:FALSE") ||
        !add_extension(cert.get(), ca_cert.get(), NID_key_usage,
                       "critical,digitalSignature,keyEncipherment") ||
        !add_extension(cert.get(), ca_cert.get(), NID_ext_key_usage,
                       "serverAuth") ||
        !add_extension(cert.get(), ca_cert.get(), NID_subject_key_identifier,
                       "hash") ||
        !add_extension(cert.get(), ca_cert.get(), NID_authority_key_identifier,
                       "keyid:always"))
    {
        error = "Cannot set certificate extensions: " + ssl_error();
        return -2;
    }

    string sans;

    if (san != nullptr)
    {
        if (X509_add_ext(cert.get(), san, -1) != 1)
        {
            error = "Cannot copy subjectAltName: " + ssl_error();
            return -2;
        }

        sans = extension_to_string(san);
    }

    if (X509_sign(cert.get(), ca_key.get(), EVP_sha256()) == 0)
    {
        error = "Cannot sign certificate: " + ssl_error();
        return -2;
    }

    cert_pem = pem_encode(cert.get());

    if (cert_pem.empty())
    {
        error = "Cannot encode certificate: " + ssl_error();
        return -2;
    }

    // -------------------------------------------------------------------------
    // Update serial, log the issued certificate and purge old entries
    // -------------------------------------------------------------------------
    ostringstream oss;

    oss << "UPDATE " << ca_table << " SET next_serial = " << (serial + 1)
        << " WHERE oid = 0";

    if (db->exec_wr(oss) != 0)
    {
        error = "Cannot update the CA serial number";
        return -2;
    }

    if (insert_issued(serial, service, target, sans, not_before, not_after) != 0)
    {
        error = "Cannot record the issued certificate";
        return -2;
    }

    oss.str("");

    oss << "DELETE FROM " << issued_table << " WHERE not_after < "
        << (now - LOG_RETENTION);

    db->exec_wr(oss);

    oss.str("");

    oss << "Issued certificate " << serial << " for " << service;

    if (!target.empty())
    {
        oss << "@" << target;
    }

    oss << " [" << name_oneline(X509_REQ_get_subject_name(req.get())) << "] "
        << sans;

    NebulaLog::info("PKI", oss.str());

    return 0;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

int PKI::issued_cb(void * _oss, int num, char ** values, char ** names)
{
    ostringstream * oss = static_cast<ostringstream *>(_oss);

    if (num != 6)
    {
        return -1;
    }

    auto value = [&values](int i) -> string
    {
        return values[i] ? values[i] : "";
    };

    *oss << "<CERTIFICATE>"
         << "<SERIAL>"     << value(0) << "</SERIAL>"
         << "<SERVICE>"    << one_util::escape_xml(value(1)) << "</SERVICE>"
         << "<TARGET>"     << one_util::escape_xml(value(2)) << "</TARGET>"
         << "<SANS>"       << one_util::escape_xml(value(3)) << "</SANS>"
         << "<NOT_BEFORE>" << value(4) << "</NOT_BEFORE>"
         << "<NOT_AFTER>"  << value(5) << "</NOT_AFTER>"
         << "</CERTIFICATE>";

    return 0;
}

/* -------------------------------------------------------------------------- */

int PKI::to_xml(string& xml)
{
    CARecord ca;

    if (select_ca(ca) != 0)
    {
        return -1;
    }

    string subject;

    x509_ptr ca_cert = pem_to_cert(ca.cert);

    if (ca_cert)
    {
        subject = name_oneline(X509_get_subject_name(ca_cert.get()));
    }

    ostringstream oss;

    oss << "<PKI>"
        << "<CA>"
        << "<SUBJECT>"     << one_util::escape_xml(subject) << "</SUBJECT>"
        << "<KEY_TYPE>"    << key_type_to_str(ca.key_type) << "</KEY_TYPE>"
        << "<CREATED>"     << ca.created << "</CREATED>"
        << "<NOT_AFTER>"   << ca.not_after << "</NOT_AFTER>"
        << "<NEXT_SERIAL>" << ca.next_serial << "</NEXT_SERIAL>"
        << "</CA>"
        << "<ISSUED>";

    ostringstream sql;

    sql << "SELECT " << issued_names << " FROM " << issued_table
        << " ORDER BY serial";

    set_callback(static_cast<Callbackable::Callback>(&PKI::issued_cb),
                 static_cast<void *>(&oss));

    int rc = db->exec_rd(sql, this);

    unset_callback();

    oss << "</ISSUED></PKI>";

    if (rc != 0)
    {
        return -2;
    }

    xml = oss.str();

    return 0;
}
