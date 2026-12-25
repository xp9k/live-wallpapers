'use strict';
// Grows the soft corals, anemones, sponges and feather stars: src/assets/models/soft.bin.
// node build/models/soft.cjs
// Branching kinds are skeletons: a point for every node, the index holds its parent. Polyps are single points with
// a direction. src/modules/soft-shape.js makes bodies of them when the reef is built. Compact kinds are meshes.
// One unit is the radius of the colony, y is up, the root is at the origin.
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '../..');
const {buildSync} = require('esbuild');
const {crevices, normals, pack} = require('./pack.cjs');
const out = path.join(root, '.cache/softs/shape.cjs');
buildSync({entryPoints: [path.join(root, 'src/modules/soft-shape.js')], bundle: true, format: 'cjs', outfile: out});
const {tubes, stamps, polyp, sink, thickest} = require(out);

function random(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6d2b79f5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 2147483648 - 1; };
function noise(x, y, z = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = v => v * v * (3 - 2 * v), u = f(x - i), v = f(y - j), w = f(z - k), m = (a, b, t) => a + (b - a) * t;
  const plane = q => m(m(hash(i, j, q), hash(i + 1, j, q), u), m(hash(i, j + 1, q), hash(i + 1, j + 1, q), u), v);
  return m(plane(k), plane(k + 1), w);
}
const fbm = (x, y, z = 0, n = 4) => { let s = 0, a = .5; for (let k = 0; k < n; k++) { s += a * noise(x, y, z); x = x * 2.03 + 11.3; y = y * 2.03 - 7.1; z = z * 2.03 + 3.7; a *= .5; } return s; };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const store = r => Math.sqrt(Math.min(1, r / thickest));

// Space colonization: food lies where the coral wants to be, every tip grows towards the food nearest to it.
function grow(start, food, {step, near, eat, pull = [0, 0, 0], inertia = .35, limit = 4000}) {
  const nodes = start.map(([x, y, z, parent]) => ({p: [x, y, z], parent, children: 0}));
  nodes.forEach((n, i) => { if (n.parent !== i) nodes[n.parent].children++; });
  const rest = food.map(p => ({p, best: 1e9, node: -1}));
  let fresh = nodes.map((_, i) => i);
  for (let turn = 0; turn < limit && rest.length; turn++) {
    for (const f of rest) for (const i of fresh) {
      const q = nodes[i].p, d = Math.hypot(f.p[0] - q[0], f.p[1] - q[1], f.p[2] - q[2]);
      if (d < f.best) { f.best = d; f.node = i; }
    }
    for (let k = rest.length - 1; k >= 0; k--) if (rest[k].best < eat) { rest[k] = rest[rest.length - 1]; rest.pop(); }
    const want = new Map();
    for (const f of rest) if (f.best < near) {
      const w = want.get(f.node) ?? [0, 0, 0], q = nodes[f.node].p;
      for (let a = 0; a < 3; a++) w[a] += (f.p[a] - q[a]) / f.best;
      want.set(f.node, w);
    }
    fresh = [];
    for (const [i, w] of want) {
      const n = nodes[i];
      if (n.children > 2) continue;
      let l = Math.hypot(...w) || 1, d = w.map((v, a) => v / l + pull[a]);
      if (n.parent !== i && !n.children) { const q = nodes[n.parent].p, g = Math.hypot(n.p[0] - q[0], n.p[1] - q[1], n.p[2] - q[2]) || 1; d = d.map((v, a) => v + inertia * (n.p[a] - q[a]) / g); }
      l = Math.hypot(...d) || 1;
      const p = d.map((v, a) => n.p[a] + v / l * step);
      if (n.kids?.some(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < step * .55)) { n.children = 3; continue; }
      (n.kids ??= []).push(p);
      n.children++;
      fresh.push(nodes.push({p, parent: i, children: 0}) - 1);
    }
    if (!fresh.length) break;
  }
  return nodes;
}
// Radii by the cross-sections of what a branch carries, smooth lines, distance from the root.
function finish(nodes, {tip, power, steady = 3, rand, widest = 1e9, short = 0}) {
  if (short) {
    // Stubs of a few nodes look like thorns.
    const long = new Uint16Array(nodes.length), main = new Int32Array(nodes.length).fill(-1), keep = new Uint8Array(nodes.length), at = new Int32Array(nodes.length);
    for (let i = nodes.length - 1; i > 0; i--) { const q = nodes[i].parent; if (q !== i && long[i] + 1 > long[q]) { long[q] = long[i] + 1; main[q] = i; } }
    let count = 0;
    nodes.forEach((n, i) => { keep[i] = n.parent === i || keep[n.parent] && (main[n.parent] === i || long[i] >= short) ? 1 : 0; if (keep[i]) at[i] = count++; });
    nodes = nodes.filter((_, i) => keep[i]).map(n => ({...n, parent: at[n.parent]}));
  }
  const carried = new Float64Array(nodes.length), kids = nodes.map(() => []);
  nodes.forEach((n, i) => { if (n.parent !== i) kids[n.parent].push(i); });
  for (let i = nodes.length - 1; i >= 0; i--) {
    if (!kids[i].length) carried[i] = tip ** power;
    if (nodes[i].parent !== i) carried[nodes[i].parent] += carried[i];
  }
  nodes.forEach((n, i) => { n.r = Math.min(widest, carried[i] ** (1 / power)); n.kids = kids[i]; });
  for (let turn = 0; turn < steady; turn++) {
    const old = nodes.map(n => n.p.slice());
    nodes.forEach((n, i) => {
      if (n.parent === i || !n.kids.length) return;
      const main = n.kids.reduce((a, b) => nodes[a].r > nodes[b].r ? a : b);
      n.p = n.p.map((v, a) => .5 * old[i][a] + .25 * (old[n.parent][a] + old[main][a]));
    });
  }
  let far = 0;
  nodes.forEach((n, i) => {
    const q = nodes[n.parent];
    n.way = n.parent === i ? 0 : q.way + Math.hypot(n.p[0] - q.p[0], n.p[1] - q.p[1], n.p[2] - q.p[2]);
    // Chance belongs to a whole branch.
    n.chance = n.parent === i ? rand() : q.kids.length > 1 && i !== q.kids.reduce((a, b) => nodes[a].r > nodes[b].r ? a : b) ? rand() : q.chance;
    far = Math.max(far, n.way);
  });
  nodes.far = far;
  return nodes;
}
// shade by node, reach: how far out, tip: paleness.
function skeleton(nodes, {reach = n => n.way / nodes.far, tip = () => 0} = {}) {
  return {position: nodes.flatMap(n => n.p), normal: new Float32Array(nodes.length * 3), index: nodes.map(n => n.parent),
    girth: nodes.map(n => store(n.r)), shade: nodes.map(n => n.shade ?? 1), reach: nodes.map(reach), tip: nodes.map(tip), chance: nodes.map(n => n.chance)};
}
const bones = s => ({...s, parent: s.index});
// Light in the crevices for nodes and points: rays against the finished body.
function darken(body, list, options) {
  const at = {position: list.flatMap(n => n.p.map((v, a) => v + (n.d ? n.d[a] : 0) * (n.lift ?? 0))), normal: list.flatMap(n => n.d ?? [0, 1, 0]), index: []};
  // Nodes lie inside their branch: look to all sides from its skin.
  if (list[0].d) { crevices(at, {...options, by: body}).forEach((v, i) => { list[i].shade = v; }); return; }
  const sides = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]], sums = new Float32Array(list.length);
  for (const d of sides) crevices({position: list.flatMap(n => n.p.map((v, a) => v + d[a] * (n.r * 1.25 + .004))), normal: list.flatMap(() => d), index: []}, {...options, by: body}).forEach((v, i) => { sums[i] += v / sides.length; });
  list.forEach((n, i) => { n.shade = sums[i]; });
}

