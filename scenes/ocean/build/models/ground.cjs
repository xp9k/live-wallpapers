'use strict';
// The bottom of the reef as a solid: an old bank of limestone with ledges, heads of dead coral, holes and cracks, and
// sand that fills the channel between. node build/models/ground.cjs [--threads=8] writes src/assets/models/ground.bin,
// read by src/modules/terrain.js.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {Worker, isMainThread, workerData, parentPort} = require('node:worker_threads');
const {noise, fbm, smooth, mix, random} = require('../../src/modules/noise.js');
const {net, way, wide, tall, place, weave} = require('../../src/modules/ground-net.js');

// 1. The plan: a sandy channel that winds away between two banks.
const middle = s => -.5 + .42 * Math.sin(s * .21 - .5) + .05 * Math.max(0, s - 9);
const half = s => mix(1.35, 2.3, smooth(3, 11, s)) + 3.4 * smooth(14, 30, s);
// Distance from the edge of the sand onto the bank, with coves, spurs and grooves. Negative on the sand.
function inland(x, s) {
  const wx = x + .45 * fbm(x * .55 + 3, s * .5, 3) + .14 * fbm(x * 2.1, s * 2.1 + 9, 2), ws = s + .5 * fbm(x * .5 + 31, s * .5 + 17, 3);
  return Math.abs(wx - middle(ws)) - half(ws);
}
const patches = (x, s) => smooth(11, 15, s) * smooth(1.6, 3.6, Math.abs(x - middle(s) - .4)) * Math.max(0, fbm(x * .23 + 5.5, s * .2 + 2.1, 3) * 2.3 - .18);
// A step of the bank: its edge wanders on its own, sometimes it is a wall and sometimes a ramp.
const step = (e, at, x, s, k) => {
  const edge = at + .42 * fbm(x * .9 + k * 7.7, s * .9 - k * 3.1, 3), run = .16 + .5 * smooth(-.1, .55, noise(x * .6 + k * 13.1, s * .6 + 5));
  return smooth(edge - run * .5, edge + run * .5, e);
};
const mounds = (() => {
  const rand = random(77), list = [];
  for (let i = 0; i < 26; i++) { const s = 3 + 11 * rand(), r = .07 + .1 * rand(); list.push([middle(s) + (rand() - .5) * 2 * half(s) * .8, s, r, r * (.22 + .18 * rand())]); }
  return list;
})();
// Heights of the sand and of the rock, which goes on below the sand.
function plan(x, s) {
  const e = inland(x, s), right = x > middle(s), far = patches(x, s);
  // Long low swells of the sand, heaped a little against the rock, small hills of digging shrimps.
  let sand = .05 * fbm(x * .35 + 9, s * .3, 3) + .014 * noise(x * 1.3, s * 1.7) + .06 * smooth(-.6, .1, e);
  if (s < 16 && e < 0) for (const [a, b, r, h] of mounds) {
    const d = Math.hypot(x - a, s - b) / r;
    if (d < 2.6) sand += h * (Math.exp(-d * d * 1.3) - .35 * Math.exp(-d * d * 14)) + .1 * h * noise(x * 40, s * 40) * smooth(2, .5, d);
  }
  let y = 0;
  if (e > -.3) {
    const n = fbm(x * .8 + 11, s * .8, 4), ridge = 1 - Math.abs(fbm(x * 1.5 + 40, s * 1.5 + 7, 3)) * 2.4;
    y = right ? .4 * step(e, .1, x, s, 1) + .3 * step(e, .55, x, s, 2) + .36 * step(e, 1.05, x, s, 3) + 1.15 * step(e, 1.85, x, s, 4) + 1.15 * step(e, 2.65, x, s, 5)
      : .34 * step(e, .1, x, s, 6) + .32 * step(e, .75, x, s, 7) + .3 * step(e, 1.45, x, s, 8) + .42 * step(e, 2.4, x, s, 9) + .35 * step(e, 3.4, x, s, 10);
    y *= 1 + .42 * n;
    y += smooth(0, .5, e) * .13 * (ridge - .4);
    y *= mix(.3, 1, smooth(1, 4.6, s)) * mix(1, .62, smooth(12, 24, s)) * smooth(-.3, .1, e);
  }
  // One lone spike of the noise would stand on the bank like a chessman.
  y -= Math.min(y * .5, 1.25 * Math.exp(-(((x - 3.88) / .5) ** 2) - ((s - 6.05) / .5) ** 2));
  if (far > 0) y = Math.max(y, 1.5 * smooth(0, .9, far) * (1 + .6 * fbm(x * 1.2, s * 1.2, 3)));
  return [sand, sand - .16 * smooth(.25, -.1, e) * smooth(.12, 0, far) - .06 + y, e];
}

