'use strict';
// Takes from the three-dimensional room what the 2.5D picture needs, see compose.py:
// the room without curtains, the cloth alone and a record of its motion. Output: .cache/picture.
const fs = require('node:fs');
const path = require('node:path');
const {buildSync} = require('esbuild');
const {chromium, options} = require('../../../../build/browser.cjs');
const {loader} = require('../../../../build/page.cjs');
const out = path.resolve(__dirname, '../../.cache/picture');
const seconds = 72, rate = 10;

(async () => {
  fs.mkdirSync(out, {recursive: true});
  const [{text}] = buildSync({entryPoints: [path.join(__dirname, 'bake.js')], bundle: true, write: false, loader, globalName: 'bake'}).outputFiles;
  const browser = await chromium.launch(options);
  try {
    const fresh = async () => {
      const page = await browser.newPage({viewport: {width: 3840, height: 2160}});
      page.on('pageerror', error => { throw error; });
      await page.addScriptTag({content: text});
      return page;
    };
    const save = async (page, name, bytes) => {
      const file = fs.openSync(path.join(out, name), 'w'), size = 24 << 20;
      const length = await page.evaluate(b => eval(b).length, bytes);
      for (let from = 0; from < length; from += size) {
        fs.writeSync(file, Buffer.from(await page.evaluate(([b, f, s]) => bake.piece(eval(b), f, s), [bytes, from, size]), 'base64'));
      }
      fs.closeSync(file);
    };
    let page = await fresh();
    fs.writeFileSync(path.join(out, 'room.png'), Buffer.from((await page.evaluate(() => bake.plate())).split(',')[1], 'base64'));
    await page.close();
    page = await fresh();
    const nets = await page.evaluate(() => bake.cloth());
    await save(page, 'cloth-black.raw', 'shots[0]');
    await save(page, 'cloth-white.raw', 'shots[1]');
    await save(page, 'panes-black.raw', 'shots[2]');
    await save(page, 'panes-white.raw', 'shots[3]');
    await page.close();
    page = await fresh();
    await page.evaluate(async ([s, r]) => { globalThis.nets = await bake.motion(s, r); }, [seconds, rate]);
    await save(page, 'motion-left.raw', 'nets[0]');
    await save(page, 'motion-right.raw', 'nets[1]');
    fs.writeFileSync(path.join(out, 'motion.json'), JSON.stringify({seconds, rate, nets}));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
