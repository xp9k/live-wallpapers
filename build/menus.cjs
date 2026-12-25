'use strict';
// Settings of a scene for its hosts, made from the settings of the page itself.
//   lively: LivelyProperties.json, engine: properties for Wallpaper Engine (optional),
//   plasma: [name, type, default] of every saved setting, keys: those the page receives,
//   script: what the settings dialog of Plasma (config.qml) reads.
const type = {string: 'String', number: 'Double', boolean: 'Bool'};

// Lists about what the scene shows, for the scenes that have them: name and a text for every value.
// The times of the moon are those of a day with sunrise at 6:00 and sunset at 18:00.
const lists = {
  moon: ['Луна', {new: 'Новолуние (луны нет)', young: 'Молодой месяц (вечером до 21:00)', half: 'Половина, растёт (до полуночи)',
    large: 'Почти полная, растёт (до 3:00)', full: 'Полная (всю ночь)', waning: 'Почти полная, убывает (с 21:00)',
    last: 'Половина, убывает (с полуночи)', old: 'Старый месяц (с 3:00 до рассвета)'}],
  clouds: ['Облака', {none: 'Нет', few: 'Мало', some: 'Обычно', many: 'Много', most: 'Почти всё небо'}]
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

// Scenes with "defaults" and "ranges" in src/modules/settings.js.
function fromRanges({defaults, ranges, choices}, spatial) {
  const dropdown = (key, text, items, values) => ({type: 'dropdown', text, items, value: values.indexOf(defaults[key])});
  // Lively has whole numbers only: percentages, and hours and minutes apart for the time of day.
  const slider = (key, text, scale = 1) => ({type: 'slider', text, min: Math.round(ranges[key][0] * scale),
    max: Math.round(ranges[key][1] * scale), step: 1, value: Math.round(defaults[key] * scale)});
  const known = table => Object.entries(table).filter(([key]) => choices[key]), own = known(only3d), shown = known(lists);
  const pick = (key, text, names) => dropdown(key, text, choices[key].map(value => names[value]), choices[key]);
  const items = table => Object.fromEntries(table.map(([key, [text, names]]) =>
    [key, {text, values: choices[key], items: choices[key].map(value => names[value])}]));
  return {
    lively: {
      // Not every scene has two versions.
      ...choices.mode && {mode: dropdown('mode', 'Версия сцены', [`3D (${spatial})`, '2.5D (лёгкая, меньше нагрузка)'], ['3d', '2.5d'])},
      timeMode: dropdown('timeMode', 'Время суток', choices.timeMode.map(mode =>
        ({auto: 'По часам компьютера', manual: 'Вручную', cycle: 'Сутки за 2 минуты'})[mode]), choices.timeMode),
      hours: {type: 'slider', text: 'Вручную: часы', min: 0, max: 23, step: 1, value: Math.floor(defaults.hour)},
      minutes: {type: 'slider', text: 'Вручную: минуты', min: 0, max: 59, step: 1, value: Math.round(defaults.hour % 1 * 60)},
      ...ranges.sunrise && {sunrise: slider('sunrise', 'Где восходит солнце (0 впереди, 90 справа, 180 сзади, 270 слева)')},
      ...Object.fromEntries(shown.map(([key, [text, names]]) => [key, pick(key, text, names)])),
      ...ranges.fireflies && {fireflies: slider('fireflies', 'Светлячки ночью')},
      ...ranges.wind && {wind: slider('wind', 'Сила ветра (%)', 100)},
      ...ranges.waves && {waves: slider('waves', 'Волны (%)', 100)},
      ...ranges.snow && {snow: slider('snow', 'Снег за окном (%)', 100)},
      ...ranges.tv && {tv: slider('tv', 'Помехи телевизора (%)', 100)},
      ...ranges.twinkle && {twinkle: slider('twinkle', 'Мерцание гирлянды и мишуры (%)', 100)},
      light: slider('light', 'Яркость (%)', 100),
      ...ranges.dust && {dust: slider('dust', 'Количество пыли (%)', 100)},
      quality: dropdown('quality', 'Качество', ['Экономичное', 'Высокое', 'Ультра'], ['eco', 'high', 'ultra']),
      ...Object.fromEntries(own.map(([key, [text, names]]) => [key, pick(key, marked(text), names)])),
      fps: slider('fps', 'Частота кадров (FPS)'),
      paused: {type: 'checkbox', text: 'Пауза анимации', value: false}
    },
    plasma: Object.entries({...defaults, paused: false, autoPause: true}).map(([key, value]) => [key, type[typeof value], value]),
    keys: Object.keys(defaults),
    script: {defaults, ranges, only3d: items(own), ...shown.length && {lists: items(shown)}}
  };
}

// Scenes described by src/settings.json. "only" names the version of the scene that knows a setting.
function fromSchema(schema) {
  const table = (list, flag, title, extra) => Object.fromEntries(Object.entries(schema).map(([key, item], order) => {
    if (item.options) return [key, list(item, order)];
    if (typeof item.default === 'boolean') return [key, {...extra(item, order), type: flag, text: title(item), value: item.default}];
    return [key, {...extra(item, order), type: 'slider', text: title(item), min: item.min, max: item.max, step: 1, value: item.default}];
  }));
  // A name that ends with a note in brackets takes the mark into them.
  const title = ({only, label}) => !only ? label : label.endsWith(')') ? label.slice(0, -1) + '; только 3D)' : marked(label);
  // Shown unless another version is chosen.
  const condition = item => item.only && {condition: Object.keys(schema.mode.options).filter(mode => mode !== item.only)
    .map(mode => `mode.value != ${Object.keys(schema.mode.options).indexOf(mode)}`).join(' && ')};
  const chosen = item => Object.keys(item.options).indexOf(item.default);
  // No parallax: the desktop icon layer of Plasma keeps the mouse from the wallpaper.
  const shown = Object.entries(schema).filter(([key]) => key !== 'parallax');
  return {
    lively: table(item => ({type: 'dropdown', text: title(item), items: Object.values(item.options), value: chosen(item)}), 'checkbox', title, () => ({})),
    engine: table((item, order) => ({order, type: 'combo', text: item.label, value: chosen(item), ...condition(item),
      options: Object.values(item.options).map((label, value) => ({label, value}))}), 'bool', item => item.label,
      (item, order) => ({order, ...condition(item)})),
    plasma: [...shown.map(([key, item]) => [key, typeof item.default === 'number' ? 'Int' : type[typeof item.default], item.default]), ['autoPause', 'Bool', true]],
    keys: shown.map(([key]) => key),
    script: {schema}
  };
}
module.exports = {fromRanges, fromSchema};
