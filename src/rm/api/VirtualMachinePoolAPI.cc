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

#include "VirtualMachinePoolAPI.h"
#include "NebulaUtil.h"

#include <memory>

using namespace std;

const int ALL_VM   = -2;
const int NOT_DONE = -1;

namespace
{
    struct SearchExpression
    {
        string path;
        string op;
        string value;

        bool is_substring() const
        {
            return op == "=";
        }

        bool is_exclusion() const
        {
            return op == "!=";
        }

        bool is_numeric() const
        {
            return op.starts_with('<') || op.starts_with('>');
        }
    };

    // Each template attribute may have one numeric index or wildcard.
    constexpr char PATH_PATTERN[] = R"(VM(\.[[:alnum:]_]+(\[([0-9]+|\*)\])?)+)";

    // Use the same grammar for the query operand and the stored JSON string.
    constexpr char NUMBER_PATTERN[] =
        "^[+-]?([0-9]+([.][0-9]*)?|[.][0-9]+)([eE][+-]?[0-9]+)?$";

    bool parse_search_expression(const string& expression, SearchExpression& search)
    {
        auto op_pos = expression.find_first_of("<>=");

        if (op_pos != string::npos)
        {
            // Treat '!' as part of the operator only in '!='.
            if (op_pos > 0 && expression[op_pos] == '=' && expression[op_pos - 1] == '!')
            {
                --op_pos;
            }

            const bool two_chars = op_pos + 1 < expression.size() && expression[op_pos + 1] == '=';

            search.op   = expression.substr(op_pos, two_chars ? 2 : 1);
            search.path = one_util::trim(expression.substr(0, op_pos));
        }

        // Only VM paths opt into the new operators. Keep legacy '=' searches.
        if (op_pos == string::npos || (!search.is_substring() && !search.path.starts_with("VM.")))
        {
            search.path  = "*";
            search.op    = "=";
            search.value = one_util::trim(expression);
        }
        else
        {
            search.value = one_util::trim(expression.substr(op_pos + search.op.size()));
        }

        if (search.path.empty() || search.value.empty())
        {
            return false;
        }

        // Preserve legacy substring and whole-body searches.
        if (search.is_substring())
        {
            return true;
        }

        static const regex path_pattern(PATH_PATTERN);
        static const regex number_pattern(NUMBER_PATTERN);

        if (!regex_match(search.path, path_pattern))
        {
            return false;
        }

        return !search.is_numeric() || regex_match(search.value, number_pattern);
    }

    // For wildcard != the caller negates EXISTS around the positive match.
    void build_match(const string& field, const SearchExpression& search, ostringstream& filter)
    {
        // JSON_TABLE and JSON_UNQUOTE can use different collations. Compare
        // exact strings consistently, including case and leading zeros.
        if (!search.is_numeric())
        {
            filter << "CAST(" << field << " AS BINARY) = '" << search.value << "'";
            return;
        }

        // A plain CAST would also accept "10GB" as 10 and "auto" as 0.
        filter << "CASE WHEN " << field << " REGEXP '" << NUMBER_PATTERN
               << "' THEN CAST(" << field << " AS DECIMAL(65,30)) END "
               << search.op << " " << search.value;
    }

    // Template::to_json can store a single attribute as a scalar or object.
    // Treat either as a one-element array and missing or null values as empty.
    string array_source(const string& path)
    {
        const string parent = "JSON_EXTRACT(body_json, '$." + path + "')";

        return "CASE COALESCE(JSON_TYPE(" + parent + "), 'NULL')"
               " WHEN 'NULL' THEN JSON_ARRAY()"
               " WHEN 'ARRAY' THEN " + parent +
               " ELSE JSON_ARRAY(" + parent + ") END";
    }

