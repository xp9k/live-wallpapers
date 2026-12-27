'use strict';
// Draws the plates of the picture with the video card, from the folder of the scene:
//   node build/picture/render.cjs [--plate=far,middle,front] [--size=3840x2160]
//     [--quick=1  few samples, for a first look] [--crop=x,y,w,h in points of the picture]
//     [--out=folder  leaves src/assets/picture alone] [--castle=file.js] [--fir=file.js  other models]
//     [--air=1  only src/assets/fir/air.bin: light of castle, sun and moon round the fir]
//     [--pack=only  packs what the last run has drawn] [--light=only  only the light of the fir, after its bulbs have moved]
// render.js draws in Chromium, pack.py writes the pictures and picture.json. Raw maps stay in .cache/render.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {chromium, options: common} = require('../../../../build/browser.cjs');
// OpenGL builds the long programs of the materials in seconds, Direct3D needs minutes.
const options = {...common, args: common.args.map(one => one.startsWith('--use-angle') ? '--use-angle=gl' : one)};
const home = path.resolve(__dirname, '../..'), root = path.resolve(home, '../..');
const a = Object.fromEntries(process.argv.slice(2).map(s => { const [k, ...v] = s.replace(/^--/, '').split('='); return [k, v.join('=') || '1']; }));
const raw = path.join(home, '.cache', a.raw || 'render'), names = ['far', 'middle', 'front'];
const size = (a.size || '3840x2160').split('x').map(Number), quick = a.quick === '1';
const plates = a.plate ? a.plate.split(',') : names;
const kinds = {'.html': 'text/html', '.js': 'text/javascript'};

// The page may read the repository, and what it draws is written into rows of raw files.
const files = new Map();
function save(query, body) {
  const {name, x, y, w, h, W = size[0], H = size[1]} = Object.fromEntries(query);
  if (!/^[a-z]+-[a-z-]+$/.test(name)) throw new Error('Bad name ' + name);
  if (!files.has(name)) {
    const file = path.join(raw, name + '.raw'), id = fs.openSync(file, 'w');
    fs.ftruncateSync(id, W * H * 4);
    files.set(name, id);
  }
  for (let row = 0; row < +h; row++) fs.writeSync(files.get(name), body, row * w * 4, w * 4, ((+y + row) * W + +x) * 4);
}
const server = http.createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  if (request.method === 'POST' && url.pathname === '/save') {
    const parts = [];
    request.on('data', part => parts.push(part)).on('end', () => { try { save(url.searchParams, Buffer.concat(parts)); response.end('ok'); } catch (error) { console.error(error); response.writeHead(500).end(); } });
    return;
  }
  const file = path.join(root, decodeURIComponent(url.pathname));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return void response.writeHead(404).end();
  response.writeHead(200, {'content-type': kinds[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store'});
  fs.createReadStream(file).pipe(response);
});

async function draw() {
  fs.mkdirSync(raw, {recursive: true});
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const site = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(options);
  try {
    const page = await browser.newPage(), errors = [];
    page.setDefaultTimeout(0);
    page.on('console', m => console.log((m.type() === 'error' ? 'ERROR ' : '') + m.text().slice(0, 3000)));
    page.on('pageerror', e => { errors.push(e.message); console.error('ERROR', e.stack); });
    await page.goto(site + '/scenes/castle/build/picture/render.html');
    await page.waitForFunction(() => globalThis.render);
    const model = (file, own) => file === 'none' ? null : file ? '/' + path.relative(root, path.resolve(file)).replaceAll('\\', '/') : fs.existsSync(path.join(__dirname, own)) ? './' + own : null;
    const result = await page.evaluate(o => render(o), {
      plates: a.air ? [] : plates, air: a.air && {low: [-12.5, -.5, -30], large: [12, 17.5, 12.5], many: [14, 26, 14]}, size, castle: model(a.castle, 'castle.js'), fir: model(a.fir, 'fir.js'), light: a.light, crop: a.crop && a.crop.split(',').map(Number),
      samples: Number(a.samples || (quick ? 6 : 16)), skies: Number(a.skies || (quick ? 48 : 256)), lampLooks: quick ? 1 : 4, echo: quick ? 4 : 12, tile: [1920, 1088],
    });
    if (a.air) {
      // Cells x y z, number of maps; lowest corner, size in metres; then a byte for every cell, map by map.
      const {low, large, many, count, bytes} = result.air, head = Buffer.alloc(40);
      [...many, count].forEach((v, i) => head.writeInt32LE(v, i * 4));
      [...low, ...large].forEach((v, i) => head.writeFloatLE(v, 16 + i * 4));
      fs.writeFileSync(path.join(home, 'src/assets/fir/air.bin'), Buffer.concat([head, Buffer.from(bytes, 'base64')]));
      return;
    }
    fs.writeFileSync(path.join(raw, 'model.json'), JSON.stringify({size, ...result}));
    if (errors.length) throw new Error(errors.join('\n'));
  } finally {
    await browser.close();
    server.close();
    for (const id of files.values()) fs.closeSync(id);
  }
}
(async () => {
  // A plate that is not there must not leave its old pictures behind.
  if (a.pack !== 'only') await draw();
  if (a.air) return;
  const out = path.resolve(a.out || path.join(home, 'src/assets/picture'));
  fs.mkdirSync(out, {recursive: true});
  const run = spawnSync('python', [path.join(__dirname, 'pack.py'), raw, out, ...quick || a.crop ? ['--quick'] : []], {stdio: 'inherit'});
  process.exitCode = run.status ?? 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
