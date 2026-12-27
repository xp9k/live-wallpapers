'use strict';
// The scenes of the project and what a build makes of them. Without names: the common RPM with
// every scene. With names: a separate RPM for each named scene. Lively takes one wallpaper per
// archive, so every scene always has a ZIP of its own.
// "node build/scenes.cjs [scene...]" prints the packages, one per line: name, then its scenes.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const {version} = require('../package.json');
const names = ['beach', 'castle', 'cave', 'ny', 'ocean', 'station', 'tlou'];
const common = 'live-wallpapers';

function scene(key) {
  const home = path.join(root, 'scenes', key);
  const metadata = JSON.parse(fs.readFileSync(path.join(home, 'plasma/metadata.json')));
  return {key, home, metadata, id: metadata.KPlugin.Id, title: metadata.KPlugin.Name, ...require(path.join(home, 'scene.cjs'))};
}
function plan(chosen) {
  const wrong = chosen.filter(key => !names.includes(key));
  if (wrong.length) throw new Error('Unknown scene: ' + wrong.join(', ') + '. Scenes: ' + names.join(', '));
  const scenes = names.filter(key => !chosen.length || chosen.includes(key)).map(scene);
  return {scenes, packages: chosen.length ? scenes.map(one => ({name: one.name, scenes: [one]})) : [{name: common, scenes}]};
}
module.exports = {root, version, names, common, scene, plan};
if (require.main === module) {
  try {
    for (const {name, scenes} of plan(process.argv.slice(2)).packages) console.log([name, ...scenes.map(one => one.key)].join(' '));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
