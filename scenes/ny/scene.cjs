'use strict';
const {fromRanges} = require('../../build/menus.cjs');
module.exports = {
  name: 'ny-wallpaper',
  license: 'LICENSE',
  scripts: {main: 'app.js', picture: 'picture.js'},
  menus: fromRanges(require('./src/modules/settings.js')),
  page: {api: 'nyWallpaper', colour: '#1a140e', focus: .5, stillFirst: false},
  // Pictures for build/still.cjs and build/preview.cjs.
  still: {query: 'paused=1&quality=ultra&hour=19&time=1&date=2026-12-31', sizes: [[1920, 1080, 90], [2560, 1440, 90]]},
  preview: {query: 'paused=1&quality=high&hour=12&date=2026-12-31'},
  about: {
    en: 'A New Year room lit by the time of day: the tree, the floor lamp and candles glow in the dark, snow falls outside, an old TV set struggles with its antenna, the mantel clock and the wall calendar show the real time and date.',
    ru: 'Новогодняя комната, свет меняется по времени суток: в темноте горят ёлка, торшер и свечи, за окном идёт снег, у старого телевизора помехи, часы на серванте и календарь на стене показывают настоящие время и дату.'
  }
};
