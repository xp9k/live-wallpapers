# Живые обои: MOS 12 и MOS 13

Установить RPM для своей системы из папки с файлом:

```sh
sudo dnf install ./live-wallpapers-*.mos12.noarch.rpm   # MOS 12, KDE Plasma 5.27
sudo dnf install ./live-wallpapers-*.mos13.noarch.rpm   # MOS 13, KDE Plasma 6
```

Затем открыть **Настройки рабочего стола > Тип обоев** и выбрать обои по названию.
Пакет устанавливается для всех пользователей в `/usr/share/plasma/wallpapers`. Он не меняет
текущий фон и не перезапускает Plasma.

Нужен Qt WebEngine из штатного репозитория (`lib64qt5webengine5` в MOS 12,
`lib64Qt6WebEngineQuick` в MOS 13), `dnf` установит его сам. Сцена отрисовывается в нём внутри
Plasma, без интернета. Отдельный браузер, Node.js и сервер не нужны.

Нужна видеокарта с аппаратным OpenGL и WebGL 2. Без них, в том числе при программной
отрисовке Plasma, отображается неподвижная картинка.

<!-- scenes -->
Настройки сцен:

- [Beach - Live Wallpaper](../scenes/beach/docs/settings.md)
- [Cave - Live Wallpaper](../scenes/cave/docs/settings.md)
- [New Year - Live Wallpaper](../scenes/ny/docs/settings.md)
- [Ocean Paradise - Live Wallpaper](../scenes/ocean/docs/settings.md)
- [Station - Live Wallpaper](../scenes/station/docs/settings.md)
- [TLOU - Live Wallpaper](../scenes/tlou/docs/settings.md)
- [Winter Castle - Live Wallpaper](../scenes/castle/docs/settings.md)

В RPM вместо этого списка попадают сами описания.
<!-- /scenes -->

## Обновление и удаление

Обновление: установить новый RPM той же командой, затем выйти из сеанса и войти заново
(запущенная Plasma держит в памяти прежнюю версию). Настройки сохраняются.
Удаление: `sudo dnf remove live-wallpapers`.

Пользовательская копия с тем же идентификатором может перекрывать системную. Список таких копий:
`kpackagetool6 --type Plasma/Wallpaper --list` (в MOS 12 `kpackagetool5`), удалить копию:
та же команда с `--remove` и идентификатором.
