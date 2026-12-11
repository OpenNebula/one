#!/bin/bash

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

if [ -z "${ONE_LOCATION}" ]; then
    LIB_LOCATION=/usr/lib/one
    VAR_LOCATION=/var/lib/one
else
    LIB_LOCATION=$ONE_LOCATION/lib
    VAR_LOCATION=$ONE_LOCATION/var
fi

. $LIB_LOCATION/sh/scripts_common.sh

#-------------------------------------------------------------------------------
# Downloader configuration attributes
#-------------------------------------------------------------------------------
DRIVER_PATH=$(dirname $0)
MARKET_URL=$1

# URL with the context releases
CONTEXT_API="https://api.github.com/repos/OpenNebula/one-apps/releases/latest"
CONTEXT_PKG_URLS=$(curl -s $CONTEXT_API | jq -r '.assets[].browser_download_url')

PKG_RPM="util-linux bash curl bind-utils cloud-utils-growpart parted ruby rubygem-json sudo shadow-utils openssh-server qemu-guest-agent gawk virt-what"
PKG_el8="${PKG_RPM} network-scripts"
PKG_el9=$PKG_RPM
PKG_ORACLE="oracle-epel-release-el" #suffix
PKG_DEB="util-linux bash curl bind9-host cloud-utils parted ruby sudo passwd dbus openssh-server open-vm-tools qemu-guest-agent gawk virt-what" # ifupdown|ifupdown2 acpid|systemd
PKG_APK="util-linux bash curl udev sfdisk parted e2fsprogs-extra sudo shadow ruby bind-tools openssh open-vm-tools qemu-guest-agent gawk virt-what"
PKG_SUSE="util-linux bash curl bind-utils growpart parted parted ruby sudo shadow openssh open-vm-tools qemu-guest-agent gawk virt-what"

# Use frontend DNS during chroot context injection
DNS_CONF="$(cat /etc/resolv.conf || echo 'nameserver 8.8.8.8')"

#Directory used to download packages
TMP_DIR=/var/tmp

#Curl command and options used to download container image
CURL="curl -L"

select_context_package() {
    suffix=$1
    for url in $CONTEXT_PKG_URLS; do
        if [[ "$url" == *$suffix ]]; then
            echo "$url"
            break
        fi
    done

    return 1
}

#-------------------------------------------------------------------------------
# Main container build script
#-------------------------------------------------------------------------------

# Container Image & Context Package Data. First argument is a URL from the
# market place like:
# lxd://https://images.linuxcontainers.org/images/ubuntu/xenial/amd64/default/\
#    ./20181214_07:42/rootfs.tar.xz?size=5120&filesystem=ext4&format=raw
#
# rootfs: https://images.linuxcontainers.org/.../rootfs.tar.xz
# arguments: URL args size=5120&filesystem=ext4&format=raw
# distro:  ubuntu
# version: xenial
# release_date: 20181214_07:42
# output:       /var/tmp/8be34ae7-260e-4677-ba38-bbe756a2912d.tar.xz
# output_raw:   /var/tmp/8be34ae7-260e-4677-ba38-bbe756a2912d.raw
#-------------------------------------------------------------------------------
id=`uuidgen`

url=`echo $MARKET_URL | grep -oP "^"lxd://"\K.*"`
rootfs_url=`echo $url | cut -d '?' -f 1`
arguments=`echo $url | cut -d '?' -f 2`

#Create a shell variable for every argument (size=5219, format=raw...)
for p in ${arguments//&/ }; do
    kvp=( ${p/=/ } );
    k=${kvp[0]};v=${kvp[1]};
    [ -n "$k" -a -n "$v" ] && eval $k=$v;
done

second_extension=`echo $rootfs_url | rev | cut -d "." -f 2 | rev`
if [ "$second_extension" == "tar" ]; then
    extension=`echo $rootfs_url | rev | cut -d "." -f 1,2 | rev`
else
    extension=`echo $rootfs_url | rev | cut -d "." -f 1 | rev`
    if [ ${#extension} -ge 4 ]; then exit 1
    fi
fi

distro=`echo $rootfs_url | cut -d '/' -f 5`
version=`echo $rootfs_url | cut -d '/' -f 6`
release_date=`echo $rootfs_url | cut -d '/' -f 9`

output="$TMP_DIR/$id.$extension"
output_raw="$TMP_DIR/$id.raw"
output_qcow="$TMP_DIR/$id.qcow2"

#Download the Linux Container Appliance and create a filesystem to dump its
#contents
#-------------------------------------------------------------------------------
$CURL $rootfs_url --output $output --silent

qemu-img create -f raw $output_raw ${size}M  > /dev/null 2>&1

case $filesystem in
    "ext4")
        mkfs.ext4 -F $output_raw > /dev/null 2>&1
        ;;
    "xfs")
        mkfs.xfs -f $output_raw > /dev/null 2>&1
        ;;
    *)
        mkfs.ext4 -F $output_raw > /dev/null 2>&1
        ;;
