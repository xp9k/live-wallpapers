# One spec for every package and both systems. build/build.cjs fills in the fields between @ signs, build/rpm.sh
# passes --define "plasma 5" (MOS 12) or "plasma 6" (MOS 13).
%{!?plasma:%global plasma 6}
%global wallpapers %{_datadir}/plasma/wallpapers

Name:           @NAME@
Version:        @VERSION@
Release:        1%{?dist}
Summary:        @TITLE@: animated wallpaper for KDE Plasma %{plasma}
Summary(ru):    @TITLE@: живые обои для KDE Plasma %{plasma}
Group:          Graphical desktop/KDE
# three.js inside the wallpapers is MIT. Scenes without a license of their own are "Unknown".
License:        @LICENSE@
URL:            https://github.com/xp9k/live-wallpapers
Source0:        %{name}-%{version}.tar.gz
BuildArch:      noarch
@RELATIONS@
%if %{plasma} == 5
Requires:       plasma5-workspace >= 5.27
Requires:       qt5-qtdeclarative >= 5.15
Requires:       lib64qt5-qtquick-qml >= 5.15
Requires:       lib64qt5-qtquickcontrols2-qml >= 5.15
Requires:       lib64qt5webengine5 >= 5.15
# Without any text font Qt WebEngine 5 aborts and takes plasmashell with it.
Requires:       fonts-ttf-dejavu
Requires:       lib64plasma-workspace-qml >= 5.27
%else
Requires:       plasma6-workspace >= 6.0
Requires:       qt6-qtdeclarative >= 6.4
Requires:       lib64Qt6WebEngineQuick >= 6.4
Requires:       lib64plasma6-workspace-qml >= 6.0
%endif
AutoReqProv:    no

%description
@ABOUT_EN@

Rendered inside Plasma by Qt WebEngine with WebGL 2, offline. The light follows
the computer clock. The animation pauses while a maximized or fullscreen window
covers the screen.
@SETTINGS_EN@

%description -l ru
@ABOUT_RU@

Отрисовка внутри Plasma средствами Qt WebEngine и WebGL 2, без интернета. Свет
следует часам компьютера. Анимация останавливается, пока экран закрыт
развёрнутым или полноэкранным окном.
@SETTINGS_RU@

%prep
%setup -q

%install
install -d %{buildroot}%{wallpapers}
cp -a wallpapers/. %{buildroot}%{wallpapers}/
find %{buildroot}%{wallpapers} -type d -exec chmod 0755 {} +
find %{buildroot}%{wallpapers} -type f -exec chmod 0644 {} +

%check
for wallpaper in %{buildroot}%{wallpapers}/*; do
    test -s "$wallpaper/metadata.json"
    test -s "$wallpaper/contents/web/main.js"
    test -s "$wallpaper/contents/web/picture.js"
done

%files
%license licenses/*
%doc doc/*
%{wallpapers}/*

%changelog
* Fri Jan 01 2027 xp9k (https://github.com/xp9k) - 2.6.2-1
- Station: improve the Shiba Inu and cat's paw placement and body movement
  when walking, sitting, stretching and scratching behind the ear.

* Tue Dec 29 2026 xp9k (https://github.com/xp9k) - 2.6.1-1
- Beach: clouds move, grow and fade, and are reflected in the sea and on the wet sand,
  in 3D and 2.5D. The shadow of the palm stays at the foot of its trunk.

* Mon Dec 28 2026 xp9k (https://github.com/xp9k) - 2.6.0-1
- New scene: Winter Castle, the yard of an old castle in winter, with a living fir,
  garlands and snow from clear air to a blizzard.
- Beach: waves curl over, strike the water and break along the crest, with currents and
  spray. New setting for the weather, from sunshine to a thunderstorm.
- Station: the animals have more moves and repeat themselves less, the owl sits down
  properly, the distant firs sway in the wind.

* Sun Dec 27 2026 xp9k (https://github.com/xp9k) - 2.5.1-1
- In Station the cat shifts its weight as it climbs the branch and steps
  across the gap to the roof. Its paws stay in place while bearing weight.

* Sat Dec 26 2026 xp9k (https://github.com/xp9k) - 2.5.0-1
- New scene: Station, an abandoned country station painted in anime style, with wind,
  small animals, clouds and the light of the whole day.

* Sat Dec 26 2026 xp9k (https://github.com/xp9k) - 2.4.1-1
- Cave: the 3D version no longer stops the whole desktop at the start and after a change of the
  resolution. The light is prepared in short pieces, and the first picture already has a
  resolution that the graphics card can keep up with.
- The settings dialog is the same in all scenes, with tabs for time and light, the scene and
  the drawing. Settings of the 3D version are hidden for 2.5D. Saved settings are kept.

* Fri Dec 25 2026 xp9k (https://github.com/xp9k) - 2.4.0-1
- Ocean Paradise: the 3D version is a new reef with real geometry: grown corals, sea fans,
  anemones, ten kinds of fish, waves seen from below, sun rays and light on the sand.
- Ocean Paradise: new settings for the moon, clouds, depth, clarity of the water, waves,
  current, rays, fish, plankton, bubbles, glow at night, brightness and sway of the camera,
  and more ways to lower the load on the graphics card. A whole day in two minutes.
- Ocean Paradise: the 2.5D version follows those that suit it. Saved settings are kept.

* Fri Dec 25 2026 xp9k (https://github.com/xp9k) - 2.3.0-1
- Beach: new settings for the direction of the sunrise (full circle), the phase of the moon
  and the amount of clouds, in the 3D and the 2.5D version.
- Beach: the moon follows the path of the sun, by its phase. It no longer rises where the sun
  has set, and with the half moon of the defaults the second half of the night is dark.
- Beach: no path of the sun on the water after sunset.

* Fri Dec 25 2026 xp9k (https://github.com/xp9k) - 2.2.0-1
- New scene: New Year. It takes the place of the separate ny-wallpaper package and
  keeps its saved settings.
- Settings that lower the load on the graphics card in the 3D versions: overall load,
  resolution, edges, water, haze and light beams, shadows, light on still objects.
- Beach: the sun goes round on a true circle. It rises over the land behind the viewer and
  sets over the sea, instead of turning back at noon.

* Fri Dec 25 2026 xp9k (https://github.com/xp9k) - 2.1.0-1
- New scene: Beach, with a 3D and a light 2.5D version.
- Cave and TLOU keep their full resolution when the chosen frame rate is above that of the
  display, and give everything back when the version of the scene is switched.

* Thu Dec 24 2026 xp9k (https://github.com/xp9k) - 2.0.0-1
- Cave, Ocean Paradise and TLOU are built from one project: one common package with all
  scenes, or a separate package for each. Saved settings are kept.
