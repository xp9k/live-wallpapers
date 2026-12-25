'use strict';
const {fromSchema} = require('../../build/menus.cjs');
module.exports = {
  name: 'ocean-paradise-wallpaper',
  license: 'LICENSE',
  scripts: {main: 'app.js', scene: 'spatial.js', picture: 'picture.js'},
  menus: fromSchema(require('./src/settings.json')),
  page: {api: 'oceanParadise', colour: '#006c93', focus: .5, stillFirst: false},
  // Pictures for build/still.cjs and build/preview.cjs, of a fixed moment.
  still: {query: 'time=11:00&moment=50&mode=3d&quality=ultra&parallax=0&paused=1', sizes: [[1920, 1080, 88], [2560, 1440, 90]]},
  preview: {query: 'time=11:00&moment=50&mode=3d&quality=ultra&parallax=0&paused=1', gif: 74},
  about: {
    en: 'A living tropical reef: schools of fish, corals swaying in the current, waves seen from below, sun rays and caustics on the sand, from sunrise to moonlight.',
    ru: 'Живой тропический риф: стаи рыб, кораллы в течении, волны над головой, солнечные лучи и блики на песке, от восхода до лунной ночи.'
  }
};