// 2. Noise in space from tables.
const table = (() => {
  const rand = random(99), order = Uint8Array.from({length: 256}, (_, i) => i), at = new Float32Array(768), way = new Float32Array(768);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (let i = 0; i < 256; i++) {
    const a = rand() * Math.PI * 2, t = rand() * 2 - 1, l = Math.sqrt(1 - t * t);
    way.set([l * Math.cos(a), l * Math.sin(a), t], i * 3); at.set([rand(), rand(), rand()], i * 3);
  }
  return {order: Uint8Array.from({length: 768}, (_, i) => order[i & 255]), at, way};
})();
const {order, at: spot, way: lean} = table, which = (x, y, z) => order[order[order[x & 255] + (y & 255)] + (z & 255)];
function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = x - i, b = y - j, c = z - k;
  const u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10), w = c * c * c * (c * (c * 6 - 15) + 10);
  const g = (p, q, r) => { const h = which(i + p, j + q, k + r) * 3; return lean[h] * (a - p) + lean[h + 1] * (b - q) + lean[h + 2] * (c - r); };
  const l = (p, q, t) => p + (q - p) * t;
  return 1.6 * l(l(l(g(0, 0, 0), g(1, 0, 0), u), l(g(0, 1, 0), g(1, 1, 0), u), v), l(l(g(0, 0, 1), g(1, 0, 1), u), l(g(0, 1, 1), g(1, 1, 1), u), v), w);
}
const fbm3 = (x, y, z, n) => { let sum = 0, a = .5; for (let k = 0; k < n; k++) { sum += a * noise3(x, y, z); [x, y, z] = [x * 1.62 + z * 1.18 + 3.1, y * 2.03 + 7.7, z * 1.62 - x * 1.18 + 1.3]; a *= .5; } return sum; };
// Distances to the two nearest of scattered points, and a number of the nearest.
const c = [0, 0, 0];
function cells(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let a = 9, b = 9, id = 0;
  for (let r = -1; r <= 1; r++) for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
    const h = which(i + p, j + q, k + r), dx = i + p + spot[h * 3] - x, dy = j + q + spot[h * 3 + 1] - y, dz = k + r + spot[h * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz;
    if (d < a) { b = a; a = d; id = h; } else if (d < b) b = d;
  }
  c[0] = Math.sqrt(a); c[1] = Math.sqrt(b); c[2] = id / 255;
}

// 3. The plan as an even map.
const cell = .025, map = {left: -16, near: .5, w: 1280, h: 1360};
const sample = (m, x, s) => {
  const a = Math.max(0, Math.min(map.w - 1.001, (x - map.left) / cell - .5)), b = Math.max(0, Math.min(map.h - 1.001, (s - map.near) / cell - .5));
  const i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * map.w + i;
  return (m[k] * (1 - u) + m[k + 1] * u) * (1 - v) + (m[k + map.w] * (1 - u) + m[k + map.w + 1] * u) * v;
};
const inside = (x, s) => Math.abs(x) < 15.6 && s < 34;
function blur(from, radius) {
  let a = from;
  const n = Math.max(1, Math.round(radius / cell / 1.7)), {w, h} = map;
  for (let turn = 0; turn < 3; turn++) for (const [len, lines, skip, stride] of [[w, h, w, 1], [h, w, 1, w]]) {
    const b = new Float32Array(a.length);
    for (let l = 0; l < lines; l++) {
      const at = k => a[l * skip + Math.max(0, Math.min(len - 1, k)) * stride];
      let sum = 0;
      for (let k = -n; k <= n; k++) sum += at(k);
      for (let k = 0; k < len; k++) { b[l * skip + k * stride] = sum / (2 * n + 1); sum += at(k + n + 1) - at(k - n); }
    }
    a = b;
  }
  return a;
}

