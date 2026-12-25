'use strict';
// Settings of a scene for its hosts, made from the settings of the page itself.
//   lively: LivelyProperties.json, engine: properties for Wallpaper Engine (optional),
//   plasma: [name, type, default] of every saved setting, keys: those the page receives,
//   script: what the settings dialog of Plasma (config.qml) reads.
const type = {string: 'String', number: 'Double', boolean: 'Bool'};

// Scenes with "defaults" and "ranges" in src/modules/settings.js.
function fromRanges({defaults, ranges, choices}, spatial) {
  const dropdown = (key, text, items, values) => ({type: 'dropdown', text, items, value: values.indexOf(defaults[key])});
  // Lively has whole numbers only: percentages, and minutes for the time of day.
  const slider = (key, text, scale = 1) => ({type: 'slider', text, min: Math.round(ranges[key][0] * scale),
    max: Math.round(ranges[key][1] * scale), step: 1, value: Math.round(defaults[key] * scale)});
  return {
    lively: {
      mode: dropdown('mode', 'Версия сцены', [`3D (${spatial})`, '2.5D (лёгкая, меньше нагрузка)'], ['3d', '2.5d']),
      timeMode: dropdown('timeMode', 'Время суток', choices.timeMode.map(mode =>
        ({auto: 'По часам компьютера', manual: 'Вручную', cycle: 'Сутки за 2 минуты'})[mode]), choices.timeMode),
      hour: slider('hour', 'Ручное время суток (минуты от полуночи)', 60),
      ...ranges.fireflies && {fireflies: slider('fireflies', 'Светлячки ночью')},
      ...ranges.wind && {wind: slider('wind', 'Сила ветра (%)', 100)},
      ...ranges.waves && {waves: slider('waves', 'Волны (%)', 100)},
      light: slider('light', 'Яркость (%)', 100),
      ...ranges.dust && {dust: slider('dust', 'Количество пыли (%)', 100)},
      quality: dropdown('quality', 'Качество', ['Экономичное', 'Высокое', 'Ультра'], ['eco', 'high', 'ultra']),
      fps: slider('fps', 'Частота кадров (FPS)'),
      paused: {type: 'checkbox', text: 'Пауза анимации', value: false}
    },
    plasma: Object.entries({...defaults, paused: false, autoPause: true}).map(([key, value]) => [key, type[typeof value], value]),
    keys: Object.keys(defaults),
    script: {defaults, ranges}
  };
}

// Scenes described by src/settings.json.
function fromSchema(schema) {
  const table = (list, flag, extra) => Object.fromEntries(Object.entries(schema).map(([key, item], order) => {
    if (item.options) return [key, list(item, order)];
    if (typeof item.default === 'boolean') return [key, {...extra(order), type: flag, text: item.label, value: item.default}];
    return [key, {...extra(order), type: 'slider', text: item.label, min: item.min, max: item.max, step: 1, value: item.default}];
  }));
  const chosen = item => Object.keys(item.options).indexOf(item.default);
  // No parallax: the desktop icon layer of Plasma keeps the mouse from the wallpaper.
  const shown = Object.entries(schema).filter(([key]) => key !== 'parallax');
  return {
    lively: table(item => ({type: 'dropdown', text: item.label, items: Object.values(item.options), value: chosen(item)}), 'checkbox', () => ({})),
    engine: table((item, order) => ({order, type: 'combo', text: item.label, value: chosen(item),
      options: Object.values(item.options).map((label, value) => ({label, value}))}), 'bool', order => ({order})),
    plasma: [...shown.map(([key, item]) => [key, typeof item.default === 'number' ? 'Int' : type[typeof item.default], item.default]), ['autoPause', 'Bool', true]],
    keys: shown.map(([key]) => key),
    script: {schema}
  };
}
module.exports = {fromRanges, fromSchema};
