'use strict';
// Settings of a scene for its hosts, made from the settings of the page itself.
//   lively: LivelyProperties.json, engine: properties for Wallpaper Engine (optional),
//   plasma: [name, type, default] of every saved setting, keys: those the page receives,
//   script: what the settings dialog of Plasma (plasma/SettingsDialog.qml) reads.
const type = {string: 'String', number: 'Double', boolean: 'Bool'};

// Lists about what the scene shows, for the scenes that have them: name and a text for every value.
// The times of the moon are those of a day with sunrise at 6:00 and sunset at 18:00.
const lists = {
  moon: ['Луна', {new: 'Новолуние (луны нет)', young: 'Молодой месяц (вечером до 21:00)', half: 'Половина, растёт (до полуночи)',
    large: 'Почти полная, растёт (до 3:00)', full: 'Полная (всю ночь)', waning: 'Почти полная, убывает (с 21:00)',
    last: 'Половина, убывает (с полуночи)', old: 'Старый месяц (с 3:00 до рассвета)'}],
  weather: ['Погода', {sunny: 'Солнечно', overcast: 'Пасмурно', shower: 'Небольшой дождь', rain: 'Сильный дождь',
    storm: 'Шторм с грозой', changes: 'Меняется по кругу', random: 'Случайная'}],
  clouds: ['Облака', {none: 'Нет', few: 'Мало', some: 'Обычно', many: 'Много', most: 'Почти всё небо'}],
  animals: ['Животные', {none: 'Нет', few: 'Мало', some: 'Обычно', many: 'Много'}],
  snowfall: ['Снегопад', {none: 'Нет', light: 'Редкие снежинки', some: 'Обычный', heavy: 'Сильный', blizzard: 'Метель',
    storm: 'Сильная метель (замок едва виден)'}],
  garland: ['Огни на ели', {warm: 'Тёплые, спокойно мерцают', colour: 'Разноцветные, плавно переливаются', chase: 'Бегущие огни',
    show: 'Праздничные (режимы сменяются)'}]
};
// Settings that only the 3D version knows, each scene has some of them: name and a text for every
// value. They say what the user sees, not numbers.
const only3d = {
  load: ['Нагрузка на видеокарту', {free: 'Без ограничений (самая чёткая картинка)', medium: 'Средняя (чуть менее чёткая)',
    low: 'Низкая (менее чёткая)', least: 'Минимальная (наименее чёткая)'}],
  resolution: ['Разрешение', {full: 'Полное', medium: 'Среднее (меньше нагрузка)', low: 'Низкое (ещё меньше нагрузка)'}],
  edges: ['Края предметов', {smooth: 'Сглаженные', plain: 'Без сглаживания (меньше нагрузка)'}],
  water: ['Вода', {full: 'Подробная', simple: 'Упрощённая (меньше нагрузка)'}],
  haze: ['Дымка и лучи света', {full: 'Подробные', simple: 'Упрощённые (меньше нагрузка)'}],
  shadows: ['Тени', {full: 'Подробные', simple: 'Упрощённые (меньше нагрузка)'}],
  refresh: ['Свет на неподвижных предметах', {full: 'Обновляется часто', simple: 'Обновляется реже (меньше нагрузка)'}]
};
// Lively cannot hide a setting: its name says where it works.
const marked = text => text + ' (только 3D)';

// Tabs of the settings dialog of Plasma, the same in every scene. A setting that is in neither list
// is about the scene itself and stands on the tab between them.
const light = ['timeMode', 'hour', 'sunrise', 'moon', 'weather', 'clouds', 'light'];
const drawing = ['quality', 'load', 'resolution', 'edges', 'water', 'haze', 'shadows', 'refresh', 'corals', 'fps', 'paused', 'autoPause'];
// What plasma/SettingsDialog.qml reads: the tabs and a row for every setting.
function dialog(settings) {
  const rows = Object.fromEntries(Object.entries(settings).map(([key, item]) =>
    // The value stands beside its slider: no need for the notes in brackets.
    [key, {...item, label: item.label.replace(/ \(.*\)$/, ''), ...item.label.endsWith('(%)') && {percent: true}}]));
  rows.autoPause = {label: 'Автопауза', note: 'Когда экран закрыт развёрнутым окном', default: true};
  const own = Object.keys(rows).filter(key => key !== 'mode' && !light.includes(key) && !drawing.includes(key));
  const tabs = Object.entries({'Время и свет': light, 'Сцена': own, 'Отрисовка': drawing});
  return {rows, tabs: tabs.map(([name, keys]) => ({name, keys: keys.filter(key => rows[key])}))};
}
// The time of day has one row: hours and minutes. "apart": the minutes are a setting of their own.
const clock = apart => ({label: 'Точное время', apart});

