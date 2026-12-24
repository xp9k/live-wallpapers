'use strict';
const {fromRanges} = require('../../build/menus.cjs');
module.exports = {
  name: 'cave-wallpaper',
  scripts: {main: 'app.js', room: 'room.js', picture: 'picture.js'},
  menus: fromRanges(require('./src/modules/settings.js'), 'трёхмерная пещера'),
  page: {api: 'caveWallpaper', colour: '#0d0b08', focus: .5, stillFirst: false},
  // Pictures for build/still.cjs and build/preview.cjs.
  still: {query: 'paused=1&quality=ultra&hour=12&time=22', settle: 2500},
  preview: {query: 'paused=1&quality=high&hour=12&fireflies=130'},
  about: {
    en: 'A furnished cave: a bed, a bookcase and a table among stalactites and ferns. Sun and moon shine through a hole in the vault and move across the cave, fireflies come at night.',
    ru: 'Жилая пещера: кровать, книжный шкаф и стол среди сталактитов и папоротников. Солнце и луна светят через провал в своде, их свет движется по пещере, ночью летают светлячки.'
  }
};
