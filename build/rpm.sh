#!/bin/sh
# Builds the MOS 12 / MOS 13 RPM of a package from the sources prepared by build/build.cjs, then
# tests a real transaction (dependencies included), reinstall, file verification and removal.
# Run as root in the matching container, see build.ps1.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
target=${1:-}
name=${2:-live-wallpapers}
case "$target" in
    mos12) plasma=5; engine=lib64qt5webengine5 ;;
    mos13) plasma=6; engine=lib64Qt6WebEngineQuick ;;
    *) echo 'Usage: rpm.sh mos12|mos13 [package]' >&2; exit 2 ;;
esac
spec="$root/.cache/rpm/$name/$name.spec"
archive="$root/.cache/rpm/$name/$target.tar.gz"
test -s "$spec" && test -s "$archive" || { echo "Run build/build.cjs for $name first." >&2; exit 1; }
version=$(sed -n 's/^Version:[[:space:]]*//p' "$spec")
release=$(sed -n 's/^Release:[[:space:]]*\([0-9][0-9]*\).*/\1/p' "$spec")

# The build tree stays on a Linux filesystem: file modes do not survive /mnt.
top=$(mktemp -d /tmp/wallpaper-rpm.XXXXXX)
trap 'rm -rf "$top"' EXIT
mkdir -p "$top/SOURCES" "$top/BUILD" "$top/BUILDROOT" "$top/RPMS"
cp "$archive" "$top/SOURCES/$name-$version.tar.gz"
rpmbuild --define "_topdir $top" --define "plasma $plasma" --define "dist .$target" \
    --define '_buildhost localhost' --define '_binary_payload w6.gzdio' \
    --define '_build_name_fmt %%{ARCH}/%%{NAME}-%%{VERSION}-%%{RELEASE}.%%{ARCH}.rpm' -bb "$spec"
rpm_file="$top/RPMS/noarch/$name-$version-$release.$target.noarch.rpm"

rpm -K --nosignature "$rpm_file"
test "$(rpm -qp --queryformat '%{ARCH}' "$rpm_file")" = noarch
test -z "$(rpm -qp --scripts "$rpm_file")"
rpm -qp --requires "$rpm_file" | grep -q "^$engine >= "
# Only the wallpapers of this package, its docs and licenses.
tar -xzf "$archive" -C "$top"
wallpapers="$top/$name-$version/wallpapers"
installed=/usr/share/plasma/wallpapers
ids=$(ls "$wallpapers")
rpm -qpl "$rpm_file" | awk -v a="$installed" -v ids="$(echo $ids)" -v n="$name" '
    BEGIN { count = split(ids, id, " ") }
    { ok = index($0, "/usr/share/doc/" n) == 1 || index($0, "/usr/share/licenses/" n) == 1
      for (i = 1; i <= count; i++) if ($0 == a "/" id[i] || index($0, a "/" id[i] "/") == 1) ok = 1
      if (!ok) { print "Unexpected file: " $0; bad = 1 } }
    END { exit bad }'

# A real transaction: Plasma and Qt WebEngine of this system satisfy the dependencies.
rpm -Uvh "$rpm_file"
rpm -V "$name"
for id in $ids; do diff -r "$wallpapers/$id" "$installed/$id"; done
rpm -Uvh --replacepkgs "$rpm_file"
rpm -V "$name"
rpm -e "$name"
for id in $ids; do test ! -e "$installed/$id"; done

mkdir -p "$root/dist"
cp "$rpm_file" "$root/dist/"
echo "PASS $target $name:" $ids "- digests, dependencies, contents, install, reinstall, verification, removal"
