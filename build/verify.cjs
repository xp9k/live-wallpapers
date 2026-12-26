'use strict';
// Checks the built packages: exact contents, one page for all systems, names and types of the saved
// settings. Then runs the page of every ZIP in Chromium with the checks of its scene, see
// scenes/*/build/verify.cjs. Takes the same names as build/build.cjs. Pictures: .cache/pages/<scene>.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {unzipSync} = require('fflate');
const {chromium, options} = require('./browser.cjs');
const page = require('./page.cjs');
const {root, version, common, plan} = require('./scenes.cjs');

function list(directory, prefix = '') {
  return fs.readdirSync(directory, {withFileTypes: true}).flatMap(entry => entry.isDirectory()
    ? list(path.join(directory, entry.name), prefix + entry.name + '/') : [prefix + entry.name]).sort();
}
const checksOf = one => require(path.join(one.home, 'build/verify.cjs'));

function checkZip(one, zip) {
  const {pictures, extra = []} = checksOf(one);
  assert.deepEqual(Object.keys(zip).sort(), ['LICENSE.three.txt', 'LivelyInfo.json', 'LivelyProperties.json', 'README.txt',
    ...page.files(one), ...pictures, ...extra].sort());
  for (const [file, bytes] of Object.entries(zip)) assert.ok(bytes.length, 'Empty Windows entry: ' + file);
  const info = JSON.parse(Buffer.from(zip['LivelyInfo.json']).toString());
  assert.deepEqual([info.Title, info.Type, info.FileName, info.IsAbsolutePath], [one.title, 1, 'index.html', false]);
  assert.ok(zip[info.Thumbnail] && zip[info.Preview], 'Pictures for the Lively library');
}
function checkPackage({name, scenes}, zips) {
  const spec = fs.readFileSync(path.join(root, '.cache/rpm', name, name + '.spec'), 'utf8');
  assert.match(spec, new RegExp(`^Name: +${name}\nVersion: +${version}$`, 'm'));
  assert.doesNotMatch(spec, /@[A-Z_]+@/);
  for (const [target, plasma] of [['mos12', '5.27'], ['mos13', '6.0']]) {
    const source = path.join(root, '.cache/release', name, target, name + '-' + version);
    assert.deepEqual(fs.readdirSync(path.join(source, 'wallpapers')).sort(), scenes.map(one => one.id).sort());
    const readme = fs.readFileSync(path.join(source, 'doc/README.md'), 'utf8');
    assert.ok(readme.includes(name + '-') && (name === common || !readme.includes(common)), 'README is about ' + name);
    for (const [, picture] of readme.matchAll(/!\[.*?\]\((.*?)\)/g)) assert.ok(fs.existsSync(path.join(source, 'doc', picture)), 'README picture: ' + picture);
    for (const one of scenes) {
      assert.ok(readme.includes('## ' + one.title), 'README has the settings of ' + one.title);
      const plugin = path.join(source, 'wallpapers', one.id), web = page.files(one);
      const text = file => fs.readFileSync(path.join(plugin, file), 'utf8');
      const contents = ['contents/config/main.xml', 'contents/ui/Scene.qml', 'contents/ui/SceneConfig.js',
        'contents/ui/SettingsDialog.qml', 'contents/ui/config.qml', 'contents/ui/main.qml', ...web.map(file => 'contents/web/' + file), 'metadata.json'].sort();
      assert.deepEqual(list(plugin), contents);
      for (const file of contents) assert.ok(fs.statSync(path.join(plugin, file)).size, `Empty ${target} entry: ${file}`);
      for (const file of web) {
        assert.ok(fs.readFileSync(path.join(plugin, 'contents/web', file)).equals(Buffer.from(zips[one.key][file])), `${target} and Windows differ: ${one.key}/${file}`);
      }
      const metadata = JSON.parse(text('metadata.json'));
      assert.deepEqual([metadata.KPackageStructure, metadata.KPlugin.Id, metadata.KPlugin.Version, metadata['X-Plasma-API-Minimum-Version']],
        ['Plasma/Wallpaper', checksOf(one).id, version, plasma]);
      // Installed systems keep their saved settings by these names and types.
      assert.deepEqual([...text('contents/config/main.xml').matchAll(/<entry name="(\w+)" type="(\w+)"><default>([^<]+)</g)].map(m => m.slice(1).join(' ')), checksOf(one).saved);
      // The dialog of Plasma writes only to properties that exist.
      const dialog = [...text('contents/ui/config.qml').matchAll(/property \w+ cfg_(\w+)/g)].map(m => m[1]).sort();
      assert.deepEqual(dialog, checksOf(one).saved.map(entry => entry.split(' ')[0]).sort(), 'Settings dialog of ' + one.title);
      // The same tabs in every scene, with one place for every setting. The version stands above them,
      // the minutes next to the hour.
      const {rows, tabs} = new Function(text('contents/ui/SceneConfig.js').replace('.pragma library', '') + 'return {rows, tabs};')();
      assert.deepEqual(tabs.map(tab => tab.name), ['Время и свет', 'Сцена', 'Отрисовка']);
      const placed = tabs.flatMap(tab => tab.keys);
      assert.deepEqual([...placed, ...['mode', 'minute'].filter(key => dialog.includes(key))].sort(), dialog, 'Tabs of ' + one.title);
      assert.ok(tabs.every(tab => tab.keys.length) && placed.every(key => rows[key].label), 'Rows of ' + one.title);
      const imports = ['main', 'Scene', 'SettingsDialog', 'config'].flatMap(file => text(`contents/ui/${file}.qml`).match(/^import (Qt|org).*$/gm));
      assert.ok(imports.every(line => / \d+\.\d+/.test(line) === (target === 'mos12')), `${target} imports: ${imports}`);
      assert.equal(/WallpaperItem/.test(text('contents/ui/main.qml')), target === 'mos13');
    }
  }
}

(async () => {
  const {scenes, packages} = plan(process.argv.slice(2)), zips = {};
  for (const one of scenes) {
    zips[one.key] = unzipSync(fs.readFileSync(path.join(root, `dist/${one.name}-win-${version}.zip`)));
    checkZip(one, zips[one.key]);
  }
  for (const pack of packages) checkPackage(pack, zips);
  console.log('PASS contents:', [...scenes.map(one => one.name + ' ZIP'), ...packages.map(pack => pack.name + ' for MOS 12 and MOS 13')].join(', '));
  const browser = await chromium.launch(options);
  try {
    for (const one of scenes) {
      const directory = path.join(root, '.cache/windows-theme', one.key), out = path.join(root, '.cache/pages', one.key);
      for (const old of [directory, out]) {
        fs.rmSync(old, {recursive: true, force: true});
        fs.mkdirSync(old, {recursive: true});
      }
      for (const [file, bytes] of Object.entries(zips[one.key])) fs.writeFileSync(path.join(directory, file), bytes);
      const json = file => JSON.parse(Buffer.from(zips[one.key][file]).toString());
      // Every scene starts with a clean browser: the pages remember the last version.
      const context = await browser.newContext();
      await checksOf(one).check({browser: context, out, json, url: pathToFileURL(path.join(directory, 'index.html')).href});
      await context.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
