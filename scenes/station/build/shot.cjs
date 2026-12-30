'use strict';
// Pictures of the scene from Chromium with the real video card, from the folder of the scene:
//   node build/shot.cjs --tag=NAME [--hour=14,17.5,0] [--time=20] [--lead=0] [--size=1920x1080]
//     [--crop=x,y,w,h in pixels of the painting, drawn as on a 4K screen] [--ref=1 adds the painting below]
//     [--only=sky,plates,...  names of parts.js] [--set=wind:2,clouds:many,quality:eco] [--cost=1]
//     [--film=12  so many moments, --every=.25 seconds apart, side by side: shows the motion]
// Files: .cache/NAME/shot-<hour>.png. Everybody who works at the same time uses a tag of their own.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const {chromium, options} = require('../../../build/browser.cjs');
const {bundleFile} = require('../../../build/page.cjs');
const a = Object.fromEntries(process.argv.slice(2).map(s => { const [k, ...v] = s.replace(/^--/, '').split('='); return [k, v.join('=') || '1']; }));
const list = s => s.split(',').map(Number);
(async () => {
  const dir = path.join(root, '.cache', a.tag || 'shot');
  fs.mkdirSync(dir, {recursive: true});
  bundleFile(path.join(__dirname, 'studio.js'), path.join(dir, 'studio.js'));
  fs.writeFileSync(path.join(dir, 'studio.html'), '<!doctype html><style>body{margin:0;background:#000;overflow:hidden}canvas{display:block;width:100vw;height:100vh}</style><canvas id=scene></canvas><script src=studio.js></script>');
  const crop = a.crop && list(a.crop), [width, height] = (a.size || (crop ? '3840x2160' : '1920x1080')).split('x').map(Number);
  const browser = await chromium.launch(options);
  try {
    const page = await browser.newPage({viewport: {width, height}}), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|ReadPixels/.test(m.text())) errors.push(m.text().slice(0, 1500)); });
    await page.goto('file:///' + path.join(dir, 'studio.html').replaceAll('\\', '/'));
    const set = Object.fromEntries((a.set || '').split(',').filter(Boolean).map(s => s.split(':'))), time = Number(a.time || 20);
    await page.evaluate(([o, n]) => studio.open(o, n), [{...set, time}, a.only ? a.only.split(',') : null]);
    const film = Number(a.film || 1), every = Number(a.every || .25), lead = Number(a.lead || 0);
    for (const hour of list(a.hour || '14')) {
      const file = path.join(dir, 'shot-' + String(hour).replace('.', '_') + '.png');
      const ref = a.ref && 'data:image/webp;base64,' + fs.readFileSync(path.join(root, 'build', 'picture', 'painting-4k.webp')).toString('base64');
      // The picture is copied in the same task that draws it.
      const data = await page.evaluate(async ([hour, time, lead, crop, ref, film, every]) => {
        const scene = document.getElementById('scene'), [x, y, w, h] = crop ?? [0, 0, 1280, 720], q = scene.width / 1280;
        const most = film > 1 ? 520 : 1920, s = Math.min(crop ? 3 : 1.5, most / w), out = document.createElement('canvas'), g = out.getContext('2d');
        const columns = Math.min(film, 4), rows = Math.ceil(film / columns);
        out.width = Math.round(w * s) * columns; out.height = Math.round(h * s) * (rows + (ref ? 1 : 0));
        g.imageSmoothingQuality = 'high';
        for (let i = 0; i < film; i++) {
          if (!i || !lead) studio.paint(hour, time + i * every, lead);
          else { for (let t = 0; t < every - 1e-6; t += 1 / 30) studio.scene.step(1 / 30); studio.scene.draw(hour); }
          g.drawImage(scene, x * q, y * q, w * q, h * q, (i % columns) * Math.round(w * s), Math.floor(i / columns) * Math.round(h * s), Math.round(w * s), Math.round(h * s));
        }
        if (ref) { const image = new Image(); image.src = ref; await image.decode(); const k = image.width / 1280; g.drawImage(image, x * k, y * k, w * k, h * k, 0, rows * Math.round(h * s), Math.round(w * s), Math.round(h * s)); }
        return out.toDataURL('image/png');
      }, [hour, time, lead, crop, ref, film, every]);
      fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
      console.log(file);
    }
    if (a.cost) console.log('frame ms at', width + 'x' + height, await page.evaluate(() => studio.cost()));
    if (errors.length) { console.error('ERRORS:\n' + [...new Set(errors)].join('\n')); process.exitCode = 1; }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
