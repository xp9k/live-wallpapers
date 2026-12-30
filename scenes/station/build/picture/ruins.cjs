'use strict';
// Paints the ruins into the painting: build/picture/painting.png and ruins-cover.png.
//   node build/picture/ruins.cjs
//   python build/picture/restore.py build/picture/painting.png build/picture/painting-4k.webp
// ruins.js holds the drawings, ruins.py sets them in. Wants the Japanese fonts of Windows (the board).
const fs = require('fs'), path = require('path'), {spawnSync} = require('child_process');
const root = path.resolve(__dirname, '../..'), cache = path.join(root, '.cache/ruins');
const {chromium, options} = require(path.join(root, '../../build/browser.cjs'));
(async () => {
  fs.mkdirSync(cache, {recursive: true});
  const browser = await chromium.launch(options);
  try {
    const page = await browser.newPage();
    page.on('pageerror', error => { console.error(error.message); process.exitCode = 1; });
    await page.setContent('<!doctype html><meta charset="utf-8">');
    await page.addScriptTag({content: fs.readFileSync(path.join(__dirname, 'ruins.js'), 'utf8')});
    const painting = fs.readFileSync(path.join(__dirname, 'painting-4k.webp'), 'base64');
    await page.evaluate(url => setSource(url), 'data:image/webp;base64,' + painting);
    for (const name of await page.evaluate(() => names))
      fs.writeFileSync(path.join(cache, name + '.png'), Buffer.from(await page.evaluate(name => paintLayer(name), name), 'base64'));
  } finally { await browser.close(); }
  const run = spawnSync('python', [path.join(__dirname, 'ruins.py')], {stdio: 'inherit'});
  if (run.status) process.exitCode = run.status;
})();
