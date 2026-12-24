'use strict';
const {fromRanges} = require('../../build/menus.cjs');
module.exports = {
  name: 'tlou-wallpaper',
  scripts: {main: 'app.js', room: 'room.js', picture: 'picture.js'},
  menus: fromRanges(require('./src/modules/settings.js'), 'трёхмерная комната'),
  page: {api: 'tlouWallpaper', colour: '#11130d', focus: .66, stillFirst: false},
  // Pictures for build/still.cjs and build/preview.cjs.
  still: {query: 'paused=1&quality=ultra&hour=13&time=22', settle: 0},
  preview: {query: 'paused=1&quality=high&hour=12&fireflies=24'},
  about: {
    en: 'A quiet abandoned room: sunlight through an old window, lace curtains and vines in a light wind, dust drifting in the light, moonlight and fireflies outside the window at night. Fan-made work inspired by The Last of Us. Not affiliated with or endorsed by Naughty Dog or Sony Interactive Entertainment.',
    ru: 'Тихая заброшенная комната: солнечный свет из старого окна, кружевные шторы и лианы слегка движутся на ветру, в лучах плывёт пыль, ночью за окном лунный свет и светлячки. Фанатская работа по мотивам The Last of Us. Не связана с Naughty Dog и Sony Interactive Entertainment и не одобрена ими.'
  }
};
