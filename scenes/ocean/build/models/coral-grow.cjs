'use strict';
// How the hard corals grow. Everything in metres, y up, the foot of a colony at the origin.
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 0x6d2b79f5 >>> 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const unit = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Smooth noise in space, -1..1.
function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = [x - i, y - j, z - k].map(t => t * t * t * (t * (t * 6 - 15) + 10));
  const hash = (a, b, c) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1440662683) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 2147483648 - 1; };
  let sum = 0;
  for (let c = 0; c < 8; c++) sum += hash(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2)) * (c & 1 ? f[0] : 1 - f[0]) * (c >> 1 & 1 ? f[1] : 1 - f[1]) * (c >> 2 ? f[2] : 1 - f[2]);
  return sum;
}
const fbm3 = (x, y, z, n = 4) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * noise3(x, y, z); x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; z = z * 2.03 + 8.1; a *= .5; } return s; };

// Points that are quick to find by place.
function crowd(cell) {
  const map = new Map(), key = (a, b, c) => (a + 512) * 1048576 + (b + 512) * 1024 + c + 512, at = v => Math.floor(v / cell);
  return {
    add(p, id) { const k = key(at(p[0]), at(p[1]), at(p[2])); if (map.has(k)) map.get(k).push([p, id]); else map.set(k, [[p, id]]); },
    near(p, visit) {
      const [x, y, z] = p.map(at);
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const e of map.get(key(x + a, y + b, z + c)) ?? []) visit(e[0], e[1]);
    }
  };
}

