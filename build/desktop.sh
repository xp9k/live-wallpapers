#!/bin/sh
# Shows the wallpapers of a package in a real Plasma session of MOS 12 / MOS 13: installs the RPM
# from dist/, selects each scene on a virtual screen and changes the hour and the version of the
# scene in its settings. The pictures and the messages of Plasma and the pages are left in
# .cache/desktop/<package>. Run as root in the matching container after rpm.sh, see build.ps1.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
usage() { echo 'Usage: desktop.sh mos12|mos13 package scene...' >&2; exit 2; }
test $# -ge 3 || usage
target=$1
name=$2
case "$target" in mos12|mos13) ;; *) usage ;; esac
out="$root/.cache/desktop/$name"

if [ "$(id -u)" = 0 ]; then
    rpm -Uvh "$root/dist/$name"-[0-9]*."$target".noarch.rpm
    mkdir -p "$out"
    useradd -m tester
    install -d -m 700 -o tester /tmp/tester
    Xvfb :9 -screen 0 1280x720x24 -noreset &
    # Without a video card: Mesa draws on the processor, and Qt WebEngine is told to accept that.
    # The shared memory of a container is too small for the pictures of the scenes.
    exec su tester -c "export HOME=/home/tester XDG_RUNTIME_DIR=/tmp/tester DISPLAY=:9 LIBGL_ALWAYS_SOFTWARE=1 \
        QT_FORCE_STDERR_LOGGING=1 QT_LOGGING_RULES='js*=true' QTWEBENGINE_DISABLE_SANDBOX=1 QTWEBENGINE_CHROMIUM_FLAGS='--ignore-gpu-blocklist --disable-gpu-compositing --disable-dev-shm-usage'; \
        exec dbus-run-session -- sh '$0' $*"
fi
shift 2

plasma() {
    dbus-send --session --print-reply=literal --dest=org.kde.plasmashell /PlasmaShell \
        org.kde.PlasmaShell.evaluateScript string:"$1"
}
# Selects a wallpaper and writes its settings.
choose() {
    plasma "desktops().forEach(function(d) {
        d.wallpaperPlugin = '$1';
        d.currentConfigGroup = ['Wallpaper', '$1', 'General'];
        $2
    })" >/dev/null
}
# Hour and version of the scene. The version is written first: the 3D scene must not draw the new hour.
# A scene with a single version is called "only" and has no such setting.
settings() {
    version="d.writeConfig('mode', '$2');"
    if [ "$2" = only ]; then version=; fi
    choose "$id" "$version
        d.writeConfig('quality', '$quality'); d.writeConfig('fps', 15);
        d.writeConfig('timeMode', 'manual'); d.writeConfig('hour', $1); $3"
}
# Takes pictures of the desktop, without the panel, until one passes the test.
# Drawn on the processor, a scene takes a while to load.
picture() {
    tries=200
    while [ $tries -gt 0 ]; do
        sleep 2
        import -window root -crop 1280x660+0+0 +repage "$out/$target-$1.png"
        if [ "$(identify -format "%[fx:$2]" "$out/$target-$1.png")" = 1 ]; then echo "$target: $1"; return; fi
        tries=$((tries - 1))
    done
    echo "$target: no $1 after a long wait, see .cache/desktop/$name" >&2
    exit 1
}
kwin_x11 >/dev/null 2>&1 &
plasmashell >"$out/$target.log" 2>&1 &
tries=60
until plasma 'print(desktops().length)' 2>/dev/null | grep -q '[1-9]'; do
    tries=$((tries - 1)); test $tries -gt 0 || { echo 'Plasma has not started.' >&2; exit 1; }
    sleep 1
done
for scene in "$@"; do
    # Only a living scene turns blue or dark in the moonlight: the still picture and the
    # loading screen keep the colours of the day.
    midnight=1 noon=13 quality=eco more= versions='3d 2.5d'
    night='mean.b>1.2*mean.r&&mean>.03?1:0' day='mean.b<mean.r&&mean>.15?1:0'
    case "$scene" in
        beach) id=org.xp9k.beach midnight=22 noon=12 more="d.writeConfig('weather', 'sunny');"
            night='mean<.28&&mean>.025&&mean.b>1.3*mean.r?1:0' day='mean>.35&&mean.b>mean.r?1:0' ;;
        # Windows and the fir keep the night partly warm: it is told from the still picture of the dusk by its darkness.
        castle) id=org.xp9k.castle versions=only noon=12
            night='mean<.22&&mean>.03?1:0' day='mean>.42?1:0' ;;
        cave) id=org.xp9k.cave ;;
        # The lamps keep the night warm: it is darker than the still picture of the evening and
        # brighter than its blur while the scene is loading. Only the day is less yellow.
        ny) id=org.ny.livewallpaper versions=only
            night='mean>.2&&mean<.26?1:0' day='mean>.25&&mean.r<1.45*mean.b?1:0' ;;
        tlou) id=org.tlou.stillalive ;;
        # The still picture and the loading screen are dark at night too, but only the living reef
        # turns this blue without the moon.
        ocean) id=org.xp9k.oceanparadise midnight=23 noon=12 quality=low
            more="d.writeConfig('minute', 0); d.writeConfig('moon', 'new');"
            night='mean<.16&&mean>.02&&mean.b>2.3*mean.r?1:0' day='mean>.25?1:0' ;;
        # The still picture is green at any hour, and so is the colour of the empty page. Only the
        # living station turns blue in the moonlight and orange before the sunset, at 17:30.
        station) id=org.xp9k.station versions=only noon=17.5
            night='mean.b>1.03*mean.g&&mean>.08&&mean<.28?1:0' day='mean.r>1.25*mean.b&&mean>.25?1:0' ;;
        *) echo "Unknown scene: $scene" >&2; exit 2 ;;
    esac
    # The picture of the scene before must not pass for this one.
    choose org.kde.color "d.writeConfig('Color', '0,0,0');"
    picture blank 'mean<.01?1:0'
    for mode in $versions; do
        settings $midnight $mode "$more"
        picture "$scene-night-$mode" "$night"
        settings $noon $mode "$more"
        picture "$scene-day-$mode" "$day"
    done
done
rm -f "$out/$target-blank.png"
if grep 'Wallpaper:' "$out/$target.log"; then exit 1; fi
echo "PASS $target $name: $* follow their settings in Plasma"
