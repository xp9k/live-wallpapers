'use strict';
// Pictures of the three-dimensional reef from Chromium with the real video card.
// node build/shot.cjs --tag=NAME [--hour=12,17] [--time=5,6.5] [--parts=ground,sea] [--blocks=table,fan | --blocks=1]
//   [--size=1600x900] [--level=0..3] [--crop=x,y,w,h in shares of the picture, 0..1] [--zoom=2]
//   [--eye=x,y,z --at=x,y,z --fov=40] [--set=clouds:many,waves:150] [--cost=1] [--sheet=N all pictures in one, N in a row]
// parts: names of functions in src/modules, from src/modules/parts.js or a file of the same name (default: parts.js).
// blocks: plain bodies for these kinds of coral, 1 for all. Files: .cache/NAME/<hour>-<time>.jpg, or sheet.jpg.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const {chromium, options} = require('../../../build/browser.cjs');
const {bundleFile: bundle} = require('../../../build/page.cjs');
const a = Object.fromEntries(process.argv.slice(2).map(s => { const [k, ...v] = s.replace(/^--/, '').split('='); return [k, v.join('=') || '1']; }));
const list = s => s.split(',').map(Number);
(async () => {
  const dir = path.join(root, '.cache', a.tag || 'shot');
  fs.mkdirSync(dir, {recursive: true});
  const from = file => JSON.stringify(path.join(root, file).replaceAll('\\', '/')), names = a.parts?.split(',');
  // Only the named parts are bundled: a part that is being written does not disturb the others.
  fs.writeFileSync(path.join(dir, 'entry.js'), `import {studio} from ${from('build/studio.js')}\n`
    + (names ? names.map(name => `import {${name}} from ${from('src/modules/' + name + '.js')}\n`).join('') : `import {parts} from ${from('src/modules/parts.js')}\n`)
    + (a.blocks ? `import {blocks} from ${from('src/modules/blocks.js')}\n` : '')
    + `studio({${names ? names.join(',') : '...parts'}${a.blocks ? ',blocks:blocks(' + (a.blocks === '1' ? '' : a.blocks.split(',').map(k => JSON.stringify(k))) + ')' : ''}})\n`);
  bundle(path.join(dir, 'entry.js'), path.join(dir, 'studio.bundle.js'));
  fs.writeFileSync(path.join(dir, 'studio.html'), '<!doctype html><style>body{margin:0;background:#000;overflow:hidden}canvas{display:block;width:100vw;height:100vh}</style><canvas id=scene></canvas><script src=studio.bundle.js></script>');
  const [width, height] = (a.size || '1600x900').split('x').map(Number);
  const browser = await chromium.launch(options);
  try {
    const page = await browser.newPage({viewport: {width, height}});
    page.setDefaultTimeout(180000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|ReadPixels/.test(m.text())) errors.push(m.text().slice(0, 3000)); });
    await page.goto('file:///' + path.join(dir, 'studio.html').replaceAll('\\', '/'));
    const set = Object.fromEntries((a.set || '').split(',').filter(Boolean).map(s => { const [k, v] = s.split(':'); return [k, isNaN(v) ? v : Number(v)]; }));
    const started = Date.now();
    try { await page.evaluate(([o, l]) => studio.open(o, l), [set, Number(a.level ?? 2)]); }
    catch (error) { throw new Error([error.message, ...errors].join('\n').slice(0, 6000)); }
    if (a.eye) await page.evaluate(([e, t, f]) => studio.look(e, t, f), [list(a.eye), list(a.at || '0,.6,-6'), Number(a.fov || 40)]);
    const crop = a.crop ? list(a.crop) : [0, 0, 1, 1], pictures = [];
    for (const hour of list(a.hour || '13')) for (const time of list(a.time || '5')) {
      // The picture is read in the same task that draws it.
      const data = await page.evaluate(async ([hour, time, [x, y, w, h], scale]) => {
        studio.paint(hour, time);
        const own = await createImageBitmap(document.getElementById('scene')), c = document.createElement('canvas'), g = c.getContext('2d');
        c.width = Math.round(w * own.width * scale); c.height = Math.round(h * own.height * scale);
        g.imageSmoothingQuality = 'high';
        g.drawImage(own, x * own.width, y * own.height, w * own.width, h * own.height, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', .92);
      }, [hour, time, crop, Number(a.zoom || 1) * (a.sheet ? 1 / Math.min(2, Number(a.sheet)) : 1)]);
      if (a.sheet) { pictures.push(data); continue; }
      const file = path.join(dir, [hour, time].join('-').replaceAll('.', '_') + '.jpg');
      fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
      console.log(file);
    }
    if (a.sheet) {
      const data = await page.evaluate(async ([list, row]) => {
        const all = await Promise.all(list.map(async u => { const i = new Image(); i.src = u; await i.decode(); return i; }));
        const {width: w, height: h} = all[0], c = document.createElement('canvas'), g = c.getContext('2d');
        c.width = w * row; c.height = h * Math.ceil(all.length / row);
        all.forEach((one, i) => g.drawImage(one, i % row * w, Math.floor(i / row) * h));
        return c.toDataURL('image/jpeg', .9);
      }, [pictures, Number(a.sheet)]);
      fs.writeFileSync(path.join(dir, 'sheet.jpg'), Buffer.from(data.split(',')[1], 'base64'));
      console.log(path.join(dir, 'sheet.jpg'));
    }
    console.log('from open to the last picture', Date.now() - started, 'ms');
    if (a.cost) console.log('median ms of a frame:', JSON.stringify(await page.evaluate(() => studio.cost())));
    console.log(await page.evaluate(() => { const i = studio.reef.renderer.info, g = studio.reef.gl, e = g.getExtension('WEBGL_debug_renderer_info'); studio.reef.renderer.info.autoReset = false; i.reset(); studio.reef.draw(12.001); return JSON.stringify({gpu: e && g.getParameter(e.UNMASKED_RENDERER_WEBGL), calls: i.render.calls, triangles: i.render.triangles, textures: i.memory.textures, geometries: i.memory.geometries, pixels: [g.drawingBufferWidth, g.drawingBufferHeight]}); }));
    if (errors.length) { console.error('ERRORS:\n' + [...new Set(errors)].join('\n')); process.exitCode = 1; }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