esac

mkdir $TMP_DIR/$id

# Generate contextualization procedure per supported platform.
# The Goal is to install the required context package for each distro
#--------------------------------------------------------------------
# Overview:
# 1- Setup name resolution
# 2- Setup randomness
# 3- Download and install context package
#--------------------------------------------------------------------
terminal="/bin/sh"
image_options=()

# The minimal RPM images reapply systemd presets on first boot.
context_systemd=$(cat <<'EOC'
mkdir -p /etc/systemd/system-preset
cat > /etc/systemd/system-preset/01-opennebula-context.preset <<'EOP'
enable one-context-local.service
enable one-context-online.service
enable one-context.service
enable one-context-reconfigure.timer
EOP
systemctl --root=/ preset one-context-local one-context-online one-context one-context-reconfigure.timer >> /var/log/chroot.log 2>&1
EOC
)

case "$rootfs_url" in
*opensuse*)
    context_pkg=$(select_context_package "suse.noarch.rpm")
    suse_prepare=
    suse_refresh="zypper ref"
    if [[ "$distro/$version" == opensuse/16.* ]]; then
        image_options+=(--kernel-mount)
        suse_refresh="zypper --non-interactive --gpg-auto-import-keys refresh"
        suse_prepare=$(cat <<'EOP'
set -e

# The root filesystem has an empty /dev and GnuPG needs /dev/null.
if [ ! -e /dev/null ]; then
    mknod -m 666 /dev/null c 1 3
    trap 'rm -f /dev/null' EXIT
fi
EOP
)
    fi
    commands=$(cat <<EOC
$suse_prepare

[ -h /etc/resolv.conf ] && rm /etc/resolv.conf
echo "$DNS_CONF" > /etc/resolv.conf

[ ! -e /dev/tty ] && mknod /dev/tty c 5 0  >> /var/log/chroot.log 2>&1

zypper clean >> /var/log/chroot.log 2>&1
$suse_refresh >> /var/log/chroot.log 2>&1

zypper install -ny $PKG_SUSE >> /var/log/chroot.log 2>&1

systemctl enable sshd >> /var/log/chroot.log 2>&1

$CURL $context_pkg -Lfo /root/context.rpm >> /var/log/chroot.log 2>&1
zypper install -ny  --allow-unsigned-rpm /root/context.rpm >> /var/log/chroot.log 2>&1
rm /root/context.rpm

rm /dev/tty
EOC
)
    ;;
*alpine*)
    context_pkg=$(select_context_package "apk")
    terminal="/bin/ash"
    commands=$(cat <<EOC
echo "$DNS_CONF" > /etc/resolv.conf

[ ! -e /dev/random ] && mknod -m 666 /dev/random c 1 8  >> /var/log/chroot.log 2>&1
[ ! -e /dev/urandom ] && mknod -m 666 /dev/urandom c 1 9  >> /var/log/chroot.log 2>&1

apk add $PKG_APK >> /var/log/chroot.log 2>&1

rc-update add sshd >> /var/log/chroot.log 2>&1

$CURL $context_pkg -Lfo /root/context.apk >> /var/log/chroot.log 2>&1
apk add --allow-untrusted /root/context.apk >> /var/log/chroot.log 2>&1
rm /root/context.apk

rm /dev/random /dev/urandom
EOC
)
    ;;
*ubuntu*|*debian*|*devuan*)
    context_pkg=$(select_context_package "deb")
    apt_options=
    if [ "$distro" = devuan ]; then
        apt_options="-o Acquire::Retries=2"
    fi
    commands=$(cat <<EOC
export PATH=\$PATH:/bin:/sbin

rm -f /etc/resolv.conf >> /var/log/chroot.log 2>&1
echo "$DNS_CONF" > /etc/resolv.conf

[ ! -e /dev/random ] && mknod -m 666 /dev/random c 1 8  >> /var/log/chroot.log 2>&1
[ ! -e /dev/urandom ] && mknod -m 666 /dev/urandom c 1 9  >> /var/log/chroot.log 2>&1

# Devuan's unprivileged APT worker needs a writable sink during retries.
if [ "$distro" = devuan ] && [ ! -e /dev/null ]; then
    (umask 000; : > /dev/null)
    devuan_null=yes
fi

apt-get $apt_options update >> /var/log/chroot.log 2>&1
apt-get $apt_options install $PKG_DEB -y >> /var/log/chroot.log 2>&1

$CURL $context_pkg -Lfo /root/context.deb >> /var/log/chroot.log 2>&1
apt-get $apt_options install -y /root/context.deb >> /var/log/chroot.log 2>&1
rm /root/context.deb

if [ "\${devuan_null:-}" = yes ]; then
    rm /dev/null
fi
rm /dev/random /dev/urandom
EOC
)
    ;;
