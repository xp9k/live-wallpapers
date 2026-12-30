'use strict';
// Pictures of the scene from Chromium with the real video card.
// node build/shot.cjs --tag=NAME [--hour=12,0] [--time=5] [--parts=bed,bedding] [--size=1360x765]
//   [--crop=x,y,w,h in reference pixels 2720x1530] [--eye=x,y,z --at=x,y,z --fov=40]
//   [--ref=1 adds the same crop of the reference below] [--quality=ultra] [--cost=1] [--set=fireflies:40]
// Files: .cache/NAME/shot-<hour>.png. Every subagent uses its own tag.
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
    await page.evaluate(([o, n]) => studio.open(o, n), [{quality: a.quality || 'ultra', ...set}, a.parts ? a.parts.split(',') : null]);
    if (a.eye) await page.evaluate(([e, t, f]) => studio.look(e, t, f), [list(a.eye), list(a.at || '0,.6,-5'), Number(a.fov || 40)]);
    for (const hour of list(a.hour || '12')) {
      const file = path.join(dir, 'shot-' + String(hour).replace('.', '_') + '.png');
      const k = width / 2720;
      const [x, y, w, h] = a.crop ? list(a.crop) : [0, 0, 2720, 1530];
      // The picture is read in the same task that draws it.
      const data = await page.evaluate(([hr, t]) => { studio.paint(hr, t); return document.getElementById('scene').toDataURL('image/png'); }, [hour, Number(a.time || 5)]);
      fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
      if (a.crop || a.ref) {
        const ref = 'data:image/webp;base64,' + fs.readFileSync(path.join(root, 'build', 'cave', 'reference.webp')).toString('base64');
        const out = await page.evaluate(async ([own, ref, x, y, w, h, both]) => {
          const load = async u => { const i = new Image(); i.src = u; await i.decode(); return i; };
          const s = Math.min(3, 1400 / w), c = document.createElement('canvas'), g = c.getContext('2d');
          c.width = w * s; c.height = h * s * (both ? 2 : 1);
          const i = await load(own), q = i.width / 2720;
          g.drawImage(i, x * q, y * q, w * q, h * q, 0, 0, w * s, h * s);
          if (both) g.drawImage(await load(ref), x, y, w, h, 0, h * s, w * s, h * s);
          return c.toDataURL('image/png');
        }, [data, ref, x, y, w, h, !!a.ref]);
        fs.writeFileSync(file, Buffer.from(out.split(',')[1], 'base64'));
      }
      console.log(file);
    }
    if (a.cost) console.log('frame ms:', await page.evaluate(() => studio.cost()));
    console.log(await page.evaluate(() => { const i = studio.room.renderer.info; return JSON.stringify({gpu: (() => { const g = studio.room.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL); })(), calls: i.render.calls, triangles: i.render.triangles, textures: i.memory.textures}); }));
    if (errors.length) { console.error('ERRORS:\n' + [...new Set(errors)].join('\n')); process.exitCode = 1; }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
