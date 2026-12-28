'use strict';
const {fromRanges} = require('../../build/menus.cjs');
module.exports = {
  name: 'beach-wallpaper',
  scripts: {main: 'app.js', scene: 'spatial.js', picture: 'picture.js'},
  menus: fromRanges(require('./src/modules/settings.js'), 'трёхмерный берег'),
  page: {api: 'beachWallpaper', colour: '#182331', focus: .45, stillFirst: false},
  still: {query: 'paused=1&quality=ultra&hour=17&time=75&weather=sunny', sizes: [[1920,1080,91], [2720,1530,94]]},
  preview: {query: 'paused=1&quality=high&hour=12&time=0&weather=sunny', gif: 70},
  about: {
    en: 'Surf breaks on a sandy beach under a palm in the sea breeze. Clouds drift over the sea and cast shadows, sun and moon move across the sky and shine on the waves and the wet sand. The weather changes slowly by itself or can be chosen, from sunshine to a storm with lightning.',
    ru: 'Прибой набегает на песок, морской ветер качает пальму. Над морем плывут облака и бросают тени, солнце и луна движутся по небу и отражаются в волнах и на мокром песке. Погода плавно меняется сама, или её можно выбрать: от солнечной до шторма с грозой.'
  }
};