// A thicket of branches. Every tip adds a piece a turn, turns to the light and away from its neighbours, forks after a
// while and stops where another branch or the edge of the colony is in the way.
//   reach, height: size of the colony; gap: free space between branches; piece: length of a step; stems: first branches;
//   lift: turns upwards; fork: [length before a fork, spread of it], angle: of side branches; equal: both forks turn aside
function thicket(seed, {reach, height, gap, piece, stems, lift, fork, angle, equal = false, low = .25, wobble = .12, thin, thick, late = .5, foot = .12}) {
  const rand = random(seed), points = [], parent = [], branch = [], space = crowd(gap * 1.6);
  let tips = [], branches = 0;
  const put = (p, from, own) => { points.push(p); parent.push(from < 0 ? points.length - 1 : from); branch.push(own); space.add(p, points.length - 1); return points.length - 1; };
  for (let i = 0; i < stems; i++) {
    const a = i * 2.399963 + rand() * .5, e = mix(low, 1.45, ((i + .5) / stems) ** .8), d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
    const p = [d[0] * foot * reach * rand(), -.03, d[2] * foot * reach * rand()], id = put(p, -1, branches);
    tips.push({p, d, id, own: branches++, since: 0, next: fork[0] * (.5 + rand() * .7), turn: rand() * 6.28, order: 0});
  }
  const chains = [];
  for (let turn = 0; turn < 400 && tips.length; turn++) {
    const next = [];
    for (const t of tips) {
      const away = [0, 0, 0];
      let blocked = false;
      const kin = new Set();
      for (let k = t.id, n = 0; n < Math.ceil(gap * 2.2 / piece); n++) { kin.add(k); if (parent[k] === k) break; k = parent[k]; }
      const ahead = [t.p[0] + t.d[0] * piece, t.p[1] + t.d[1] * piece, t.p[2] + t.d[2] * piece];
      space.near(ahead, (q, id) => {
        if (kin.has(id) || branch[id] === t.own) return;
        const v = [ahead[0] - q[0], ahead[1] - q[1], ahead[2] - q[2]], l = Math.hypot(...v);
        if (l > gap * 1.6) return;
        // Right after a fork the two are close to each other.
        if (l < gap * .62 && t.since > gap * 1.1) blocked = true;
        const w = (gap * 1.6 - l) / (gap * 1.6) / (l || 1);
        for (let a = 0; a < 3; a++) away[a] += v[a] * w;
      });
      if (blocked) continue;
      const out = Math.hypot(t.p[0], t.p[2]) / reach, wide = Math.hypot(ahead[0], ahead[2]) / reach, high = ahead[1] / height;
      if (wide * wide + high * high > 1 * (.86 + .28 * rand()) || ahead[1] < -.02 + .015 * wide && turn > 2) continue;
      const bend = lift * (1 - t.d[1]) * (.4 + .6 * out);
      const d = unit([t.d[0] + away[0] * .5 + (rand() - .5) * wobble, t.d[1] + bend + away[1] * .5 + (rand() - .5) * wobble, t.d[2] + away[2] * .5 + (rand() - .5) * wobble]);
      const p = [t.p[0] + d[0] * piece, t.p[1] + d[1] * piece, t.p[2] + d[2] * piece], id = put(p, t.id, t.own);
      const since = t.since + piece, one = {...t, p, d, id, since};
      if (since > t.next && points.length < 9000) {
        // Side branches wind around the stem.
        const u = unit(cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u), a = t.turn + 2.4, s = angle * (.75 + .5 * rand());
        const lean = (w, sign) => unit([0, 1, 2].map(k => d[k] * Math.cos(w) + sign * (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * Math.sin(w)));
        const wait = () => fork[0] * (1 - fork[1] + 2 * fork[1] * rand());
        next.push({p, d: equal ? lean(s * .55, -1) : lean(s * .16, -1), id, own: t.own, since: 0, next: wait(), turn: a, order: t.order});
        next.push({p, d: lean(equal ? s * .55 : s, 1), id, own: branches++, since: 0, next: wait() * (1 + late * rand()), turn: rand() * 6.28, order: t.order + 1});
      } else next.push(one);
    }
    tips = next;
  }
  return arrange(points, parent, branch, thin, thick);
}
// Points of a branch one after another, thickness by all that has grown from them.
function arrange(points, parent, branch, thin, thick) {
  const n = points.length, order = [], place = new Int32Array(n), far = new Float32Array(n), load = new Float32Array(n);
  for (let i = n - 1; i >= 0; i--) {
    load[i] += 1;
    if (parent[i] === i) continue;
    const l = Math.hypot(...points[i].map((v, a) => v - points[parent[i]][a]));
    far[parent[i]] = Math.max(far[parent[i]], far[i] + l);
    load[parent[i]] += load[i];
  }
  const lists = new Map();
  for (let i = 0; i < n; i++) { if (!lists.has(branch[i])) lists.set(branch[i], []); lists.get(branch[i]).push(i); }
  for (const list of lists.values()) for (const i of list) { place[i] = order.length; order.push(i); }
  const position = new Float32Array(n * 3), up = new Uint32Array(n), radius = new Float32Array(n);
  order.forEach((i, k) => {
    position.set(points[i], k * 3);
    up[k] = place[parent[i]];
    radius[k] = mix(thin, thick, Math.min(1, .75 * Math.min(1, far[i] / .16) ** .7 + .25 * Math.min(1, load[i] / 240)));
  });
  return {position, parent: up, radius};
}
// Points on a disc, no two closer than gap; keep(x, z) says where.
function scatter(seed, reach, gap, keep) {
  const rand = random(seed), list = [], space = crowd(gap);
  for (let i = 0, misses = 0; misses < 6000 && i < 400000; i++) {
    const a = rand() * 6.283185, r = Math.sqrt(rand()) * reach, p = [Math.cos(a) * r, 0, Math.sin(a) * r];
    let free = keep(p[0], p[2]);
    if (free) space.near(p, q => { if (Math.hypot(q[0] - p[0], q[2] - p[2]) < gap) free = false; });
    if (!free) { misses++; continue; }
    misses = 0; space.add(p, list.length); list.push(p);
  }
  return list;
}
// Icosphere of a frequency without the part below cut (y of the unit sphere).
function ball(n, cut) {
  const f = (1 + Math.sqrt(5)) / 2, base = [[-1, f, 0], [1, f, 0], [-1, -f, 0], [1, -f, 0], [0, -1, f], [0, 1, f], [0, -1, -f], [0, 1, -f], [f, 0, -1], [f, 0, 1], [-f, 0, -1], [-f, 0, 1]].map(unit);
  const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const points = [], index = [], seen = new Map();
  const add = p => { const q = unit(p), k = q.map(v => Math.round(v * 1e5)).join(); if (!seen.has(k)) { seen.set(k, points.length); points.push(q); } return seen.get(k); };
  for (const [a, b, c] of faces) {
    const at = (i, j) => add([0, 1, 2].map(k => base[a][k] * (n - i - j) + base[b][k] * i + base[c][k] * j));
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
      index.push([at(i, j), at(i + 1, j), at(i, j + 1)]);
      if (i + j < n - 1) index.push([at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]);
    }
  }
  const kept = index.filter(t => t.some(i => points[i][1] > cut)), used = new Map(), left = [];
  const flat = kept.flat().map(i => { if (!used.has(i)) { used.set(i, left.length); left.push(points[i]); } return used.get(i); });
  return {points: left, index: flat};
}
module.exports = {random, unit, cross, mix, smooth, noise3, fbm3, thicket, scatter, ball};