*centos/8*|*almalinux/8*|*rockylinux/8*)
    context_pkg=$(select_context_package "el8.noarch.rpm")
    commands=$(cat <<EOC
echo "$DNS_CONF" > /etc/resolv.conf

[ ! -e /dev/random ] && mknod -m 666 /dev/random c 1 8  >> /var/log/chroot.log 2>&1
[ ! -e /dev/urandom ] && mknod -m 666 /dev/urandom c 1 9  >> /var/log/chroot.log 2>&1

yum install $PKG_RPM -y >> /var/log/chroot.log 2>&1

$CURL $context_pkg -Lfo /root/context.rpm >> /var/log/chroot.log 2>&1
yum install /root/context.rpm -y >> /var/log/chroot.log 2>&1
rm /root/context.rpm

rm /dev/random /dev/urandom
EOC
)
    ;;
*oracle/8*)
    context_pkg=$(select_context_package "el8.noarch.rpm")
    commands=$(cat <<EOC
echo "$DNS_CONF" > /etc/resolv.conf

[ ! -e /dev/random ] && mknod -m 666 /dev/random c 1 8  >> /var/log/chroot.log 2>&1
[ ! -e /dev/urandom ] && mknod -m 666 /dev/urandom c 1 9  >> /var/log/chroot.log 2>&1

yum install ${PKG_ORACLE}8 -y >> /var/log/chroot.log 2>&1
yum install $PKG_el8 -y >> /var/log/chroot.log 2>&1
dnf makecache >> /var/log/chroot.log 2>&1

$CURL $context_pkg -Lfo /root/context.rpm >> /var/log/chroot.log 2>&1
yum install /root/context.rpm -y >> /var/log/chroot.log 2>&1
rm /root/context.rpm

rm /dev/random /dev/urandom
EOC
)
    ;;
