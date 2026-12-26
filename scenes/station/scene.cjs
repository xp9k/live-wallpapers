'use strict';
const {fromRanges} = require('../../build/menus.cjs');
module.exports = {
  name: 'station-wallpaper',
  scripts: {main: 'app.js', picture: 'picture.js'},
  menus: fromRanges(require('./src/modules/settings.js')),
  page: {api: 'stationWallpaper', colour: '#12302c', focus: .44, stillFirst: false},
  // Pictures for build/still.cjs and build/preview.cjs.
  still: {query: 'paused=1&quality=ultra&hour=14&time=60', sizes: [[2560, 1440, 88], [3840, 2160, 88]]},
  preview: {query: 'paused=1&quality=high&hour=12&time=20&fireflies=110', gif: 80},
  about: {
    en: 'An abandoned country station, painted like the background of an anime film: ivy on the old shelter, grass between the rusty rails, clouds over the valley. Gusts of wind run through leaves and grass, small animals and birds live here. The light follows the day from a pink morning to a blue moonlit night with fireflies.',
    ru: 'Заброшенная станция, нарисованная как фон аниме-фильма: старый навес в плюще, трава между ржавыми рельсами, облака над долиной. По листве и траве пробегают порывы ветра, здесь живут мелкие звери и птицы. Свет меняется по времени суток, от розового утра до лунной ночи со светлячками.'
  }
};
