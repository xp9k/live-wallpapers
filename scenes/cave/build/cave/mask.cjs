'use strict';
// Outline of the finished furniture as the eye sees it: .cache/cave/furniture.png, 1360 x 765.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const {chromium, options} = require('../../../../build/browser.cjs');
const {bundleFile: bundle} = require('../../../../build/page.cjs');
(async () => {
  const dir = path.join(root, '.cache/cave/mask');
  fs.mkdirSync(dir, {recursive: true});
  bundle(path.join(__dirname, '../studio.js'), path.join(dir, 'studio.js'));
  fs.writeFileSync(path.join(dir, 'studio.html'), '<!doctype html><style>body{margin:0;background:#000;overflow:hidden}canvas{display:block;width:100vw;height:100vh}</style><canvas id=scene></canvas><script src=studio.js></script>');
  const browser = await chromium.launch(options);
  try {
    const page = await browser.newPage({viewport: {width: 1360, height: 765}});
    await page.goto('file:///' + path.join(dir, 'studio.html').replaceAll('\\', '/'));
    await page.evaluate(names => studio.open({quality: 'ultra'}, names), ['bed', 'bedding', 'nightstand', 'bookcase', 'table', 'chairs', 'rug']);
    const data = await page.evaluate(() => {
      const {T, room: {renderer, world: {scene, camera}}} = studio;
      scene.overrideMaterial = new T.MeshBasicMaterial({color: 0xffffff, side: T.DoubleSide});
      renderer.setRenderTarget(null); renderer.clear(); renderer.render(scene, camera);
      return document.getElementById('scene').toDataURL('image/png');
    });
    fs.writeFileSync(path.join(root, '.cache/cave/furniture.png'), Buffer.from(data.split(',')[1], 'base64'));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