*almalinux/10/*|*rockylinux/10/*|*oracle/10/*)
    context_pkg=$(select_context_package "el10.noarch.rpm")
    commands=$(cat <<EOC
[ -h /etc/resolv.conf ] && rm /etc/resolv.conf
echo "$DNS_CONF" > /etc/resolv.conf

[ ! -e /dev/random ] && mknod -m 666 /dev/random c 1 8  >> /var/log/chroot.log 2>&1
[ ! -e /dev/urandom ] && mknod -m 666 /dev/urandom c 1 9  >> /var/log/chroot.log 2>&1

if [ "$distro" = oracle ]; then
    dnf install ${PKG_ORACLE}10 -y >> /var/log/chroot.log 2>&1
fi

dnf install $PKG_RPM NetworkManager -y >> /var/log/chroot.log 2>&1

$CURL $context_pkg -Lfo /root/context.rpm >> /var/log/chroot.log 2>&1
dnf install /root/context.rpm -y >> /var/log/chroot.log 2>&1

$context_systemd

rm /root/context.rpm

rm /dev/random /dev/urandom
EOC
)
    ;;
*fedora*)
    context_pkg=$(select_context_package "fc.noarch.rpm")
    commands=$(cat <<EOC
[ -h /etc/resolv.conf ] && rm /etc/resolv.conf
echo "$DNS_CONF" > /etc/resolv.conf

[ ! -e /dev/random ] && mknod -m 666 /dev/random c 1 8  >> /var/log/chroot.log 2>&1
[ ! -e /dev/urandom ] && mknod -m 666 /dev/urandom c 1 9  >> /var/log/chroot.log 2>&1

dnf install $PKG_RPM NetworkManager systemd-networkd -y >> /var/log/chroot.log 2>&1

$CURL $context_pkg -Lfo /root/context.rpm >> /var/log/chroot.log 2>&1
dnf install /root/context.rpm -y >> /var/log/chroot.log 2>&1

$context_systemd
echo 'disable systemd-networkd-wait-online.service' >> /etc/systemd/system-preset/01-opennebula-context.preset
systemctl --root=/ enable systemd-networkd >> /var/log/chroot.log 2>&1
systemctl --root=/ disable systemd-networkd-wait-online >> /var/log/chroot.log 2>&1

rm /root/context.rpm

rm /dev/random /dev/urandom
EOC
)
    ;;
*amazonlinux/2023/*)
    context_pkg=$(select_context_package "amzn2023.noarch.rpm")
    commands=$(cat <<EOC
[ -h /etc/resolv.conf ] && rm /etc/resolv.conf
echo "$DNS_CONF" > /etc/resolv.conf

[ ! -e /dev/random ] && mknod -m 666 /dev/random c 1 8  >> /var/log/chroot.log 2>&1
[ ! -e /dev/urandom ] && mknod -m 666 /dev/urandom c 1 9  >> /var/log/chroot.log 2>&1

yum install $PKG_RPM -y >> /var/log/chroot.log 2>&1

$CURL $context_pkg -Lfo /root/context.rpm >> /var/log/chroot.log 2>&1
yum install /root/context.rpm -y >> /var/log/chroot.log 2>&1

$context_systemd
echo 'disable systemd-networkd.service' >> /etc/systemd/system-preset/01-opennebula-context.preset
systemctl --root=/ disable systemd-networkd >> /var/log/chroot.log 2>&1
chkconfig network on >> /var/log/chroot.log 2>&1

rm /root/context.rpm

rm /dev/random /dev/urandom
EOC
)
    ;;
*almalinux/9*|*rockylinux/9*|*amazonlinux*)
    context_pkg=$(select_context_package "el9.noarch.rpm")
    commands=$(cat <<EOC
[ -h /etc/resolv.conf ] && rm /etc/resolv.conf
echo "$DNS_CONF" > /etc/resolv.conf

[ ! -e /dev/random ] && mknod -m 666 /dev/random c 1 8  >> /var/log/chroot.log 2>&1
[ ! -e /dev/urandom ] && mknod -m 666 /dev/urandom c 1 9  >> /var/log/chroot.log 2>&1

yum install $PKG_el9 -y >> /var/log/chroot.log 2>&1

$CURL $context_pkg -Lfo /root/context.rpm >> /var/log/chroot.log 2>&1
yum install /root/context.rpm -y >> /var/log/chroot.log 2>&1
rm /root/context.rpm

rm /dev/random /dev/urandom
EOC
)
    ;;
*oracle/9*)
    context_pkg=$(select_context_package "el9.noarch.rpm")
    commands=$(cat <<EOC
echo "$DNS_CONF" > /etc/resolv.conf

[ ! -e /dev/random ] && mknod -m 666 /dev/random c 1 8  >> /var/log/chroot.log 2>&1
[ ! -e /dev/urandom ] && mknod -m 666 /dev/urandom c 1 9  >> /var/log/chroot.log 2>&1

yum install ${PKG_ORACLE}9 -y >> /var/log/chroot.log 2>&1
yum install $PKG_el9 -y >> /var/log/chroot.log 2>&1
dnf makecache >> /var/log/chroot.log 2>&1

$CURL $context_pkg -Lfo /root/context.rpm >> /var/log/chroot.log 2>&1
yum install /root/context.rpm -y >> /var/log/chroot.log 2>&1
rm /root/context.rpm

rm /dev/random /dev/urandom
EOC
)
    ;;
*)

    commands=$(cat <<EOC
echo "$distro-$version is not supported by OpenNebula context" > /root/opennebula_context.log
EOC
)
    ;;
esac

# Create raw image with container and context
#-------------------------------------------------------------------------------
MK_CONTAINER=$LIB_LOCATION/sh/create_container_image.sh

case "$distro/$version" in
    almalinux/[89]|oracle/[89]|rockylinux/[89])
        image_options+=(--shadow-owner-read)
        ;;
esac

image_status=0
cat << EOF | sudo -n "$MK_CONTAINER" "$TMP_DIR" "$id" "$extension" "$terminal" "${image_options[@]}" || image_status=$?
$commands
EOF


if [ "$image_status" -eq 0 ]; then
    if [ "$format" == "qcow2" ]; then
        qemu-img convert -f raw -O qcow2 $output_raw $output_qcow > /dev/null 2>&1
        cat $output_qcow
    else
        cat $output_raw
    fi
fi

# Clean up files & dirs
#-------------------------------------------------------------------------------
[ -f $output ] && rm -f $output > /dev/null 2>&1
[ -n "$id" -a -d $TMP_DIR/$id ] && rm -rf $TMP_DIR/$id > /dev/null 2>&1
[ -f $output_raw ] && rm -f $output_raw > /dev/null 2>&1
[ -f $output_qcow ] && rm -f $output_qcow > /dev/null 2>&1

exit "$image_status"