// The net of a sea fan: ends grow outwards, keep their distance to every other branch, fork where there is room
// and stop where there is none. Later, twigs bud from the sides into the gaps that are left.
function net(rand, start, {gap, step, inside, tries = 4, twigs = 0}) {
  const nodes = start.map(([x, y, parent]) => ({p: [x, y, 0], parent})), cells = new Map(), key = (x, y) => Math.floor(x / gap) + ',' + Math.floor(y / gap), back = Math.ceil(2.6 * gap / step);
  const put = id => { const k = key(nodes[id].p[0], nodes[id].p[1]); cells.has(k) ? cells.get(k).push(id) : cells.set(k, [id]); };
  nodes.forEach((_, i) => put(i));
  // Way to the nearest strange branch, at most reach.
  const room = (x, y, own, reach) => {
    let best = reach;
    const i = Math.floor(x / gap), j = Math.floor(y / gap), n = Math.ceil(reach / gap);
    for (let b = j - n; b <= j + n; b++) for (let a = i - n; a <= i + n; a++) for (const id of cells.get(a + ',' + b) ?? []) {
      const q = nodes[id].p, d = Math.hypot(q[0] - x, q[1] - y);
      if (d >= best) continue;
      let up = id, kin = false;
      for (let k = 0; k < back && !kin; k++) { kin = own.has(up); up = nodes[up].parent; }
      if (!kin) best = d;
    }
    return best;
  };
  const family = id => { const own = new Set(); for (let k = 0; k < back; k++) { own.add(id); id = nodes[id].parent; } return own; };
  let ends = [{id: nodes.length - 1, w: Math.PI / 2, age: 9, wait: 1}];
  function run() {
    while (ends.length) {
      const next = [];
      for (const end of ends) {
        const [x, y] = nodes[end.id].p, own = family(end.id), away = Math.atan2(y + .12, x);
        let best = -9, turn = 0, free = 0;
        for (const t of [0, .14, -.14, .3, -.3, .5, -.5, .75, -.75]) {
          const w = end.w + t, a = x + Math.cos(w) * gap, b = y + Math.sin(w) * gap, r = inside(a, b) ? room(a, b, own, gap * 1.5) / gap : 0, score = r + .55 * Math.cos(t) + .2 * Math.cos(w - away) + .2 * rand();
          if (score > best) { best = score; turn = t; free = r; }
        }
        const w = end.w + turn * .55 + (rand() - .5) * .3;
        // An end that has to go round the others or back down gives up.
        if (free < .72 || Math.abs(Math.atan2(Math.sin(w - away), Math.cos(w - away))) > 1.05 || Math.sin(w) < -.3) continue;
        const id = nodes.push({p: [x + Math.cos(w) * step, y + Math.sin(w) * step, 0], parent: end.id}) - 1;
        put(id);
        const side = [-1, 1].map(s => { const v = w + s * .62, a = x + Math.cos(v) * gap * 1.5, b = y + Math.sin(v) * gap * 1.5; return inside(a, b) ? room(a, b, own, gap * 1.2) / gap : 0; });
        if (end.age > end.wait && side[0] > .8 && side[1] > .8) {
          const lean = .38 + .3 * rand();
          for (const s of [-1, 1]) next.push({id, w: w + s * lean * (.7 + .6 * rand()), age: 0, wait: 2 + rand() * 4.5 * gap / .034});
        } else next.push({id, w, age: end.age + 1, wait: end.wait});
      }
      ends = next;
    }
  }
  run();
  for (let turn = 0; turn < tries; turn++) {
    const count = nodes.length;
    for (let k = 0; k < count; k++) {
      const id = Math.floor(rand() * count), n = nodes[id], q = nodes[n.parent].p, w = Math.atan2(n.p[1] - q[1], n.p[0] - q[0]) + (rand() < .5 ? -1 : 1) * (.7 + .4 * rand()), a = n.p[0] + Math.cos(w) * gap, b = n.p[1] + Math.sin(w) * gap;
      if (n.parent === id || n.budded || n.p[1] < .1 || !inside(a, b)) continue;
      // Kin counts here too, a little nearer.
      if (room(a, b, new Set(), gap) < gap * .7) continue;
      n.budded = true;
      ends = [{id, w, age: 0, wait: 3 + 4 * rand()}];
      run();
    }
  }
  // Last the fine twigs: they leave a branch at a wide angle and close the plane to a net.
  const near = gap * .27, small = step * .62, clear = (x, y) => {
    const i = Math.floor(x / gap), j = Math.floor(y / gap);
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) for (const id of cells.get(a + ',' + b) ?? []) if (Math.hypot(nodes[id].p[0] - x, nodes[id].p[1] - y) < near) return false;
    return true;
  };
  const count = nodes.length;
  for (let k = 0; k < count * twigs; k++) {
    const id = Math.floor(rand() * count), n = nodes[id], q = nodes[n.parent].p;
    if (n.parent === id || n.p[1] < .16) continue;
    const ahead = Math.atan2(n.p[1] - q[1], n.p[0] - q[0]), side = rand() < .5 ? -1 : 1, long = 4 + Math.floor(rand() * 7), way = [];
    let [x, y] = n.p, w = ahead + side * (.95 + .35 * rand());
    for (let i = 0; i < long; i++) {
      x += Math.cos(w) * small; y += Math.sin(w) * small;
      // It bends back into the direction of the branch.
      w -= side * (.05 + .13 * rand());
      if (i > 0 && !clear(x, y) || !inside(x, y)) break;
      way.push([x, y, 0]);
    }
    if (way.length < 4) continue;
    let last = id;
    for (const p of way) { last = nodes.push({p, parent: last}) - 1; put(last); }
  }
  return nodes;
}
// A sea fan: nets in slightly bent planes, small ones before and behind the large one.
function fan(seed, {gap, step, tip, layers, twigs, tall = 1.8, power = 3}) {
  const rand = random(seed), nodes = [], turn = rand() * 9;
  // The outline: a broad fan with lobes and bays.
  const edge = a => 1 + .1 * Math.sin(2.1 * a + turn) + .24 * noise(a * 1.9 + turn, 3) + .14 * noise(a * 5.3, turn);
  for (let layer = 0; layer < layers; layer++) {
    const small = layer ? .6 : 1, side = layer % 2 ? 1 : -1, cx = layer ? side * .3 : 0;
    const inside = (px, py) => {
      const x = (px - cx) / small, y = layer ? .12 + (py - .12) / .72 : py, a = Math.atan2(x, y - tall * .12), d = Math.hypot(x, (y - tall * .5) / (tall * .5));
      if (py < .16 && Math.abs(px) < .1 + py) return true;
      if (d > edge(a) * .96 || Math.abs(x) > 1.04 || y < .06 + .42 * Math.abs(x) * (.6 + .5 * noise(x * 3, 8))) return false;
      // Small gaps, as storms and fish leave them.
      return fbm(px * 2.6 + turn, py * 2.6, layer * 7) < .36;
    };
    const base = [], foot = Math.ceil(.1 / step);
    for (let k = 0; k <= foot; k++) base.push([cx * .2 * (k / foot) ** 2 + .008 * Math.sin(k), k * .1 / foot, Math.max(0, k - 1)]);
    const grown = finish(net(rand, base, {gap, step, inside, twigs}), {tip, power, rand, steady: 1, short: 3});
    // Into space: the plane is bowed and wavy, the twigs leave it a little.
    for (const n of grown) {
      const [x, y] = n.p;
      const bow = .16 * x * x - .1 * x * (y - .6) * (layer ? -1 : 1) + .13 * fbm(x * 1.1 + turn, y * 1.1, layer * 5) * smooth(.1, .8, y);
      n.p[2] = bow + side * (layer ? .15 * smooth(.05, .5, y) : 0) + (.03 * noise(x * 9 + layer * 9, y * 9, n.chance * 20) + .02 * (n.chance - .5)) * smooth(.02, .4, n.way);
      n.r *= 1 + .6 * Math.exp(-y * 16);
      n.shade = mix(.45, 1, smooth(0, .3, y)) * mix(1, .8, smooth(.015, .05, n.r));
    }
    const from = nodes.length;
    grown.forEach(n => nodes.push({...n, parent: n.parent + from}));
    nodes.far = Math.max(nodes.far ?? 0, grown.far);
  }
  return skeleton(nodes, {tip: n => smooth(tip * 2.6, tip, n.r)});
}
// Dendronephthya: a swollen stalk, branches to all sides, a bunch of polyps on every end.
function tree(seed, {bunches, twigs}) {
  const rand = random(seed), tall = 1.7, food = [];
  for (let k = 0; k < bunches; k++) {
    // Even spread over the crown, some of the bunches deeper inside.
    const z = 1 - 1.62 * (k + .5) / bunches, a = k * 2.399963 + .5 * rand(), r = Math.sqrt(1 - z * z), deep = rand() < .3 ? .55 + .25 * rand() : .84 + .16 * rand();
    const lump = 1 + .2 * noise(Math.cos(a) * r * 1.9 + seed, z * 1.9, Math.sin(a) * r * 1.9);
    food.push([Math.cos(a) * r * .88 * deep * lump, 1.0 + z * .68 * deep * lump, Math.sin(a) * r * .88 * deep * lump]);
  }
  const base = [];
  for (let k = 0; k < 9; k++) base.push([.02 * Math.sin(k * .8 + seed), k * .055, .02 * Math.cos(k * .7), Math.max(0, k - 1)]);
  const nodes = finish(grow(base, food, {step: .045, near: 1.6, eat: .05, pull: [0, .12, 0], inertia: .45}), {tip: .0105, power: 2.15, rand, widest: .135, steady: 3});
  const ends = nodes.filter(n => !n.kids.length), points = [], stalks = nodes.length;
  for (const n of nodes) n.r *= 1 + .22 * noise(n.p[0] * 7, n.p[1] * 7, n.p[2] * 7) + .7 * Math.exp(-n.p[1] * 14);
  ends.forEach(end => {
    const from = nodes[end.parent].p, l = Math.hypot(...end.p.map((v, a) => v - from[a])) || 1, d = end.p.map((v, a) => (v - from[a]) / l), id = nodes.indexOf(end), chance = rand();
    // The bunch opens to the outside.
    const m = [end.p[0], (end.p[1] - .85) * .8, end.p[2]], g = Math.hypot(...m) || 1;
    for (let a = 0; a < 3; a++) d[a] = .35 * d[a] + .65 * m[a] / g;
    for (let k = 0; k < twigs; k++) {
      const z = 1 - 1.15 * (k + .5) / twigs, a = k * 2.399963 + chance * 9, r = Math.sqrt(1 - z * z);
      let v = [Math.cos(a) * r, z, Math.sin(a) * r];
      // y turned to d.
      const ux = Math.abs(d[1]) < .9 ? [d[2], 0, -d[0]] : [1, 0, 0], q = Math.hypot(...ux), u = ux.map(e => e / q), w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      v = [0, 1, 2].map(e => u[e] * v[0] + d[e] * v[1] + w[e] * v[2]);
      const long = (.085 + .05 * chance) * (.75 + .35 * rand()), tipAt = end.p.map((e, i) => e + v[i] * long);
      if (k % 4 === 0) nodes.push({p: tipAt.map((e, i) => e - v[i] * .012), parent: id, r: .0048, kids: [], way: end.way + long, chance, twig: true});
      points.push({p: tipAt, d: v, size: .7 + .3 * rand(), chance: .7 * chance + .3 * rand(), way: end.way + long});
      if (rand() < .3) { const e = [rand() - .5, rand() - .5, rand() - .5]; points.push({p: tipAt.map((c, i) => c - v[i] * .02 + e[i] * .05), d: v.map((c, i) => c + e[i] * 1.4), size: .55 + .3 * rand(), chance: .7 * chance + .3 * rand(), way: end.way + long}); }
    }
  });
  nodes.far = Math.max(...points.map(n => n.way));
  const body = sink(), form = polyp(1), flat = () => ({position: points.flatMap(n => n.p), normal: points.flatMap(n => n.d), size: points.map(n => n.size), shade: points.map(n => n.shade ?? 1), reach: points.map(n => n.way / nodes.far), chance: points.map(n => n.chance), index: []});
  tubes(body, bones(skeleton(nodes)), {sides: () => 6});
  stamps(body, flat(), form, {scale: .028});
  darken(body, nodes, {rays: 24, reach: .5});
  for (const n of points) n.lift = .03;
  darken(body, points, {rays: 40, reach: .42});
  for (const n of points) n.shade = .22 + .78 * n.shade;
  return [skeleton(nodes, {tip: n => n.twig ? .5 : smooth(.05, .02, n.r) * .35}), flat()];
}
// Sea whips: long rods from one foot; the other kind forks low down like a candlestick.
function whip(seed, rods, forked) {
  const rand = random(seed), nodes = [], tall = 2.6;
  for (let k = 0; k < rods; k++) {
    const a = k * 2.4 + rand(), out = Math.sqrt((k + .5) / rods), foot = [.17 * out * Math.cos(a), 0, .17 * out * Math.sin(a)], long = tall * (.5 + .5 * rand()) * (1 - .22 * out), lean = .2 + .75 * out * (.6 + .7 * rand()), sway = rand() * 6, curl = rand() - .5;
    let below = -1, at = foot, parent = nodes.length;
    const chance = rand(), n = 30, arms = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, w = a + curl * t * 2.4;
      at = [foot[0] + Math.cos(w) * lean * (.35 * t + 1.25 * t ** 2.2) + .075 * t * Math.sin(5.2 * t + sway) + .018 * Math.sin(13 * t + sway), long * (t - .16 * lean * t ** 3), foot[2] + Math.sin(w) * lean * (.35 * t + 1.25 * t ** 2.2) + .075 * t * Math.cos(4.3 * t + sway) + .018 * Math.cos(11 * t + 2 * sway)];
      const id = nodes.push({p: at, parent: i ? below : nodes.length, r: mix(.0155, .0115, t) * (i ? 1 : 1.7), chance, way: t * long, kids: []}) - 1;
      if (forked && i > 3 && i < 15 && rand() < .4) arms.push([id, at, t, w + (rand() < .5 ? -1 : 1) * (.7 + .6 * rand())]);
      below = id;
    }
    for (const [from, p, t0, w] of arms) {
      const own = long * (1 - t0) * (.55 + .4 * rand()), c = rand();
      let last = from;
      for (let i = 1; i <= 18; i++) {
        const t = i / 18, side = .24 * (1 - Math.exp(-t * 4));
        last = nodes.push({p: [p[0] + Math.cos(w) * side + .02 * Math.sin(6 * t + sway), p[1] + t * own, p[2] + Math.sin(w) * side], parent: last, r: mix(.0125, .01, t), chance: c, way: t0 * long + t * own, kids: []}) - 1;
      }
    }
  }
  nodes.far = tall;
  const body = sink();
  tubes(body, bones(skeleton(nodes)), {sides: () => 5});
  darken(body, nodes, {rays: 20, reach: .4});
  return skeleton(nodes, {tip: n => smooth(.93, 1, n.way / tall)});
}
// A magnificent anemone: a waved disc covered with fingers that have paler, rounded ends.
function anemone(seed, count) {
  const rand = random(seed), nodes = [], disc = (x, z) => .3 + .1 * Math.sin(2.2 * x + seed) * Math.cos(1.9 * z - seed) - .22 * (x * x + z * z) ** 1.5 + .07 * noise(x * 2.3 + seed, z * 2.3);
  for (let k = 0; k < count; k++) {
    const q = Math.sqrt((k + .5) / count), a = k * 2.399963 + .25 * rand(), rim = .8 + .1 * noise(Math.cos(a) * 1.5 + seed, Math.sin(a) * 1.5), x = q * rim * Math.cos(a), z = q * rim * Math.sin(a);
    // Long fingers, combed by the water: neighbours lie side by side, whole tufts lean another way.
    const tuft = noise(x * 2.4 + seed, z * 2.4 + 5), lean = .12 + 1.2 * q ** 2 + .75 * Math.abs(tuft) + .3 * (rand() - .5), w = a + 2.2 * tuft + .7 * (rand() - .5), long = (.5 + .3 * rand()) * (1 - .1 * q), chance = rand(), bend = 1.5 * noise(x * 3 - seed, z * 3) + 1.1 * (rand() - .5), wide = .8 + .3 * rand();
    // More rings where the end is rounded.
    const rows = [0, .16, .32, .48, .62, .74, .83, .9, .955, 1];
    let p = [x, disc(x, z) - .03, z], t = lean * .5, last = -1;
    rows.forEach((s, i) => {
      // Slender, with a swelling before the round end.
      const r = .0225 * wide * (1 - .38 * s + .42 * smooth(.6, .88, s)) * Math.sqrt(1 - .8 * smooth(.9, 1.02, s) ** 2);
      last = nodes.push({p: p.slice(), parent: last < 0 ? nodes.length : last, r, chance, way: s, kids: []}) - 1;
      const step = ((rows[i + 1] ?? 1) - s) * long;
      t = Math.min(2.1, Math.abs(lean * (.35 + .95 * s) + bend * s * (1.1 - .8 * s)));
      p = [p[0] + Math.sin(t) * Math.cos(w + bend * s) * step, p[1] + Math.cos(t) * step, p[2] + Math.sin(t) * Math.sin(w + bend * s) * step];
    });
  }
  nodes.far = 1;
  const body = sink();
  tubes(body, bones(skeleton(nodes)), {sides: () => 5});
  darken(body, nodes, {rays: 20, reach: .3});
  // The disc and the column under it.
  const rows = [[0, 1], [.3, 1], [.6, 1], [.86, 1], [.9, .8], [.72, .45], [.58, .15], [.55, -.35]], around = 40, position = [], index = [], uv = [], reach = [];
  rows.forEach(([q, up], j) => { for (let i = 0; i <= around; i++) {
    const a = -i / around * 6.2831853, rim = (.8 + .1 * noise(Math.cos(a) * 1.5 + seed, Math.sin(a) * 1.5)) * q, x = rim * Math.cos(a) * (1 + (j > 3 ? .04 * Math.sin(a * 9) : 0)), z = rim * Math.sin(a) * (1 + (j > 3 ? .04 * Math.sin(a * 9) : 0));
    position.push(x, up === 1 ? disc(x, z) - .03 : (disc(.8 * Math.cos(a), .8 * Math.sin(a)) - .03) * up, z);
    uv.push(i / around, j / 7);reach.push(0);
    if (i < around && j < rows.length - 1) { const v = j * (around + 1) + i; index.push(v, v + around + 1, v + 1, v + 1, v + around + 1, v + around + 2); }
  } });
  const normal = normals(position, index), shade = crevices({position, normal, index}, {rays: 32, reach: .3, by: body});
  return [skeleton(nodes, {tip: n => smooth(.66, .92, n.way)}), {position, normal, index, uv, shade, tip: reach}];
}
// A closed strip of rings: f(u, v) gives a point, rows of v from the foot to the end. place(u, v, point) gives its
// place on the texture; at the row "seam" it changes, there the ring is doubled.
function sheet(columns, rows, f, place = (u, v) => [u, v], seam = -1) {
  const position = [], index = [], uv = [], tip = [], C = columns + 1;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
    const [x, y, z, t = 0] = f(i / columns, j / rows);
    position.push(x, y, z); tip.push(t);
    uv.push(...place(i / columns, j / rows, [x, y, z], j > seam));
    if (i < columns && j < rows) { const v = j * C + i; index.push(v, v + C, v + 1, v + 1, v + C, v + C + 1); }
  }
  const normal = Array.from(normals(position, index));
  // The two edges of the strip share their normals.
  for (let j = 0; j <= rows; j++) { const a = j * C * 3, b = a + columns * 3, s = [0, 1, 2].map(k => normal[a + k] + normal[b + k]), l = Math.hypot(...s) || 1; for (let k = 0; k < 3; k++) normal[a + k] = normal[b + k] = s[k] / l; }
  if (seam >= 0) {
    const from = position.length / 3;
    for (let i = 0; i <= columns; i++) {
      const v = seam * C + i;
      position.push(...position.slice(v * 3, v * 3 + 3)); normal.push(...normal.slice(v * 3, v * 3 + 3)); tip.push(tip[v]);
      uv.push(...place(i / columns, seam / rows, position.slice(v * 3, v * 3 + 3), true));
    }
    // The strip above the seam takes the new ring.
    for (let k = seam * columns * 6; k < (seam + 1) * columns * 6; k++) if (index[k] < (seam + 1) * C) index[k] += from - seam * C;
  }
  return {position, normal, index, uv, tip};
}
function join(list) {
  const all = {position: [], normal: [], index: [], uv: [], tip: []};
  for (const one of list) { const from = all.position.length / 3; for (const key of ['position', 'normal', 'uv', 'tip']) for (const v of one[key]) all[key].push(v); for (const v of one.index) all.index.push(v + from); }
  return all;
}
const baked = (mesh, options) => ({...mesh, shade: crevices(mesh, options)});
// Sarcophyton: a stout stalk, a cap whose rim is too long for it and lies in folds. Polyps stand on top.
function leather(seed, polyps) {
  const rand = random(seed), folds = 7 + seed % 3, turn = rand() * 6;
  const shape = (u, v) => {
    const a = u * 6.2831853, wave = Math.sin(folds * a + turn + .8 * Math.sin(a * 2 + turn)) * (.75 + .25 * noise(Math.cos(a) * 2 + seed, Math.sin(a) * 2)), second = Math.sin((folds * 2 + 1) * a - turn);
    // v: 0 foot, .3 under the cap, .5 rim, 1 middle of the top.
    let r, y;
    if (v < .28) { const t = v / .28; r = mix(.4, .3, smooth(0, .6, t)) * (1 + .05 * Math.sin(a * 11 + 3 * t)); y = mix(-.12, .42, t); return [r * Math.cos(a), y, r * Math.sin(a), 0]; }
    if (v < .5) { const t = (v - .28) / .22; r = mix(.3, .97, t ** .75); y = mix(.42, .6, t ** 1.4) - .035; }
    else { const t = (v - .5) / .5; r = .97 * (1 - t ** 1.15); y = .565 + .085 * Math.sqrt(Math.min(1, t * 6)) + .1 * smooth(0, .45, t) - .16 * smooth(.45, 1, t); }
    const out = r ** 2.4;
    y += .15 * wave * out + .06 * second * r ** 4 + .1 * noise(Math.cos(a) * 1.2 + seed, Math.sin(a) * 1.2) * out;
    r *= 1 - .1 * (wave * .5 + .5) * out - .05 * second * out + .1 * noise(Math.cos(a) * 1.1 - seed, Math.sin(a) * 1.1, 4) * out;
    const q = [r * Math.cos(a), y, r * Math.sin(a)], bump = .022 * fbm(q[0] * 4 + seed, q[1] * 4, q[2] * 4);
    return [q[0], q[1] + bump, q[2], smooth(.46, .54, v)];
  };
  const rows = 56, columns = 112;
  // Places on the texture: round the stalk, but flat on the top. The polyps are the same size everywhere.
  const mesh = baked(sheet(columns, rows, shape, (u, v, [x, , z], top) => top ? [x * .16 + .5, z * .16 + .5] : [u / 4, v * .3], rows / 2), {rays: 48, reach: .6});
  const points = [];
  for (let k = 0; k < polyps; k++) {
    // Even on the top and the outer side of the rim.
    const t = (k + rand()) / polyps, v = .485 + .515 * (1 - Math.sqrt(1 - t)), u = (k * .61803399 + .03 * rand()) % 1, p = shape(u, v), at = (Math.round(v * rows) * (columns + 1) + Math.round(u * columns)) * 3;
    const d = [0, 1, 2].map(i => mesh.normal[at + i] + (rand() - .5) * .4 + (i === 1 ? .25 : 0)), l = Math.hypot(...d);
    points.push({p: p.slice(0, 3), d: d.map(c => c / l), size: .65 + .35 * rand(), chance: rand(), lift: .05});
  }
  darken(mesh, points, {rays: 32, reach: .5});
  return [mesh, {position: points.flatMap(n => n.p), normal: points.flatMap(n => n.d), size: points.map(n => n.size), shade: points.map(n => n.shade), reach: points.map(() => 1), chance: points.map(n => n.chance), index: []}];
}
// The barrel sponge: rough upright ribs that fork and join, a deep mouth.
function barrel(seed) {
  const tall = 1.62;
  const mesh = sheet(208, 80, (u, v) => {
    const a = u * 6.2831853, c = Math.cos(a), s = Math.sin(a), inside = v > .62, t = inside ? (v - .62) / .38 : v / .62;
    let r, y;
    if (!inside) { y = tall * (t * 1.06 - .06); r = .62 + .38 * Math.sin(Math.min(1, t * 1.25) * 1.9) - .16 * smooth(.72, 1, t); }
    else { y = tall * mix(1, .3, t ** .8); r = mix(.66, .2, t ** 1.3) * (1 - .15 * Math.sin(t * 3)); if (t > .93) r *= (1 - t) / .07; }
    const lean = .06 * y;
    r *= 1 + .1 * noise(c * 1.4 + seed, s * 1.4, y * .8);
    // Ribs: distance to lines that wander with the height.
    const wander = a * 11 + 1.9 * noise(c * 2 + 5, s * 2, y * 1.3 + seed) + .9 * noise(c * 5, s * 5 + 9, y * 2.6), rib = Math.abs(Math.sin(wander)) ** .65, torn = .5 + .5 * noise(c * 6 + 2, s * 6, y * 5 + seed);
    const rough = fbm(c * 11 * r, s * 11 * r + 4, y * 11, 4), knob = Math.max(0, noise(c * 13, s * 13 + 3, y * 9 + seed)) ** 1.5, high = inside ? .03 * rough : (.15 * (rib * (.5 + .7 * torn) - .4) + .08 * knob * rib) * smooth(-.05, .14, t) * mix(1, .75, t) + .075 * rough;
    r += high;
    y += (!inside && t > .9 ? .07 * noise(c * 5, s * 5, seed) * smooth(.9, 1, t) : inside && t < .12 ? .07 * noise(c * 5, s * 5, seed) * smooth(.12, 0, t) : 0);
    return [r * c + lean, y, r * s, inside ? 0 : rib];
  });
  return baked(mesh, {rays: 56, reach: .7});
}
// Tube sponges: a bundle that shares its foot, every tube open at the top.
function pipes(seed, number) {
  const rand = random(seed), list = [];
  for (let k = 0; k < number; k++) {
    const a = k * 2.4 + rand() * .8, q = Math.sqrt((k + .3) / number), foot = [.42 * q * Math.cos(a), -.1, .42 * q * Math.sin(a)], long = 2 * (.42 + .58 * rand()) * (1 - .3 * q) + .1, lean = .06 + .34 * q, wide = .13 + .08 * rand(), curl = rand() - .5, id = seed * 7 + k * 3;
    list.push(sheet(24, 32, (u, v) => {
      const b = u * 6.2831853, inside = v > .68, t = inside ? 1 - (v - .68) / .32 * .55 : v / .68, w = a + curl * t;
      let r = wide * (.72 + .38 * smooth(0, .5, t) - .1 * smooth(.75, 1, t)) * (1 + .13 * noise(Math.cos(b) * 1.4 + id, Math.sin(b) * 1.4, t * 5));
      if (inside) r *= mix(.7, .3, (v - .68) / .32); else r *= 1 + .1 * 1.8 * fbm(Math.cos(b) * 3 + id, Math.sin(b) * 3, t * 13, 3) - (t > .97 ? .08 : 0);
      const cx = foot[0] + Math.cos(w) * lean * t ** 1.4 + .06 * Math.sin(4 * t + id) * t, cz = foot[2] + Math.sin(w) * lean * t ** 1.4 + .06 * Math.cos(3.4 * t + id * 2) * t;
      return [cx + r * Math.cos(b), foot[1] + t * long + (t > .9 ? .025 * noise(Math.cos(b) * 2, Math.sin(b) * 2, id) : 0), cz + r * Math.sin(b), inside ? 0 : smooth(.9, 1, t)];
    }));
  }
  return baked(join(list), {rays: 48, reach: .6});
}
// A feather star: arms that bow outwards from a small body and roll in at their ends. soft-shape.js adds the fringe.
function feather(seed, arms) {
  const rand = random(seed), nodes = [];
  for (let k = 0; k < arms; k++) {
    const a = k * 2.399963 + .4 * rand(), low = rand(), long = 1.15 + .4 * rand(), n = 26, chance = rand(), side = 1.1 * (rand() - .5), curl = rand() < .75 ? 1.6 + 2.2 * rand() : .4;
    let p = [.05 * Math.cos(a), .1, .05 * Math.sin(a)], t = .05 + 1.25 * low, last = -1;
    for (let i = 0; i <= n; i++) {
      const s = i / n, w = a + side * s;
      last = nodes.push({p: p.slice(), parent: last < 0 ? nodes.length : last, r: mix(.017, .006, s), chance, way: s, kids: []}) - 1;
      // First outwards and up, then rolled in.
      t += s < .55 ? .045 * (1 - low) - .02 : curl * 2.2 * (s - .55) ** 1.1 * .3;
      p = p.map((v, e) => v + [Math.cos(w) * Math.cos(t), Math.sin(t), Math.sin(w) * Math.cos(t)][e] * long / n);
    }
  }
  nodes.far = 1;
  for (const n of nodes) n.shade = smooth(-.25, .5, Math.hypot(...n.p));
  return skeleton(nodes, {tip: n => n.way});
}

