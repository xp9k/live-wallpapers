'use strict';
const {fromRanges} = require('../../build/menus.cjs');
module.exports = {
  name: 'castle-wallpaper',
  scripts: {main: 'app.js', picture: 'picture.js'},
  menus: fromRanges(require('./src/modules/settings.js')),
  page: {api: 'castleWallpaper', colour: '#1b2a44', focus: .5, stillFirst: false},
  // Pictures for build/still.cjs and build/preview.cjs.
  still: {query: 'paused=1&quality=ultra&hour=16.8&time=60', sizes: [[2560, 1440, 88], [3840, 2160, 88]]},
  preview: {query: 'paused=1&quality=high&hour=12&time=20', gif: 80},
  about: {
    en: 'The courtyard of an old castle in winter: a tall fir with lights, warm windows of the great hall, lanterns swinging in the wind and a clock tower that shows the time. The light follows the day from a frosty dawn to a moonlit night, the snowfall goes from clear air to a severe snowstorm.',
    ru: 'Двор старого замка зимой: высокая ель в огнях, тёплые окна большого зала, фонари на ветру и часы на башне, которые показывают время. Свет меняется по времени суток, от морозного рассвета до лунной ночи, снегопад настраивается от ясного воздуха до сильной метели.'
  }
};
