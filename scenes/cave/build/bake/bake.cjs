'use strict';
// Bakes how light travels in the cave: node build/bake/bake.cjs [--parts=cave,bed,...] [--draft]
// Run it again when the shape or the colours of solid objects have changed.
// Chromium gives the meshes and plain pictures of their colours. The surfaces are divided into
// some hundred patches. Rays find what share of every patch's view belongs to the others, to the
// sky in the hole and to the mouth, how much of the beam it gets at every hour, and what a grid
// of probes in the air sees of every patch. src/modules/transfer.js puts it together at run time.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {Worker} = require('node:worker_threads');
const {build, caster} = require('./bvh.cjs');
const root = path.resolve(__dirname, '../..');
const {chromium, options} = require('../../../../build/browser.cjs');
const {bundleFile: bundle} = require('../../../../build/page.cjs');
const a = Object.fromEntries(process.argv.slice(2).map(s => { const [k, v] = s.replace(/^--/, '').split('='); return [k, v ?? '1']; }));
const parts = (a.parts || 'cave,formations,bed,bedding,nightstand,bookcase,table,chairs,rug').split(',');
const MOST = 420, RANK = 64, HOURS = 97, STEP = .46;
const eyes = [[0, 1.57, -.3], [0, 1.5, -3.2], [-1.4, 2.2, -4.2], [1.9, 2, -4.4], [0, 1.6, -7], [-1.2, 2.4, -7.5], [1.8, 1.4, -8], [.1, 3, -5.5], [2.9, 1.5, -6.6], [.7, .6, -5.6], [-3, 1.6, -3.6]];

async function scene() {
  const dir = path.join(root, '.cache/bake');
  fs.mkdirSync(dir, {recursive: true});
  bundle(path.join(root, 'build/studio.js'), path.join(dir, 'studio.js'));
  fs.writeFileSync(path.join(dir, 'studio.html'), '<!doctype html><canvas id=scene></canvas><script src=studio.js></script>');
  const browser = await chromium.launch(options);
  try {
    const page = await browser.newPage({viewport: {width: 640, height: 360}});
    page.on('pageerror', e => console.error(e.message));
    await page.goto('file:///' + path.join(dir, 'studio.html').replaceAll('\\', '/'));
    await page.evaluate(p => studio.open({quality: 'eco'}, p), parts);
    const floats = s => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
    const meshes = [];
    const count = await page.evaluate(() => studio.solids());
    for (let i = 0; i < count; i++) {
      const m = await page.evaluate(k => studio.solid(k), i);
      meshes.push({part: m.part, tri: floats(m.data)});
    }
    const shots = [];
    for (const eye of eyes) for (let side = 0; side < 6; side++) {
      const s = await page.evaluate(([e, k]) => studio.colours(e, k), [eye, side]);
      shots.push({eye, rays: floats(s.rays), colours: floats(s.colours)});
    }
    return {meshes, shots};
  } finally { await browser.close(); }
}
// Workers with a simple queue.
function crew(data) {
  const waiting = [], open = new Map(); let next = 0;
  const workers = Array.from({length: Math.max(1, os.availableParallelism() - 2)}, () => {
    const worker = new Worker(path.join(__dirname, 'worker.cjs'), {workerData: data});
    worker.free = true;
    worker.on('message', ({id, result}) => { open.get(id)(result); open.delete(id); worker.free = true; feed(); });
    worker.on('error', e => { throw e; });
    return worker;
  });
  function feed() { for (const w of workers) if (w.free && waiting.length) { w.free = false; w.postMessage(waiting.shift()); } }
  return {
    run: (kind, jobs) => Promise.all(jobs.map(job => new Promise(done => { const id = next++; open.set(id, done); waiting.push({id, kind, job}); feed(); }))),
    end: () => Promise.all(workers.map(w => w.terminate()))
  };
}
const share = (Type, n) => new Type(new SharedArrayBuffer(n * Type.BYTES_PER_ELEMENT));

// Eigenvectors of a symmetric matrix by orthogonal iteration.
function strongest(M, n, rank) {
  let Q = Array.from({length: rank}, () => Float64Array.from({length: n}, () => Math.random() - .5));
  const tidy = () => { for (let i = 0; i < rank; i++) { for (let k = 0; k < 2; k++) for (let j = 0; j < i; j++) { let d = 0; for (let x = 0; x < n; x++) d += Q[i][x] * Q[j][x]; for (let x = 0; x < n; x++) Q[i][x] -= d * Q[j][x]; } const l = Math.hypot(...Q[i]) || 1; for (let x = 0; x < n; x++) Q[i][x] /= l; } };
  tidy();
  for (let k = 0; k < 40; k++) { Q = Q.map(q => { const r = new Float64Array(n); for (let y = 0; y < n; y++) { let s = 0; const o = y * n; for (let x = 0; x < n; x++) s += M[o + x] * q[x]; r[y] = s; } return r; }); tidy(); }
  return Q;
}