// 4. The solid. Below 0 inside of it. high: map of the rock, soft: the same without steps.
const both = [0, 0], put = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * .25; };
function solid(x, y, s, sand, {high, soft, heads, holes, near}) {
  both[1] = y - sand;
  const h = .08, gx = (sample(soft, x + h, s) - sample(soft, x - h, s)) / (2 * h), gs = (sample(soft, x, s + h) - sample(soft, x, s - h)) / (2 * h), g = Math.hypot(gx, gs);
  // Ledges: layers of the rock stand out by turns, the soft ones between are washed out.
  const layer = Math.sin(y * 9 + 6 * noise3(x * .55, y * .6, s * .55) + 3) * .4 + .9 * noise3(x * .9, y * 4.2, s * .9), out = .2 * layer * smooth(.35, 1.4, g) / (g + 1e-6);
  const wx = x + .13 * noise3(x * 1.9, y * 1.9, s * 1.9) + .05 * noise3(x * 4.7, y * 4.7, s * 4.7) + gx * out;
  const ws = s + .13 * noise3(x * 1.9 + 50, y * 1.9, s * 1.9) + .05 * noise3(x * 4.7 + 50, y * 4.7, s * 4.7) + gs * out;
  let d = (y - (inside(x, s) ? sample(high, wx, ws) : plan(x, s)[1])) / Math.sqrt(1 + Math.min(6, g * g * 1.6));
  // Heads of dead corals: rounded, often wider at the top than at the foot.
  const at = near(x, s);
  for (const i of at.heads) {
    const [a, b, e, r, flat, foot] = heads[i], v = (y - b) / (r * flat), k = 1 - foot * smooth(.2, -1, v), u = Math.hypot(x - a, s - e) / (r * k);
    if (u < 1.8 && v < 1.8) d = put(d, (Math.hypot(u, v) - 1) * r * Math.min(1, flat) * .9 + .06 * r * noise3(x * 3.2 / r * .4, y * 3.2 / r * .4, s * 3.2 / r * .4), .07);
  }
  if (Math.abs(d) < .3) {
    // The space is bent first: cells of a noise must not show.
    const bx = x + .1 * noise3(x * 2.3, y * 2.3, s * 2.3 + 20), by = y + .1 * noise3(x * 2.3 + 9, y * 2.3, s * 2.3), bz = s + .1 * noise3(x * 2.3, y * 2.3 + 9, s * 2.3);
    cells(bx * 2.5, by * 2.9, bz * 2.5);
    let up = (.04 + .1 * c[2]) * (1 - Math.min(1, c[0] * c[0] * 1.9)) - .04 - .075 * smooth(Math.max(.1, 5 * tall(s)), 0, c[1] - c[0]) * smooth(-.15, .3, noise3(x * .9, y * .9 + 4, s * .9));
    if (s < 22) {
      cells(bx * 6.5 + 3, by * 6.5, bz * 6.5);
      up += (.012 + .034 * c[2]) * (1 - Math.min(1, c[0] * c[0] * 1.8)) * smooth(-.35, .25, noise3(x * 1.4 + 8, y * 1.4, s * 1.4)) - .016 * smooth(.13, 0, c[1] - c[0]);
    }
    up += .075 * fbm3(x * 3.1, y * 4.4, s * 3.1, 4);
    if (s < 9) {
      const f = fbm3(x * 12, y * 12, s * 12, 2);
      up += .042 * (.3 - Math.abs(f) * 1.7) * smooth(9, 5, s);
      if (s < 5) { cells(x * 17, y * 17, s * 17); up += .018 * (.5 - c[0]) * smooth(-.1, .4, noise3(x * 2 + 30, y * 2, s * 2)) * smooth(5, 3.4, s); }
    }
    d -= up * (1 + .7 * smooth(.6, 2, g));
    for (const i of at.holes) {
      const [a, b, e, r, flat] = holes[i], l = Math.hypot(x - a, (y - b) * flat, s - e) * (1 + .35 * noise3(x * 8, y * 8, s * 8));
      d = -put(-d, l - r, .04);
    }
  }
  both[0] = d;
  return put(d, both[1], .05);
}
// Short lists of what can reach a place.
function finder(heads, holes) {
  const size = .5, table = new Map(), none = {heads: [], holes: []}, key = (i, j) => i * 1000 + j;
  for (const [name, list, reach] of [['heads', heads, 1.8], ['holes', holes, 1.6]]) list.forEach((one, n) => {
    const r = one[3] * reach;
    for (let i = Math.floor((one[0] - r) / size); i <= Math.floor((one[0] + r) / size); i++) for (let j = Math.floor((one[2] - r) / size); j <= Math.floor((one[2] + r) / size); j++) {
      if (!table.has(key(i, j))) table.set(key(i, j), {heads: [], holes: []});
      table.get(key(i, j))[name].push(n);
    }
  });
  return (x, s) => table.get(key(Math.floor(x / size), Math.floor(s / size))) || none;
}

