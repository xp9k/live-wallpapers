'use strict';
// The page of a scene: src/main.js starts it and loads the three-dimensional version or the 2.5D
// picture, each a file of its own. New Year, Station and Winter Castle are only pictures. All are bundled from src/modules,
// see "scripts" in scene.cjs.
// "node build/page.cjs [scene...]" bundles the pages for a look in a browser.
const path = require('node:path');
const {buildSync} = require('esbuild');
const {plan} = require('./scenes.cjs');

// Pictures and meshes are inside the scripts: a page opened from file:// may not read files.
const loader = {'.png': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.json': 'json', '.bin': 'binary', '.vert': 'text', '.frag': 'text', '.glsl': 'text'};

// What the page needs at run time.
const files = scene => ['index.html', ...Object.keys(scene.scripts).map(name => name + '.js'), 'still.jpg', 'style.css'];

function bundle(scene) {
  const src = path.join(scene.home, 'src');
  // Chromium 87 is Qt WebEngine 5.15, the oldest engine in use (MOS 12).
  buildSync({entryPoints: Object.fromEntries(Object.entries(scene.scripts).map(([name, file]) => [name, path.join(src, 'modules', file)])),
    outdir: src, bundle: true, minify: true, loader, target: 'chrome87', logLevel: 'warning'});
}
// Studios in scenes/*/build give their own entry and output.
function bundleFile(from, to) {
  buildSync({entryPoints: [from], outfile: to, bundle: true, format: 'iife', loader, target: 'chrome87', legalComments: 'none', logLevel: 'warning'});
}
module.exports = {files, loader, bundle, bundleFile};
if (require.main === module) plan(process.argv.slice(2)).scenes.forEach(bundle);