// A menu of Lively or Wallpaper Engine from a schema, see fromSchema.
const table = (schema, list, flag, title, extra) => Object.fromEntries(Object.entries(schema).map(([key, item], order) => {
  if (item.options) return [key, list(item, order)];
  if (typeof item.default === 'boolean') return [key, {...extra(item, order), type: flag, text: title(item), value: item.default}];
  return [key, {...extra(item, order), type: 'slider', text: title(item), min: item.min, max: item.max, step: 1, value: item.default}];
}));
const chosen = item => Object.keys(item.options).indexOf(item.default);
// A name that ends with a note in brackets takes the mark into them.
const title = ({only, label}) => !only ? label : label.endsWith(')') ? label.slice(0, -1) + '; только 3D)' : marked(label);
const lively = schema => table(schema, item => ({type: 'dropdown', text: title(item), items: Object.values(item.options), value: chosen(item)}),
  'checkbox', title, () => ({}));

// Scenes with "defaults" and "ranges" in src/modules/settings.js.
function fromRanges({defaults, ranges, choices}, spatial) {
  // The same schema as in fromSchema, of the settings that this scene has.
  const list = (key, label, names, only) => choices[key] && {[key]: {label, ...only && {only}, default: defaults[key],
    options: Object.fromEntries(choices[key].map(value => [value, names[value]]))}};
  // Whole numbers only, Lively has no others: percentages, and hours and minutes apart for the time of
  // day. "scale": how many times larger they are than the saved ones.
  const slider = (key, label, scale = 1) => ranges[key] && {[key]: {label, default: Math.round(defaults[key] * scale),
    min: Math.round(ranges[key][0] * scale), max: Math.round(ranges[key][1] * scale), ...scale !== 1 && {scale}}};
  const all = (names, only) => Object.assign({}, ...Object.entries(names).map(([key, [label, options]]) => list(key, label, options, only)));
  const version = list('mode', 'Версия сцены', {'3d': `3D (${spatial})`, '2.5d': '2.5D (лёгкая, меньше нагрузка)'});
  const time = list('timeMode', 'Время суток', {auto: 'По часам компьютера', manual: 'Вручную', cycle: 'Сутки за 2 минуты',
    day5: 'Сутки за 5 минут', day10: 'Сутки за 10 минут', day30: 'Сутки за 30 минут'});
  const rest = {
    ...slider('sunrise', 'Где восходит солнце (0 впереди, 90 справа, 180 сзади, 270 слева)'),
    ...all(lists),
    ...slider('fireflies', 'Светлячки ночью'),
    ...slider('wind', 'Сила ветра (%)', 100),
    ...slider('waves', 'Волны (%)', 100),
    ...slider('snow', 'Снег за окном (%)', 100),
    ...slider('tv', 'Помехи телевизора (%)', 100),
    ...slider('twinkle', 'Мерцание гирлянды и мишуры (%)', 100),
    ...slider('light', 'Яркость (%)', 100),
    ...slider('dust', 'Количество пыли (%)', 100),
    ...list('quality', 'Качество', {eco: 'Экономичное', high: 'Высокое', ultra: 'Ультра'}),
    ...all(only3d, '3d'),
    ...slider('fps', 'Частота кадров (FPS)'),
    paused: {label: 'Пауза анимации', default: false}
  };
  return {
    lively: lively({
      ...version, ...time,
      hours: {label: 'Вручную: часы', default: Math.floor(defaults.hour), min: 0, max: 23},
      minutes: {label: 'Вручную: минуты', default: Math.round(defaults.hour % 1 * 60), min: 0, max: 59},
      ...rest
    }),
    plasma: Object.entries({...defaults, paused: false, autoPause: true}).map(([key, value]) => [key, type[typeof value], value]),
    keys: Object.keys(defaults),
    script: dialog({...version, ...time, hour: clock(false), ...rest})
  };
}

// Scenes described by src/settings.json. "only" names the version of the scene that knows a setting.
function fromSchema(schema) {
  // Shown unless another version is chosen.
  const condition = item => item.only && {condition: Object.keys(schema.mode.options).filter(mode => mode !== item.only)
    .map(mode => `mode.value != ${Object.keys(schema.mode.options).indexOf(mode)}`).join(' && ')};
  // No parallax: the desktop icon layer of Plasma keeps the mouse from the wallpaper.
  const {parallax, ...shown} = schema, {hour, minute, ...rest} = shown;
  return {
    lively: lively(schema),
    engine: table(schema, (item, order) => ({order, type: 'combo', text: item.label, value: chosen(item), ...condition(item),
      options: Object.values(item.options).map((label, value) => ({label, value}))}), 'bool', item => item.label,
      (item, order) => ({order, ...condition(item)})),
    plasma: [...Object.entries(shown).map(([key, item]) => [key, typeof item.default === 'number' ? 'Int' : type[typeof item.default], item.default]), ['autoPause', 'Bool', true]],
    keys: Object.keys(shown),
    script: dialog({...rest, hour: clock(true)})
  };
}
module.exports = {fromRanges, fromSchema};