const {columns, rows, levels} = net, C = columns + 1, R = rows + 1, H = levels + 1;
if (!isMainThread) {
  const {shared, heads, holes, number, threads} = workerData, high = new Float32Array(shared.high), soft = new Float32Array(shared.soft), field = new Float32Array(shared.field), done = new Int32Array(shared.done);
  const help = {high, soft, heads, holes, near: finder(heads, holes)};
  parentPort.on('message', job => {
    if (job === 'field') for (let j; (j = Atomics.add(done, 0, 1)) < R;) {
      const s = way(j / rows), t = tall(s);
      for (let i = 0; i < C; i++) {
        const x = (i / columns * 2 - 1) * wide(s), [sand, rock] = plan(x, s), o = (j * C + i) * H, at = help.near(x, s);
        let top = Math.max(sand, rock), low = Math.min(sand, rock);
        // The highest and lowest ground close by.
        if (inside(x, s)) for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { const h = sample(high, x + u * .11, s + v * .11); if (h > top) top = h; if (h < low) low = h; }
        for (const k of at.heads) top = Math.max(top, heads[k][1] + heads[k][3] * heads[k][4]);
        for (const k of at.holes) low = Math.min(low, holes[k][1] - holes[k][3] * 1.5);
        for (let w = 0; w < H; w++) {
          const y = w * t + net.low;
          field[o + w] = w === 0 ? -1 : w === levels || y > top + .3 ? 1 : y < Math.max(sand - .03, low - .3) ? -1 : solid(x, y, s, sand, help);
        }
      }
    }
    if (job.points) {
      // Light in the crevices: rays through the grid of the solid. And the height above the sand on the rock.
      const position = new Float32Array(job.points), normal = new Float32Array(job.normals), look = new Uint8Array(job.look), seen = new Uint8Array(job.seen), rays = [], count = look.length;
      const lost = Math.PI * (3 - Math.sqrt(5)), n = 48;
      for (let k = 0; k < n; k++) { const h = Math.sqrt((k + .5) / n), l = Math.sqrt(1 - h * h); rays.push([l * Math.cos(k * lost), h, l * Math.sin(k * lost)]); }
      const span = net.near + net.far, row = s => { const l = Math.log(s / net.first); let t = l / span; for (let k = 0; k < 5; k++) t -= (net.near * t + net.far * t ** 5 - l) / (net.near + 5 * net.far * t ** 4); return t * rows; };
      const filled = (x, y, s) => {
        if (s <= net.first) return 0;
        const i = Math.round((x / wide(s) + 1) * columns / 2), j = Math.round(row(s)), w = Math.round((y - net.low) / tall(s));
        return i < 0 || i > columns || j >= R || w > levels ? 0 : w < 0 ? 1 : field[(j * C + i) * H + w] < 0 ? 1 : 0;
      };
      for (let k; (k = Atomics.add(done, 0, 64)) < count;) for (let v = k; v < Math.min(count, k + 64); v++) {
        const [x, y, z] = position.subarray(v * 3), s = -z, nx = normal[v * 3], ny = normal[v * 3 + 1], nz = normal[v * 3 + 2];
        // Any two directions across the normal.
        const l = Math.hypot(ny, nx) || 1, ax = l > .01 ? -ny / l : 1, ay = l > .01 ? nx / l : 0, bx = -nz * ay, by = nz * ax, bz = nx * ay - ny * ax, size = tall(s);
        let light = 0, all = 0;
        if (s < 30) for (const [p, h, q] of rays) {
          const dx = ax * p + nx * h + bx * q, dy = ay * p + ny * h + by * q, dz = nz * h + bz * q;
          let free = 1;
          for (let t = size * 1.6; t < .7; t = t * 1.3 + size * .5) if (filled(x + dx * t, y + dy * t, s - dz * t)) { free = smooth(.02, .7, t); break; }
          light += free; all++;
        }
        const shade = all ? light / all : .8;
        solid(x, y, s, plan(x, s)[0], help);
        look[v] = Math.round(shade * 31) << 3 | Math.round(7 * (both[0] < both[1] ? smooth(-.012, .05, both[1]) : 0));
        // Can the camera see it? From where it hovers and where the cursor moves it, with a margin.
        for (const [ex, ey] of [[0, 1.25], [-.09, 1.25], [.09, 1.25], [0, 1.31], [0, 1.19]]) {
          const dx = ex - x, dy = ey - y, l = Math.hypot(dx, dy, s);
          if (Math.abs(dx) > (.93 + .035) * s + .02 || -dy > (.643 + .035) * s + .02) continue;
          let open = 1;
          for (let t = size * 2.4; t < l && s * (1 - t / l) > net.first; t += tall(s * (1 - t / l)) * .8) if (filled(x + dx * t / l, y + dy * t / l, s * (1 - t / l))) { open = 0; break; }
          if (open) { seen[v] = 1; break; }
        }
      }
    }
    parentPort.postMessage(number);
  });
} else (async () => {
  console.time('all');
  const threads = Number(process.argv.find(a => a.startsWith('--threads='))?.slice(10)) || Math.max(1, Math.min(10, os.cpus().length - 4)), bytes = n => new SharedArrayBuffer(n * 4);
  const shared = {high: bytes(map.w * map.h), soft: bytes(map.w * map.h), field: bytes(C * R * H), done: bytes(1)};
  const high = new Float32Array(shared.high), edge = new Float32Array(map.w * map.h);
  for (let j = 0; j < map.h; j++) for (let i = 0; i < map.w; i++) { const p = plan(map.left + (i + .5) * cell, map.near + (j + .5) * cell); high[j * map.w + i] = p[1]; edge[j * map.w + i] = p[2]; }
  const soft = new Float32Array(shared.soft);
  soft.set(blur(high, .2));
  const broad = blur(high, .5);
  // Heads of dead coral on the banks, a few smaller ones on the sand along the edge; holes in the steep places.
  const rand = random(4711), heads = [], holes = [];
  for (let n = 0; n < 60000 && heads.length < 330; n++) {
    const s = 1.7 + 22 * rand() ** 1.3, x = (rand() * 2 - 1) * wide(s), e = sample(edge, x, s), rock = e > .1;
    if (e < -.45 || !rock && rand() > .16 || sample(high, x, s) - sample(broad, x, s) > .14) continue; // no ball on top of a tower
    const r = (rock ? .13 + .33 * rand() ** 1.8 : .05 + .13 * rand() ** 2) * (.55 + .45 * smooth(1.5, 5, s)) * (1 + .5 * smooth(8, 18, s));
    if (heads.some(o => Math.hypot(o[0] - x, o[2] - s) < (o[3] + r) * .72)) continue;
    const flat = .6 + .65 * rand();
    heads.push([x, sample(high, x, s) + (rock ? r * flat * (.1 + .5 * rand()) : .16 + r * flat * .2), s, r, flat, rand() < .45 ? .3 + .35 * rand() : .1]);
  }
  for (let n = 0; n < 60000 && holes.length < 130; n++) {
    const s = 1.8 + 13 * rand(), x = (rand() * 2 - 1) * wide(s), h = .08, g = Math.hypot(sample(soft, x + h, s) - sample(soft, x - h, s), sample(soft, x, s + h) - sample(soft, x, s - h)) / (2 * h);
    if (sample(edge, x, s) < .1 || rand() > .06 + .7 * smooth(.2, 1.3, g)) continue;
    const r = (.045 + .17 * rand() ** 2) * (.6 + .5 * smooth(2, 6, s));
    if (!holes.some(o => Math.hypot(o[0] - x, o[2] - s) < (o[3] + r) * 1.2)) holes.push([x, sample(high, x, s) - .03 + .06 * rand(), s, r, 1 + .8 * rand()]);
  }
  if (process.env.HEADS) { console.log(heads.map((o, i) => [i, ...o.map(v => +v.toFixed(2))]).filter(o => Math.abs(o[1] / o[3] - .65) < .05 && (o[2] - 1.25) / o[3] > .25)); process.exit(); }
  const crew = Array.from({length: threads}, (_, number) => new Worker(__filename, {workerData: {shared, heads, holes, number, threads}}));
  const run = job => { new Int32Array(shared.done)[0] = 0; return Promise.all(crew.map(w => new Promise((yes, no) => { w.once('message', yes); w.once('error', no); w.postMessage(job); }))); };
  await run('field');
  console.timeLog('all', 'solid');
  const field = new Float32Array(shared.field), size = field.length;
  // Nothing thinner than a cell: it would become a row of teeth.
  const size1 = Array.from({length: R}, (_, j) => tall(way(j / rows)));
  for (const [stride, last] of [[1, levels], [H, columns], [C * H, rows]]) {
    const from = field.slice(), at = stride === 1 ? k => k % H : stride === H ? k => Math.floor(k / H) % C : k => Math.floor(k / H / C);
    for (let k = 0; k < size; k++) { if (Math.abs(from[k]) === 1) continue; const p = at(k); if (p <= 0 || p >= last) continue; const bent = .5 * (from[k - stride] + from[k + stride]) - from[k]; field[k] += bent * mix(.12, .5, smooth(.25, .9, Math.abs(bent) / size1[Math.floor(k / H / C)])); }
  }
  const seen = new Uint8Array(size), stack = new Int32Array(size);
  // Nothing floats, no hollow is closed: only rock that hangs together with the ground and water that is open to the sea.
  for (const [start, sign] of [[k => k * H, -1], [k => k * H + levels, 1]]) {
    let n = 0;
    for (let k = 0; k < C * R; k++) { stack[n++] = start(k); seen[start(k)] = 1; }
    while (n) {
      const k = stack[--n], w = k % H, col = (k - w) / H, i = col % C;
      const go = m => { if (!seen[m] && field[m] * sign > 0) { seen[m] = 1; stack[n++] = m; } };
      if (w) go(k - 1); if (w < levels) go(k + 1); if (i) go(k - H); if (i < columns) go(k + H); if (col >= C) go(k - C * H); if (col < C * rows) go(k + C * H);
    }
  }
  let lost = 0;
  for (let k = 0; k < size; k++) if (!seen[k]) { field[k] *= -1; lost++; }
  // Levels at which every upright line changes, as the difference from its neighbour.
  const starts = new Uint32Array(C * R + 1), runs = [], stream = [];
  let old = [];
  for (let k = 0; k < C * R; k++) {
    const list = [];
    for (let w = 1; w < H; w++) if (field[k * H + w] < 0 !== field[k * H + w - 1] < 0) list.push(w);
    if (k % C === 0) old = k ? runs.slice(starts[k - C], starts[k - C + 1]) : [0];
    const near = list.length === 1 && old.length && Math.abs(list[0] - old[0]) < 120;
    if (near) stream.push(list[0] - old[0] + 120); else stream.push(255, list.length, ...list);
    runs.push(...list); starts[k + 1] = runs.length; old = list;
  }
  const {cells: list, quads} = weave(starts, runs), count = list.length, planes = [0, 1, 2].map(() => new Uint8Array(count));
  const position = new Float32Array(new SharedArrayBuffer(count * 12)), normal = new Float32Array(new SharedArrayBuffer(count * 12)), look = new Uint8Array(new SharedArrayBuffer(count)), kept = new Uint8Array(new SharedArrayBuffer(count));
  for (let v = 0; v < count; v++) {
    const w = list[v] % levels, k = (list[v] - w) / levels, i = k % columns, j = (k - i) / columns, o = (j * C + i) * H + w, sum = [0, 0, 0];
    let n = 0;
    // The middle of all places where the edges of the cell cut the surface.
    for (let a = 0; a < 3; a++) for (let m = 0; m < 4; m++) {
      const at = [0, 0, 0], b = (a + 1) % 3, e = (a + 2) % 3;
      at[b] = m & 1; at[e] = m >> 1;
      const p = o + at[0] * H + at[1] * C * H + at[2], f = field[p], g = field[p + [H, C * H, 1][a]];
      if (f < 0 === g < 0) continue;
      at[a] = f / (f - g); n++;
      for (let q = 0; q < 3; q++) sum[q] += at[q];
    }
    const at = sum.map((t, q) => planes[q][v] = Math.max(0, Math.min(255, Math.floor(t / n * 256))));
    place(i + (at[0] + .5) / 256, j + (at[1] + .5) / 256, w + (at[2] + .5) / 256, position, v * 3);
  }
  for (let q = 0; q < quads.length; q += 4) {
    const [a, b, d, e] = [0, 1, 2, 3].map(k => quads[q + k] * 3), u = [0, 1, 2].map(k => position[d + k] - position[a + k]), v = [0, 1, 2].map(k => position[e + k] - position[b + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const p of [a, b, d, e]) for (let k = 0; k < 3; k++) normal[p + k] += n[k];
  }
  for (let v = 0; v < count; v++) { const l = Math.hypot(normal[v * 3], normal[v * 3 + 1], normal[v * 3 + 2]) || 1; for (let k = 0; k < 3; k++) normal[v * 3 + k] /= l; }
  console.timeLog('all', 'surface', count, 'points', quads.length / 2, 'triangles', lost, 'cells filled or freed', heads.length, 'heads', holes.length, 'holes');
  await run({points: position.buffer, normals: normal.buffer, look: look.buffer, seen: kept.buffer});
  // Two more rows of points around everything visible, for the normals. The rest needs no exact places.
  for (let turn = 0; turn < 2; turn++) {
    const now = kept.slice();
    for (let q = 0; q < quads.length; q += 4) if (now[quads[q]] || now[quads[q + 1]] || now[quads[q + 2]] || now[quads[q + 3]]) for (let k = 0; k < 4; k++) kept[quads[q + k]] = 1;
  }
  const lengths = [];
  let state = 1, length = 0;
  for (let v = 0; v <= count; v++) {
    if (v < count && kept[v] === state) { length++; continue; }
    for (; length >= 255; length -= 255) lengths.push(255);
    lengths.push(length); length = 1; state ^= 1;
  }
  const only = plane => Buffer.from(Uint8Array.from(plane).filter((_, v) => kept[v]));
  for (const w of crew) w.terminate();
  const out = path.join(__dirname, '../../src/assets/models/ground.bin'), file = Buffer.concat([Buffer.from(stream), Buffer.from(lengths), ...[...planes, look].map(only)]);
  fs.mkdirSync(path.dirname(out), {recursive: true});
  fs.writeFileSync(out, file);
  console.timeLog('all', 'ground.bin', Math.round(file.length / 1024), 'KiB, lines', Math.round(stream.length / 1024), 'KiB, kept', kept.reduce((a, b) => a + b), 'in', lengths.length);
})();