(async () => {
  const began = Date.now(), say = s => console.log(((Date.now() - began) / 1000).toFixed(1) + ' s  ' + s);
  const {hole} = await import('../../src/modules/heavens.js'), {hollow, view} = await import('../../src/modules/layout.js');
  const {meshes, shots} = await scene();
  const total = meshes.reduce((s, m) => s + m.tri.length / 9, 0);
  const tri = share(Float32Array, total * 9), partOf = new Uint8Array(total);
  let at = 0;
  for (const m of meshes) { tri.set(m.tri, at * 9); partOf.fill(parts.indexOf(m.part), at, at + m.tri.length / 9); at += m.tri.length / 9; }
  const tree = build(tri), cast = caster(tree);
  say(total + ' triangles in ' + meshes.length + ' meshes');
  const base = {tree, tri, hole: hole.at, radius: hole.radius};

  // Triangles that can be seen from inside, and from which side.
  let team = crew(base);
  const free = [...eyes];
  while (free.length < 240) {
    // Free points are found by walking from the known ones.
    const p = free[Math.floor(Math.random() * free.length)], z = Math.random() * 2 - 1, an = Math.random() * 6.283, r = Math.sqrt(1 - z * z), d = [r * Math.cos(an), z, r * Math.sin(an)], h = cast(...p, ...d), t = (h ? h.t : 1.5) * (.2 + .6 * Math.random());
    const q = p.map((v, i) => v + d[i] * t);
    if (q[2] < 1.5 && q[1] < 5) free.push(q);
  }
  const front = new Uint32Array(total), back = new Uint32Array(total);
  for (const r of await team.run('look', free.map(p => ({points: [p], rays: a.draft ? 6000 : 30000})))) for (let i = 0; i < total; i++) { front[i] += r.front[i]; back[i] += r.back[i]; }
  await team.end();
  const flip = share(Uint8Array, total), area = new Float64Array(total), normals = new Float32Array(total * 3);
  let turned = 0;
  for (let i = 0; i < total; i++) {
    const t = i * 9, u = [0, 1, 2].map(k => tri[t + 3 + k] - tri[t + k]), v = [0, 1, 2].map(k => tri[t + 6 + k] - tri[t + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    flip[i] = back[i] > front[i] ? 1 : 0; turned += flip[i];
    area[i] = l / 2;
    for (let k = 0; k < 3; k++) normals[i * 3 + k] = n[k] / l * (flip[i] ? -1 : 1);
  }
  say('seen from inside; backs on ' + (100 * turned / total).toFixed(1) + '%');

  // Patches: seen triangles of one object, one cell and one main direction.
  const patchOf = share(Int32Array, total);
  let size = .8, groups;
  for (;; size *= 1.08) {
    groups = new Map();
    for (let i = 0; i < total; i++) {
      patchOf[i] = -1;
      if (!(front[i] + back[i])) continue;
      const small = parts[partOf[i]] !== 'cave' && parts[partOf[i]] !== 'vault', s = small ? size * .8 : size, n = normals.subarray(i * 3, i * 3 + 3);
      const m = Math.abs(n[1]) > .55 ? (n[1] > 0 ? 0 : 1) : Math.abs(n[0]) > Math.abs(n[2]) ? (n[0] > 0 ? 2 : 3) : (n[2] > 0 ? 4 : 5);
      const c = [0, 1, 2].map(k => Math.floor((tri[i * 9 + k] + tri[i * 9 + 3 + k] + tri[i * 9 + 6 + k]) / 3 / s));
      const key = [small ? 1 + (parts[partOf[i]].startsWith('bedd') ? 1 : 0) : 0, m, ...c].join();
      let g = groups.get(key);
      if (!g) groups.set(key, g = {list: [], hits: 0, area: 0});
      g.list.push(i); g.hits += front[i] + back[i]; g.area += area[i];
    }
    const all = [...groups.values()].sort((p, q) => q.hits - p.hits), sum = all.reduce((s, g) => s + g.hits, 0);
    // Rare ones are left out if the rest still covers nearly everything.
    let kept = 0, n = 0;
    while (n < all.length && kept < sum * .992) kept += all[n++].hits;
    if (n <= MOST) { groups = all.slice(0, n); break; }
  }
  const P = groups.length;
  groups.forEach((g, p) => { for (const i of g.list) patchOf[i] = p; });
  say(P + ' patches of ' + size.toFixed(2) + ' m');

  team = crew({...base, patchOf, flip, patches: P});
  const paint = new Float64Array(P * 4);
  for (const r of await team.run('paint', shots)) for (let i = 0; i < r.length; i++) paint[i] += r[i];
  const albedo = Array.from({length: P}, (_, p) => { const n = paint[p * 4 + 3]; return n > 2 ? [0, 1, 2].map(c => Math.min(.85, Math.max(.01, paint[p * 4 + c] / n))) : [.16, .13, .10]; });
  say('mean colour ' + [0, 1, 2].map(c => (albedo.reduce((s, q) => s + q[c], 0) / P).toFixed(3)));
  say('without a picture: ' + albedo.filter((_, p) => !(paint[p * 4 + 3] > 2)).length);
  // What the viewer sees sets the exposure.
  const look = new Float64Array(P);
  for (let y = 0; y < 90; y++) for (let x = 0; x < 160; x++) {
    const d = [((x + .5) / 160 - .5) * view.width / view.focal, (view.horizon - (y + .5) / 90 * view.height) / view.focal, -1], h = cast(...view.eye, ...d);
    if (h && patchOf[h.id] >= 0) look[patchOf[h.id]] += 1 / 14400;
  }

  const suns = Array.from({length: HOURS}, (_, k) => { const h = 6 + 12 * k / (HOURS - 1), g = (h - 12) * Math.PI / 12; return [Math.sin(g), Math.cos(g) * Math.cos(Math.PI / 6), -Math.cos(g) * Math.sin(Math.PI / 6)]; });
  const N = a.draft ? 400 : 3000;
  const seen = await team.run('patch', groups.map(g => {
    const sums = []; let s = 0;
    for (const i of g.list) sums.push(s += area[i]);
    const points = new Float32Array(N * 6);
    for (let k = 0; k < N; k++) {
      const v = (k + Math.random()) / N * s; let l = 0, r = sums.length - 1;
      while (l < r) { const m = (l + r) >> 1; if (sums[m] < v) l = m + 1; else r = m; }
      const i = g.list[l]; let p = Math.random(), q = Math.random(); if (p + q > 1) { p = 1 - p; q = 1 - q; }
      for (let c = 0; c < 3; c++) { points[k * 6 + c] = tri[i * 9 + c] * (1 - p - q) + tri[i * 9 + 3 + c] * p + tri[i * 9 + 6 + c] * q; points[k * 6 + 3 + c] = normals[i * 3 + c]; }
    }
    return {points, rays: a.draft ? 10 : 20, suns};
  }));
  say('patches done; lost ' + (100 * seen.reduce((s, r) => s + r.lost, 0) / P).toFixed(2) + '%, sky ' + (100 * seen.reduce((s, r) => s + r.sky, 0) / P).toFixed(2) + '%, mouth ' + (100 * seen.reduce((s, r) => s + r.mouth, 0) / P).toFixed(2) + '%');
  const lit = suns.map((_, k) => groups.reduce((s, g, p) => s + g.area * seen[p].beam[k], 0));
  say('beam in m2 by hour: ' + lit.filter((_, k) => k % 8 === 0).map(v => v.toFixed(2)).join(' '));

  // Probes.
  const min = hollow.min, span = hollow.max.map((v, i) => v - min[i]), count = span.map(v => Math.round(v / STEP) + 1), spots = [];
  for (let z = 0; z < count[2]; z++) for (let y = 0; y < count[1]; y++) for (let x = 0; x < count[0]; x++) spots.push([x, y, z].map((v, i) => min[i] + v / (count[i] - 1) * span[i]));
  const R = spots.length, columns = P + 1, table = new Float32Array(R * 4 * columns);
  const good = new Uint8Array(R);
  const probes = await team.run('probe', spots.map(p => ({at: p, rays: a.draft ? 400 : 9600})));
  await team.end();
  probes.forEach((r, i) => { good[i] = r.bad < .12 ? 1 : 0; for (let c = 0; c < columns; c++) for (let k = 0; k < 4; k++) table[(i * 4 + k) * columns + c] = r.c[c * 4 + k]; });
  const valid = good.reduce((s, v) => s + v, 0);
  // Probes in the rock and in furniture repeat what their free neighbours see.
  let holes = R - valid;
  for (let round = 1; holes > 0 && round < 60; round++) {
    const done = [];
    for (let i = 0; i < R; i++) {
      if (good[i]) continue;
      const x = i % count[0], y = Math.floor(i / count[0]) % count[1], z = Math.floor(i / count[0] / count[1]), near = [];
      for (let dz = -1; dz < 2; dz++) for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
        const X = x + dx, Y = y + dy, Z = z + dz;
        if (X < 0 || Y < 0 || Z < 0 || X >= count[0] || Y >= count[1] || Z >= count[2]) continue;
        const j = X + count[0] * (Y + count[1] * Z);
        if (good[j]) near.push([j, 1 / (dx * dx + dy * dy + dz * dz)]);
      }
      if (!near.length) continue;
      const w = near.reduce((s, q) => s + q[1], 0);
      for (let k = 0; k < 4; k++) { const o = (i * 4 + k) * columns; table.fill(0, o, o + columns); for (const [j, v] of near) { const q = (j * 4 + k) * columns; for (let c = 0; c < columns; c++) table[o + c] += table[q + c] * v / w; } }
      done.push(i);
    }
    if (!done.length) break;
    for (const i of done) good[i] = 1;
    holes -= done.length;
  }
  say(R + ' probes ' + count.join('x') + ', ' + valid + ' in the open');

  // The table is nearly of low rank: a few dozen mixtures of patches are enough.
  const weight = Float64Array.from({length: columns}, (_, c) => c < P ? Math.max(...albedo[c]) * (.15 + Math.min(1.5, Math.max(...seen[c].beam))) : .4);
  const M = new Float64Array(columns * columns);
  for (let r = 0; r < R * 4; r++) { const o = r * columns; for (let i = 0; i < columns; i++) { const v = table[o + i] * weight[i]; if (!v) continue; for (let j = 0; j < columns; j++) M[i * columns + j] += v * table[o + j] * weight[j]; } }
  const Q = strongest(M, columns, RANK);
  const U = new Int8Array(R * 4 * RANK), V = new Float32Array(RANK * columns);
  let error = 0, power = 0;
  const mix = new Float32Array(R * 4 * RANK);
  for (let r = 0; r < R * 4; r++) for (let k = 0; k < RANK; k++) { let s = 0; for (let c = 0; c < columns; c++) s += table[r * columns + c] * weight[c] * Q[k][c]; mix[r * RANK + k] = s; }
  { let e = 0, p = 0; for (let r = 0; r < R * 4; r += 37) for (let c = 0; c < columns; c++) { let s = 0; for (let k = 0; k < RANK; k++) s += mix[r * RANK + k] * Q[k][c]; const t = table[r * columns + c] * weight[c]; e += (s - t) ** 2; p += t * t; } say('before rounding: error ' + (100 * Math.sqrt(e / p)).toFixed(1) + '%'); }
  for (let k = 0; k < RANK; k++) {
    let most = 0;
    for (let r = 0; r < R * 4; r++) most = Math.max(most, Math.abs(mix[r * RANK + k]));
    for (let r = 0; r < R * 4; r++) U[r * RANK + k] = Math.round(mix[r * RANK + k] / most * 127);
    for (let c = 0; c < columns; c++) V[k * columns + c] = Q[k][c] / weight[c] * most / 127;
  }
  for (let r = 0; r < R * 4; r += 37) for (let c = 0; c < columns; c++) { let s = 0; for (let k = 0; k < RANK; k++) s += U[r * RANK + k] * V[k * columns + c]; const t = table[r * columns + c]; error += ((s - t) * weight[c]) ** 2; power += (t * weight[c]) ** 2; }
  say('rank ' + RANK + ': error ' + (100 * Math.sqrt(error / power)).toFixed(1) + '%');

  const wide = (rows, columns_, get) => { const out = new Uint16Array(rows * columns_), scale = new Float32Array(rows); for (let r = 0; r < rows; r++) { let most = 1e-9; for (let c = 0; c < columns_; c++) most = Math.max(most, get(r, c)); scale[r] = most / 65535; for (let c = 0; c < columns_; c++) out[r * columns_ + c] = Math.round(get(r, c) / most * 65535); } return [scale, out]; };
  const blocks = {U, V, albedo: Float32Array.from(albedo.flat()), look: Float32Array.from(look), sky: Float32Array.from(seen, r => r.sky), mouth: Float32Array.from(seen, r => r.mouth)};
  [blocks.shareScale, blocks.share] = wide(P, P, (r, c) => seen[r].share[c]);
  [blocks.beamScale, blocks.beam] = wide(P, HOURS, (r, c) => seen[r].beam[c]);
  const head = {patches: P, rank: RANK, hours: HOURS, min, span, count, blocks: {}};
  let offset = 0; const data = [];
  for (const [name, array] of Object.entries(blocks)) { head.blocks[name] = [array.constructor.name, offset, array.length]; data.push(Buffer.from(array.buffer, array.byteOffset, array.byteLength)); offset += array.byteLength; const pad = -offset & 3; data.push(Buffer.alloc(pad)); offset += pad; }
  let text = JSON.stringify(head); while (Buffer.byteLength(text) % 4) text += ' ';
  const length = Buffer.alloc(4); length.writeUInt32LE(Buffer.byteLength(text));
  const out = a.out ? path.resolve(root, a.out) : path.join(root, 'src/assets/light/transfer.bin');
  fs.writeFileSync(out + '.new', Buffer.concat([length, Buffer.from(text), ...data]));
  fs.renameSync(out + '.new', out);
  say(out + ' ' + Math.round(fs.statSync(out).size / 1024) + ' KiB');
})().catch(e => { console.error(e); process.exit(1); });
