# Live Wallpapers

Живые обои на WebGL 2 для Windows (Lively Wallpaper), MOS 12 (KDE Plasma 5) и MOS 13 (KDE Plasma 6). Свет в каждой сцене следует часам компьютера, у каждой, кроме New Year, Station и Winter Castle, есть трёхмерная версия и лёгкая 2.5D. Интернет для работы не нужен.

**[Скачать последнюю версию](https://github.com/xp9k/live-wallpapers/releases/latest)**

На анимациях полные сутки, от полудня до полудня, за 12 секунд.

### Winter Castle - Live Wallpaper

Двор старого замка зимой: высокая ель в 1500 огнях, у которой каждая ветвь сама отвечает на ветер, тёплые окна большого зала, фонари на ветру, часы на башне показывают время. Снегопад настраивается от ясного воздуха до сильной метели. [scenes/castle](scenes/castle)

![Winter Castle: сутки за 12 секунд](scenes/castle/docs/preview.gif)

### Station - Live Wallpaper

Заброшенная станция в стиле аниме: плющ и трава на ветру, облака над долиной, лунная ночь со светлячками. По платформе гуляют кошка и сиба-ину, между путями пасутся кролики, а ночью к старым рельсам приходит лиса со светящимися глазами. [scenes/station](scenes/station)

![Station: сутки за 12 секунд](scenes/station/docs/preview.gif)

### Beach - Live Wallpaper

Прибой на песчаном пляже: волны растут, заворачиваются и бьют о воду. Пальма на морском ветру, облака с тенями, солнце и луна над водой. Погода плавно меняется сама или выбирается: от солнечной до шторма с грозой. [scenes/beach](scenes/beach)

![Beach - сутки за 12 секунд](scenes/beach/docs/preview.gif)

### Cave - Live Wallpaper

Жилая пещера: луч солнца, а ночью луны из провала в своде, папоротники, светлячки. [scenes/cave](scenes/cave)

![Cave: сутки за 12 секунд](scenes/cave/docs/preview.gif)

### New Year - Live Wallpaper

Новогодняя комната: огни ёлки, торшер и свечи, снег за окном, старый телевизор, настоящие часы и календарь. [scenes/ny](scenes/ny)

![New Year: сутки за 12 секунд](scenes/ny/docs/preview.gif)

### Ocean Paradise - Live Wallpaper

Тропический коралловый риф: стаи рыб, кораллы в течении, волны над головой, лучи солнца и лунные ночи. [scenes/ocean](scenes/ocean)

![Ocean Paradise: сутки за 12 секунд](scenes/ocean/docs/preview.gif)

### TLOU - Live Wallpaper

Тихая заброшенная комната: шторы и лианы на ветру, пыль в лучах, светлячки за окном. [scenes/tlou](scenes/tlou)

![TLOU: сутки за 12 секунд](scenes/tlou/docs/preview.gif)

## Готовые файлы

Публикуются в [Releases](https://github.com/xp9k/live-wallpapers/releases), сборка складывает их в `dist/`. Последний выпуск всегда открывается по ссылке [releases/latest](https://github.com/xp9k/live-wallpapers/releases/latest). Тег [latest](https://github.com/xp9k/live-wallpapers/releases/tag/latest) открывает его копию с тем же описанием и файлами.

| Система | Файл | Инструкция |
|---|---|---|
| Windows | `beach-wallpaper-win-<версия>.zip`, `castle-wallpaper-win-<версия>.zip`, `cave-wallpaper-win-<версия>.zip`, `ny-wallpaper-win-<версия>.zip`, `ocean-paradise-wallpaper-win-<версия>.zip`, `station-wallpaper-win-<версия>.zip`, `tlou-wallpaper-win-<версия>.zip` | `scenes/<сцена>/docs/windows.md` |
| MOS 12 | `live-wallpapers-<версия>-1.mos12.noarch.rpm`, все сцены | [docs/mos.md](docs/mos.md) |
| MOS 13 | `live-wallpapers-<версия>-1.mos13.noarch.rpm`, все сцены | [docs/mos.md](docs/mos.md) |

У каждой сцены свой ZIP. Lively читает из архива один `LivelyInfo.json` и добавляет в библиотеку одни обои. Все архивы можно перетащить в окно Lively сразу. ZIP с Ocean Paradise подходит и для Wallpaper Engine.

Общий RPM заменяет прежние отдельные пакеты `cave-wallpaper`, `ny-wallpaper`, `ocean-paradise-wallpaper` и `tlou-wallpaper`. Идентификаторы обоев и сохранённые настройки остаются прежними. Отдельный пакет одной сцены рядом с общим не устанавливается.

## Сборка

Нужен Node.js 22.13 или новее. RPM собираются в контейнерах podman внутри WSL (дистрибутив `dno-build`).

```powershell
npm ci
npm run setup:browser
powershell -ExecutionPolicy Bypass -File build/build.ps1
```

| Команда | Результат |
|---|---|
| `build/build.ps1` | семь ZIP и общий RPM для MOS 12 и MOS 13 |
| `build/build.ps1 -Scene cave` | только эта сцена: её ZIP и отдельный RPM |
| `build/build.ps1 -Scene cave,tlou` | то же для нескольких сцен, у каждой свой RPM |
| `build/build.ps1 -Target windows` | только ZIP, без WSL |
| `build/build.ps1 -Target mos13` | ZIP и RPM для одной системы |

Параметры сочетаются. Ещё есть `-Distro` (дистрибутив WSL) и `-Image` (образ для сборки RPM, при первом запуске создаётся сам).

Скрипт собирает страницы и ZIP, проверяет их в Chromium, затем собирает RPM, проверяет установку, повторную установку и удаление и показывает каждую сцену в настоящем сеансе Plasma на виртуальном экране. В `dist` заменяются только файлы, которые собираются заново. Шаги по отдельности, везде можно назвать сцены:

```sh
npm run page -- cave        # только страница, затем открыть scenes/cave/src/index.html
npm run build -- cave       # ZIP и исходники RPM
npm test -- cave            # состав пакетов и страница в Chromium
npm run still -- cave       # still.jpg и docs/screenshot.jpg после изменения сцены
npm run preview -- cave     # docs/preview.gif: сутки за 12 секунд (нужен gifski)
sh build/rpm.sh mos12 live-wallpapers                      # RPM, от root в контейнере
sh build/desktop.sh mos12 live-wallpapers beach castle cave ny ocean station tlou  # снимки в Plasma, .cache/desktop
```

## Устройство

```text
build/            общая сборка и проверка, в libs лежит three.js r180
packaging/        общий шаблон spec для RPM
plasma/           общая оболочка для Plasma: показ страницы, автопауза, окно настроек
docs/mos.md       установка в MOS
scenes/<сцена>/
  scene.cjs       описание сцены для сборки: имя пакета, файлы, меню, тексты
  src/            страница обоев: modules, shaders, assets
  plasma/         метаданные
  docs/           инструкции и изображения
  build/          проверки сцены и подготовка текстур, моделей и слоёв 2.5D
```

Версия у всех пакетов общая и задаётся в `package.json`. Новая сцена: папка в `scenes` с тем же составом, её имя в списке `names` в `build/scenes.cjs` и проверка снимков в `build/desktop.sh`.

Сценарии подготовки (`scenes/<сцена>/build`) запускаются из папки сцены, например `python build/textures/wood.py` в `scenes/cave`. Нужен Python с numpy и opencv-python, промежуточные данные попадают в `.cache` этой папки.

## Лицензии

New Year и Ocean Paradise: MIT, [scenes/ny/LICENSE](scenes/ny/LICENSE), [scenes/ocean/LICENSE](scenes/ocean/LICENSE). У Beach, Cave, Station, TLOU и Winter Castle своей лицензии нет. Three.js: MIT, [build/libs/three/LICENSE](build/libs/three/LICENSE).

TLOU - Live Wallpaper: фанатская работа по мотивам The Last of Us, не связана с Naughty Dog и Sony Interactive Entertainment.

Лиса в Station нарисована заново по мотивам игры Seasons after Fall, файлов игры в проекте нет. С авторами игры проект не связан.

Автор: [xp9k](https://github.com/xp9k).
