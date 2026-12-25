# Ocean Paradise - Live Wallpaper

![Утро на рифе](docs/screenshot.jpg)

[Настройки Plasma](docs/settings.md) | [Установка в Lively и Wallpaper Engine](docs/windows.md) | [Сутки за 12 секунд](docs/preview.gif)

Из корня проекта после `npm ci` выполните `npm run page -- ocean` и откройте `scenes/ocean/src/index.html`. Добавьте к адресу `?time=12:00` для полуденного света или `?timeMode=cycle` для ускоренной смены дня и ночи.

## Две версии

**3D** (`scene.js`) - риф с настоящей геометрией. Солнце и луна светят сквозь волны: из формы поверхности считаются блики на песке и лучи в воде, а сама поверхность видна снизу, с окном в небо и отражением рифа. Вода поглощает свет по-настоящему: чем дальше и глубже, тем меньше красного. Мягкие кораллы гнутся в течении, рыбы плывут стаями и огибают риф, тени движутся вместе с солнцем.

**2.5D** (`picture.js`) - тот же сюжет из плоских слоёв, с тем же ходом времени, рыбами, течением и лучами. Нагрузка на видеокарту в несколько раз ниже.

Загружается только выбранная версия. При одинаковых настройках, часе и времени кадр всегда один и тот же.

## Подготовка моделей и текстур

Готовые файлы лежат в `src/assets`. Для их пересборки нужны Node.js, а для текстур ещё Python с numpy и opencv-python. Команды запускаются из папки `scenes/ocean`

```sh
node build/models/ground.cjs
node build/models/corals.cjs
node build/models/soft.cjs
node build/models/fish.cjs
python build/textures/ground.py
python build/textures/coral.py
python build/textures/fish.py      # после fish.cjs
node build/picture/bake.cjs
python build/picture/compose.py    # после bake.cjs
```

Первые четыре выращивают дно, твёрдые и мягкие кораллы и рыб, следующие три рисуют рельеф и окраску. Последние две готовят 2.5D: `bake.cjs` раскладывает на слои отдельный риф из `build/picture/reef`, для него нужен Chromium (`npm run setup:browser`).

Отдельный кадр 3D снимает `node build/shot.cjs --tag=test --hour=12`, снимок попадает в `.cache` этой папки. Ключи описаны в начале файла.

Из корня проекта обновите снимки и соберите обои

```sh
npm run still -- ocean
npm run preview -- ocean
npm run build -- ocean
npm test -- ocean
```

Для GIF нужен gifski. Для сборки RPM см. [общую инструкцию](../../README.md).