    bool build_search_filter(const SearchExpression& search, bool json_table,
                             ostringstream& filter)
    {
        const auto wildcard = search.path.find("[*]");

        if (wildcard != string::npos)
        {
            const string source = array_source(search.path.substr(0, wildcard));
            const string path   = "$" + search.path.substr(wildcard);

            if (search.is_substring())
            {
                // Match individual strings with the same case sensitivity as JSON_UNQUOTE.
                filter << "JSON_SEARCH(CONVERT(" << source << " USING utf8mb4) COLLATE utf8mb4_bin,"
                       << " 'one', '%" << search.value << "%', NULL, '" << path << "') IS NOT NULL";
                return true;
            }

            if (!json_table)
            {
                return false;
            }

            // Each condition can match a different element. For !=, exclude
            // the VM if any element equals the operand.
            filter << (search.is_exclusion() ? "NOT EXISTS (" : "EXISTS (")
                   << "SELECT 1 FROM JSON_TABLE(" << source << ", '" << path
                   << "' COLUMNS (raw_value LONGTEXT PATH '$' NULL ON EMPTY NULL ON ERROR))"
                   << " AS elem WHERE ";
            build_match("elem.raw_value", search, filter);
            filter << ")";
            return true;
        }

        const string field = "JSON_UNQUOTE(JSON_EXTRACT(body_json, '$." + search.path + "'))";

        if (search.is_substring())
        {
            filter << field << " LIKE '%" << search.value << "%'";
        }
        else if (search.is_exclusion())
        {
            // A missing path satisfies !=, just like an empty wildcard result.
            filter << "COALESCE(CAST(" << field << " AS BINARY) <> '" << search.value << "', TRUE)";
        }
        else
        {
            build_match(field, search, filter);
        }

        return true;
    }
}

/* -------------------------------------------------------------------------- */
/* API                                                                        */
/* -------------------------------------------------------------------------- */

