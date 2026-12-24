'use strict';
// Takes the light of the three-dimensional cave apart for the 2.5D picture, see bake.js.
// Output: .cache/picture, about 2 GB of raw numbers for compose.py. Then: python build/picture/compose.py
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const {buildSync} = require('esbuild');
const {chromium, options} = require('../../../../build/browser.cjs');
const {loader} = require('../../../../build/page.cjs');
const out = path.join(root, '.cache/picture');
// The beam reaches the cave between these hours; the moon goes the same way at night.
const first = 6.5, last = 17.5, shares = 265, mists = 67, bounces = 12;
const angles = [-60, -30, 0, 30, 60];

(async () => {
  fs.mkdirSync(out, {recursive: true});
  const [{text}] = buildSync({entryPoints: [path.join(__dirname, 'bake.js')], bundle: true, write: false, loader, globalName: 'bake'}).outputFiles;
  const browser = await chromium.launch(options);
  try {
    const page = await browser.newPage({viewport: {width: 2560, height: 1440}});
    page.on('pageerror', error => { throw error; });
    await page.addScriptTag({content: text});
    const save = async (name, run, ...values) => {
      const file = fs.openSync(path.join(out, name + '.raw'), 'w'), size = 24 << 20;
      const length = await page.evaluate(([r, v]) => { globalThis.kept = bake[r](...v); return kept.length; }, [run, values]);
      for (let from = 0; from < length; from += size) {
        fs.writeSync(file, Buffer.from(await page.evaluate(([f, s]) => bake.piece(kept, f, s), [from, size]), 'base64'));
      }
      fs.closeSync(file);
    };
    const hour = (k, count) => first + (last - first) * k / (count - 1);
    const {white, flies} = await page.evaluate(() => bake.open());
    const exposures = await page.evaluate(() => bake.exposures());
    fs.writeFileSync(path.join(out, 'scene.json'), JSON.stringify({white, first, last, shares, mists, bounces, angles, exposures, flies}));
    await save('sky', 'sky');
    await save('plant-sky', 'plantSky');
    for (const [k, angle] of angles.entries()) await save('direct-' + k, 'direct', angle);
    await save('plant-direct', 'direct', 0, false);
    await save('sway', 'sway');
    await save('mist-sky', 'mist', null);
    await save('depth', 'depth');
    for (let k = 0; k < mists; k++) await save('mist-' + k, 'mist', hour(k, mists));
    for (let k = 0; k < bounces; k++) await save('bounce-' + k, 'indirect', hour(k, bounces));
    for (let k = 0; k < shares; k++) await save('share-' + k, 'share', hour(k, shares));
    console.log('Baked into .cache/picture');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