const began = Date.now(), meshes = {};
// A place on the texture needs more than one byte: whole steps and the rest of a step.
const add = (name, value) => { meshes[name] = value.uv ? {...value, uv: value.uv.flatMap(v => [Math.floor(v * 255) / 255, v * 255 - Math.floor(v * 255)])} : value; };
add('fan0', fan(11, {gap: .044, step: .0155, tip: .0027, layers: 3, twigs: 2.5}));
add('fan1', fan(23, {gap: .06, step: .019, tip: .0042, layers: 2, twigs: 2}));
add('fan2', fan(37, {gap: .06, step: .019, tip: .0042, layers: 2, twigs: 2}));
add('fan3', fan(41, {gap: .085, step: .03, tip: .0085, layers: 1, twigs: .6}));
for (const [k, [seed, bunches, twigs]] of [[3, 230, 24], [8, 230, 22], [14, 200, 22]].entries()) { const [stalk, polyps] = tree(seed, {bunches, twigs}); add('tree' + k, stalk); add('polyps' + k, polyps); }
add('whip0', whip(5, 15, false)); add('whip1', whip(9, 6, true));
for (const [k, [seed, count]] of [[2, 520], [7, 440]].entries()) { const [arms, disc] = anemone(seed, count); add('anemone' + k, arms); add('disc' + k, disc); }
for (const [k, seed] of [4, 9, 17].entries()) { const [cap, polyps] = leather(seed, 3600); add('leather' + k, cap); add('fur' + k, polyps); }
add('sponge0', barrel(3)); add('sponge1', barrel(8));
add('tubes0', pipes(6, 8)); add('tubes1', pipes(13, 6));
for (const [k, [seed, arms]] of [[4, 38], [10, 28]].entries()) { add('feather' + k, feather(seed, arms)); }
fs.mkdirSync(path.join(root, 'src/assets/models'), {recursive: true});
pack(path.join(root, 'src/assets/models/soft.bin'), meshes);
console.log('grown in', Date.now() - began, 'ms');