Request::ErrorCode VirtualMachinePoolAPI::info(int filter_flag,
                                               int start_id,
                                               int end_id,
                                               int state,
                                               const std::string& json_query,
                                               std::string& xml,
                                               RequestAttributes& att)
{
    if (!json_query.empty() && !vmpool->supports(SqlDB::SqlFeature::JSON_QUERY))
    {
        att.resp_msg = "JSON query search is not supported by the SQL backend";

        return Request::INTERNAL;
    }

    ostringstream and_filter;

    if (( state < ALL_VM ) ||
        ( state > VirtualMachine::CLONING_FAILURE ))
    {
        att.resp_msg = "Incorrect state filter " + to_string(state);

        return Request::RPC_API;
    }

    switch (state)
    {
        case ALL_VM:
            break;

        case NOT_DONE:
            and_filter << "state <> " << VirtualMachine::DONE;
            break;

        default:
            and_filter << "state = " << state;
            break;
    }

    if ( !json_query.empty() )
    {
        // split() omits the final empty condition after a trailing delimiter.
        if (json_query.back() == '&')
        {
            att.resp_msg = "Malformed search expression: empty condition after '&'";

            return Request::RPC_API;
        }

        const auto free_str = [this](char *str) { vmpool->free_str(str); };
        const auto escape   = [&](string& value)
        {
            unique_ptr<char, decltype(free_str)> escaped(vmpool->escape_str(value), free_str);

            if (!escaped)
            {
                return false;
            }

            value = escaped.get();
            return true;
        };

        const bool json_table = vmpool->supports(SqlDB::SqlFeature::JSON_TABLE);

        for (const auto& key : one_util::split(json_query, '&', false))
        {
            SearchExpression search;

            if (!parse_search_expression(key, search))
            {
                att.resp_msg = "Malformed search expression: " + key;

                return Request::RPC_API;
            }

            if (!escape(search.path) || !escape(search.value))
            {
                att.resp_msg = "Error building search query";

                return Request::INTERNAL;
            }

            if (and_filter.tellp() > 0)
            {
                and_filter << " AND ";
            }

            if (!build_search_filter(search, json_table, and_filter))
            {
                att.resp_msg = "Wildcard comparisons require JSON_TABLE support";

                return Request::RPC_API;
            }
        }
    }

    return dump(att, filter_flag, start_id, end_id, and_filter.str(), "", xml);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

Request::ErrorCode VirtualMachinePoolAPI::info_extended(int filter_flag,
                                                        int start_id,
                                                        int end_id,
                                                        int state,
                                                        const std::string& json_query,
                                                        std::string& xml,
                                                        RequestAttributes& att)
{
    extended = true;

    return info(filter_flag, start_id, end_id, state, json_query, xml, att);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

Request::ErrorCode VirtualMachinePoolAPI::info_set(const std::string& ids_str,
                                                   bool _extended,
                                                   std::string& xml,
                                                   RequestAttributes& att)
{
    extended = _extended;

    ostringstream and_filter;
    std::set<unsigned int> ids;

    one_util::split_unique(ids_str, ',', ids);

    if (ids.empty())
    {
        xml = "<VM_POOL></VM_POOL>";

        return Request::SUCCESS;
    }

    and_filter << "oid in (" << one_util::join(ids, ',') << ")";

    return dump(att, -2, -1, -1, and_filter.str(), "", xml);
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

Request::ErrorCode VirtualMachinePoolAPI::monitoring(int filter_flag,
                                                     int seconds,
                                                     std::string& xml,
                                                     RequestAttributes& att)
{
    string where;

    if ( filter_flag < PoolSQL::GROUP )
    {
        att.resp_msg = "Incorrect filter_flag";

        return Request::RPC_API;
    }

    where_filter(att, filter_flag, -1, -1, "", "", false, false, false, where);

    int rc = vmpool->dump_monitoring(xml, where, seconds);

    if ( rc != 0 )
    {
        att.resp_msg = "Internal error";

        return Request::INTERNAL;
    }

    return Request::SUCCESS;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

Request::ErrorCode VirtualMachinePoolAPI::accounting(int filter_flag,
                                                     int time_start,
                                                     int time_end,
                                                     std::string& xml,
                                                     RequestAttributes& att)
{
    string where;
    int rc;

    if ( filter_flag < PoolSQL::GROUP )
    {
        att.resp_msg = "Incorrect filter_flag";

        return Request::RPC_API;
    }

    where_filter(att, filter_flag, -1, -1, "", "", false, false, false, where);

    rc = vmpool->dump_acct(xml, where, time_start, time_end);

    if ( rc != 0 )
    {
        att.resp_msg = "Internal error";

        return Request::INTERNAL;
    }

    return Request::SUCCESS;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

Request::ErrorCode VirtualMachinePoolShowbackCalculateAPI::showback_calc(int start_month,
                                                                         int start_year,
                                                                         int end_month,
                                                                         int end_year,
                                                                         RequestAttributes& att)
{
    if ( att.gid != 0 )
    {
        att.resp_msg = "Action reserved for group 0 only";

        return Request::AUTHORIZATION;
    }

    int rc = vmpool->calculate_showback(start_month, start_year,
                                        end_month, end_year,
                                        att.resp_msg);

    if (rc != 0)
    {
        return Request::AUTHORIZATION;
    }

    return Request::SUCCESS;
}

/* -------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------- */

Request::ErrorCode VirtualMachinePoolAPI::showback_list(int filter_flag,
                                                        int start_month,
                                                        int start_year,
                                                        int end_month,
                                                        int end_year,
                                                        std::string& xml,
                                                        RequestAttributes& att)
{
    string where;

    if ( filter_flag < PoolSQL::GROUP )
    {
        att.resp_msg = "Incorrect filter_flag";

        return Request::RPC_API;
    }

    where_filter(att, filter_flag, -1, -1, "", "", false, false, false, where);

    int rc = vmpool->dump_showback(xml,
                                   where,
                                   start_month,
                                   start_year,
                                   end_month,
                                   end_year);

    if ( rc != 0 )
    {
        att.resp_msg = "Internal error";

        return Request::INTERNAL;
    }

    return Request::SUCCESS;
}
