'use strict';
const {fromSchema} = require('../../build/menus.cjs');
module.exports = {
  name: 'ocean-paradise-wallpaper',
  license: 'LICENSE',
  scripts: {main: 'app.js', scene: 'scene.js', picture: 'picture.js'},
  menus: fromSchema(require('./src/settings.json')),
  page: {api: 'oceanParadise', colour: '#006c93', focus: .5, stillFirst: true},
  // Pictures for build/still.cjs and build/preview.cjs.
  still: {query: 'time=09:30&mode=3d&quality=high&parallax=0', frames: 180, sizes: [[1920, 1080, 88], [1280, 720, 90]]},
  preview: {query: 'time=12:00&mode=3d&quality=high&fps=60&parallax=0', gif: 60},
  about: {
    en: 'A living tropical reef: schools of fish, corals swaying in the current, waves seen from below, sun rays and caustics on the sand, from sunrise to moonlight.',
    ru: 'Живой тропический риф: стаи рыб, кораллы в течении, волны над головой, солнечные лучи и блики на песке, от восхода до лунной ночи.'
  }
};
