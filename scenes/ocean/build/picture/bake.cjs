'use strict';
// Takes the three-dimensional reef apart for the 2.5D picture, see bake.js.
// Output: .cache/picture, raw numbers for compose.py. Then: python build/picture/compose.py
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
process.chdir(root);
const {buildSync} = require('esbuild');
const {chromium, options} = require('../../../../build/browser.cjs');
const {loader} = require('../../../../build/page.cjs');
const out = path.join(root, '.cache/picture');

(async () => {
  fs.rmSync(out, {recursive: true, force: true});
  fs.mkdirSync(out, {recursive: true});
  const [{text}] = buildSync({entryPoints: [path.join(__dirname, 'bake.js')], bundle: true, write: false, loader, globalName: 'bake'}).outputFiles;
  const browser = await chromium.launch(options);
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 720}});
    page.on('pageerror', error => { throw error; });
    page.on('console', message => { if (message.type() === 'error') console.error(message.text()); });
    await page.addScriptTag({content: text});
    const save = async (name, run, ...values) => {
      const file = fs.openSync(path.join(out, name + '.raw'), 'w'), size = 24 << 20;
      const length = await page.evaluate(([r, v]) => { globalThis.kept = bake[r](...v); return kept.length; }, [run, values]);
      for (let from = 0; from < length; from += size) {
        fs.writeSync(file, Buffer.from(await page.evaluate(([f, s]) => bake.piece(kept, f, s), [from, size]), 'base64'));
      }
      fs.closeSync(file);
    };
    const scene = await page.evaluate(() => bake.open());
    const cards = await page.evaluate(() => bake.plan());
    fs.writeFileSync(path.join(out, 'scene.json'), JSON.stringify({...scene, cards}));
    for (const k of cards.keys()) for (let part = 0; part < 4; part++) await save('card-' + k + '-' + part, 'card', k, part);
    console.log('Baked into .cache/picture, cards:', cards.length);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
