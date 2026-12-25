'use strict';
// Pictures of the scene from Chromium with the real video card.
// node build/shot.cjs --tag=NAME [--hour=12,17] [--time=5,6.5] [--mode=2.5d] [--parts=sky,water] [--size=1360x765]
//   [--crop=x,y,w,h in reference pixels 2720x1530] [--eye=x,y,z --at=x,y,z --fov=40]
//   [--ref=1 adds the same crop of the reference below] [--quality=ultra] [--cost=1] [--set=wind:1.5,waves:2]
//   [--sheet=N puts all pictures into one, N in a row]
// Files: .cache/NAME/<hour>-<time>.jpg, or sheet.jpg.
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
  bundle(path.join(__dirname, 'studio.js'), path.join(dir, 'studio.js'));
  fs.writeFileSync(path.join(dir, 'studio.html'), '<!doctype html><style>body{margin:0;background:#000;overflow:hidden}canvas{display:block;width:100vw;height:100vh}</style><canvas id=scene></canvas><script src=studio.js></script>');
  const [width, height] = (a.size || '1360x765').split('x').map(Number);
  const browser = await chromium.launch(options);
  try {
    const page = await browser.newPage({viewport: {width, height}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|ReadPixels/.test(m.text())) errors.push(m.text().slice(0, 1500)); });
    await page.goto('file:///' + path.join(dir, 'studio.html').replaceAll('\\', '/'));
    const set = Object.fromEntries((a.set || '').split(',').filter(Boolean).map(s => s.split(':')));
    const started = Date.now();
    await page.evaluate(([o, n]) => studio.open(o, n), [{quality: a.quality || 'ultra', mode: a.mode || '3d', ...set}, a.parts ? a.parts.split(',') : null]);
    if (a.eye) await page.evaluate(([e, t, f]) => studio.look(e, t, f), [list(a.eye), list(a.at || '0,.6,-15'), Number(a.fov || 40)]);
    const [x, y, w, h] = a.crop ? list(a.crop) : [0, 0, 2720, 2720 * height / width];
    const ref = a.ref && 'data:image/webp;base64,' + fs.readFileSync(path.join(root, '531ccde5-840a-4b81-b9f5-f5b3c219026f.webp')).toString('base64');
    const pictures = [];
    for (const hour of list(a.hour || '17')) for (const time of list(a.time || '5')) {
      // The picture is read in the same task that draws it.
      const data = await page.evaluate(async ([hour, time, ref, x, y, w, h, small]) => {
        studio.paint(hour, time);
        const scene = document.getElementById('scene'), own = await createImageBitmap(scene);
        const load = async u => { const i = new Image(); i.src = u; await i.decode(); return i; };
        const q = own.width / 2720, s = Math.min(w * q < 700 ? 2 * q : q, 2000 / w) * small, c = document.createElement('canvas'), g = c.getContext('2d');
        c.width = Math.round(w * s); c.height = Math.round(h * s) * (ref ? 2 : 1);
        g.imageSmoothingQuality = 'high';
        g.drawImage(own, x * q, y * q, w * q, h * q, 0, 0, w * s, h * s);
        if (ref) g.drawImage(await load(ref), x, y, w, h, 0, h * s, w * s, h * s);
        return c.toDataURL('image/jpeg', .93);
      }, [hour, time, ref, x, y, w, h, a.sheet ? 1 / Math.min(2, Number(a.sheet)) : 1]);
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
        return c.toDataURL('image/jpeg', .92);
      }, [pictures, Number(a.sheet)]);
      fs.writeFileSync(path.join(dir, 'sheet.jpg'), Buffer.from(data.split(',')[1], 'base64'));
      console.log(path.join(dir, 'sheet.jpg'));
    }
    console.log('from open to the last picture', Date.now() - started, 'ms');
    if (a.cost) console.log('frame ms:', await page.evaluate(() => studio.cost()));
    console.log(await page.evaluate(() => { const i = studio.room.renderer.info, g = studio.room.gl, e = g.getExtension('WEBGL_debug_renderer_info'); return JSON.stringify({gpu: e && g.getParameter(e.UNMASKED_RENDERER_WEBGL), textures: i.memory.textures, geometries: i.memory.geometries, pixels: [g.drawingBufferWidth, g.drawingBufferHeight]}); }));
    if (errors.length) { console.error('ERRORS:\n' + [...new Set(errors)].join('\n')); process.exitCode = 1; }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
