#!/bin/sh

# Without options this is a best-effort RPM post-install helper.
# Explicit options report failures so one-deploy can react to them.
set -eu

usage() {
    echo 'Usage: gen-mycnf.sh [--socket PATH] [--user USER] [--migrate | --migrate-legacy SHA256] [ONED_CONF [MYCNF]]'
}

fail() {
    printf '%s\n' "gen-mycnf: $*" >&2
    exit 1
}

socket=
db_user=
migrate=
legacy_sha=
while [ "$#" -gt 0 ]; do
    case "$1" in
        --socket)
            if [ "$#" -lt 2 ] || [ -z "$2" ]; then
                fail 'Missing socket path'
            fi
            socket=$2
            shift 2 ;;
        --user)
            if [ "$#" -lt 2 ] || [ -z "$2" ]; then
                fail 'Missing database user'
            fi
            db_user=$2
            shift 2 ;;
        --migrate)
            [ -z "$migrate" ] || fail 'Specify only one migration mode'
            migrate=managed
            shift ;;
        --migrate-legacy)
            [ "$#" -ge 2 ] || fail 'Missing SHA256 of the existing file'
            [ -z "$migrate" ] || fail 'Specify only one migration mode'
            migrate=legacy
            legacy_sha=$2
            case "$legacy_sha" in
                *[!0-9a-f]*|'') fail 'Expected a lowercase SHA256 digest' ;;
            esac
            [ "${#legacy_sha}" -eq 64 ] || fail 'Expected a lowercase SHA256 digest'
            shift 2 ;;
        --help) usage; exit 0 ;;
        --) shift; break ;;
        -*) fail "Unknown option: $1" ;;
        *) break ;;
    esac
done
[ "$#" -le 2 ] || fail 'Too many positional arguments'
explicit=$socket$db_user$migrate

ONED_CONF="${1:-/etc/one/oned.conf}"
MYCNF="${2:-/var/lib/one/.my.cnf}"
marker='# Managed by OpenNebula gen-mycnf.sh; payload-sha256='

if [ -z "$explicit" ] && { [ -e "$MYCNF" ] || [ -L "$MYCNF" ]; }; then
    exit 0
fi

aug_get() {
    _out=$(augtool -A 2>/dev/null <<AUGEOF || :
set /augeas/load/Oned/lens Oned.lns
set /augeas/load/Oned/incl $ONED_CONF
load
get /files$ONED_CONF/DB/$1
AUGEOF
)
    case "$_out" in
        *' = '*) ;;
        *) return 0 ;;
    esac
    _val=${_out#* = }
    case "$_val" in
        \"*\") _val=${_val#\"}; _val=${_val%\"} ;;
    esac
    printf '%s' "$_val"
}

if [ -z "$socket" ] || [ -z "$db_user" ]; then
    if [ ! -f "$ONED_CONF" ] || ! command -v augtool >/dev/null 2>&1 ||
        [ "$(aug_get BACKEND)" != mysql ]; then
        [ -z "$explicit" ] && exit 0
        fail 'Cannot read MySQL configuration from oned.conf; specify --socket and --user'
    fi
    if [ -z "$socket" ]; then
        socket=$(aug_get SOCKET)
    fi
    if [ -z "$db_user" ]; then
        db_user=$(aug_get USER)
    fi
fi

if [ -z "$db_user" ]; then
    [ -z "$explicit" ] && exit 0
    fail 'No database user in oned.conf; specify --user'
fi

if [ -z "$socket" ] && [ -n "$migrate" ]; then
    fail 'Migration requires DB/SOCKET or --socket'
fi

# Restrict generated values to a single INI line. Socket mode accepts ordinary
# Unix socket paths and database usernames without INI metacharacters.
if [ -n "$socket" ]; then
    case "$socket" in
        /*) ;;
        *) fail 'Use an absolute socket path' ;;
    esac
    case "$db_user" in
        *[!a-zA-Z0-9_.@-]*) fail 'Unsupported character in database user' ;;
    esac
    case "$socket" in
        *[!a-zA-Z0-9_./@-]*) fail 'Unsupported character in socket path' ;;
    esac
fi

umask 077
mkdir -p "$(dirname "$MYCNF")"
tmp=$(mktemp "${MYCNF}.XXXXXX")
trap 'rm -f -- "$tmp"' EXIT
trap 'exit 1' HUP INT TERM

if [ -n "$socket" ]; then
    payload=$(printf '[client]\nuser = %s\nsocket = %s' "$db_user" "$socket")
else
    payload=$(printf '[client]\nuser = %s\npassword = %s' "$db_user" "$(aug_get PASSWD)")
fi
sum=$(printf '%s\n' "$payload" | sha256sum)
printf '%s%s\n%s\n' "$marker" "${sum%% *}" "$payload" > "$tmp"

if getent passwd oneadmin >/dev/null 2>&1; then
    chown oneadmin:oneadmin "$tmp"
fi
chmod 600 "$tmp"

if [ -e "$MYCNF" ] || [ -L "$MYCNF" ]; then
    if [ ! -f "$MYCNF" ] || [ -L "$MYCNF" ]; then
        fail "Refusing to replace $MYCNF"
    fi
    cmp -s "$tmp" "$MYCNF" && exit 0
    case "$migrate" in
        managed)
            IFS= read -r header < "$MYCNF" || fail "Cannot read $MYCNF"
            old_sum=$(tail -n +2 "$MYCNF" | sha256sum)
            [ "$header" = "$marker${old_sum%% *}" ] || fail "Preserving unmanaged or edited file: $MYCNF"
            ;;
        legacy)
            old_sum=$(sha256sum < "$MYCNF")
            [ "${old_sum%% *}" = "$legacy_sha" ] || fail "Preserving file with different checksum: $MYCNF"
            ;;
        *)
            [ -z "$explicit" ] && exit 0
            fail "Preserving existing file: $MYCNF (use an explicit migration option)"
            ;;
    esac
    mv -fT -- "$tmp" "$MYCNF"
else
    # Link into place without replacing a file created concurrently.
    ln -T -- "$tmp" "$MYCNF"
fi
