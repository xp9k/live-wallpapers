'use strict';
// Grows the hard corals, bakes the light in their crevices and packs them: node build/models/corals.cjs
// Output: src/assets/models/coral.bin, read by src/modules/coral-shapes.js. Sizes in metres.
const path = require('node:path');
const os = require('node:os');
const root = path.resolve(__dirname, '../..');
const {pack, crevices, normals, build, caster} = require('./pack.cjs');
const {random, unit, mix, smooth, fbm3, thicket, scatter, ball} = require('./coral-grow.cjs');
const shared = path.join(os.tmpdir(), 'coral-build-' + process.pid + '.cjs');
require('esbuild').buildSync({entryPoints: [path.join(root, 'src/modules/coral-build.js')], bundle: true, format: 'cjs', outfile: shared, logLevel: 'error'});
const {tubes} = require(shared);
require('node:fs').rmSync(shared);

const parts = {};
// The light around every point of a skeleton: rays in all directions but along the branch. Kept as a mean and
// as the direction from which more of it comes.
function light(one, reach, more = null) {
  const {position: P, parent, radius} = one, body = tubes(one, {sides: 4, stride: 1}).done(), list = [body, ...more ? [more] : []];
  const tri = new Float32Array(list.reduce((n, m) => n + m.index.length, 0) * 3);
  let at = 0;
  for (const {position, index} of list) for (const i of index) for (let a = 0; a < 3; a++) tri[at++] = position[i * 3 + a];
  const cast = caster(build(tri)), n = radius.length, open = new Float32Array(n), side = new Float32Array(n * 3), rays = 56;
  for (let i = 0; i < n; i++) {
    const p = parent[i], q = p === i ? Math.min(i + 1, n - 1) : p, axis = unit([0, 1, 2].map(a => P[i * 3 + a] - P[q * 3 + a]));
    let sum = 0, all = 0;
    const lean = [0, 0, 0];
    for (let k = 0; k < rays; k++) {
      const z = 1 - 2 * (k + .5) / rays, r = Math.sqrt(1 - z * z), a = k * 2.399963 + i * 1.7, d = [r * Math.cos(a), z, r * Math.sin(a)];
      if (Math.abs(d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2]) > .72) continue;
      const s = radius[i] * 1.5, o = [0, 1, 2].map(a => P[i * 3 + a] + d[a] * s), hit = cast(...o, ...d, false, reach);
      let t = hit ? hit.t : reach;
      // The ground under the colony.
      if (d[1] < 0) t = Math.min(t, Math.max(0, o[1] / -d[1]));
      const seen = Math.min(1, t / reach) ** 1.2, w = .6 + .4 * d[1];
      sum += w * seen; all += w;
      for (let a = 0; a < 3; a++) lean[a] += d[a] * w * seen;
    }
    open[i] = sum / all;
    for (let a = 0; a < 3; a++) side[i * 3 + a] = lean[a] / all * 1.6;
  }
  return {...one, open, side};
}
// pack() keeps shares 0..1 in bytes: the radius as a share of the largest one, which is 8 cm.
function skeleton(name, one, reach, more) {
  const lit = light(one, reach, more);
  parts[name] = {position: lit.position, index: lit.parent, normal: lit.side, open: lit.open, thick: lit.radius.map(v => v / .08)};
}

// A colony and two coarse ones of the same size and kind for the distance, where a branch is thinner than a pixel:
// fewer and thicker branches (names with b and c).
function colony(name, seed, plan, reach) {
  skeleton(name, thicket(seed, plan), reach);
  for (const [mark, wide, stout, stems] of [['b', 1.7, 1.45, .8], ['c', 3.4, 2.9, .5]])
    skeleton(name + mark, thicket(seed + 1, {...plan, gap: plan.gap * wide, piece: plan.piece * wide, fork: [plan.fork[0] * wide * .8, plan.fork[1]], thin: plan.thin * stout, thick: plan.thick * stout, stems: Math.round(plan.stems * stems)}), reach);
}
// Acropora: open thickets, tapering branches, side branches at wide angles that turn up.
const stag = {gap: .034, piece: .011, lift: .075, fork: [.05, .5], angle: .95, thin: .0042, thick: .0115, wobble: .16};
colony('staghorn0', 11, {...stag, reach: .37, height: .44, stems: 9}, .16);
colony('staghorn1', 27, {...stag, reach: .39, height: .42, stems: 7, gap: .041, fork: [.066, .5], angle: 1.1, lift: .06, thick: .0125}, .16);
colony('staghorn2', 35, {...stag, reach: .6, height: .58, stems: 13, gap: .052, piece: .016, fork: [.085, .5], thin: .0055, thick: .016}, .22);
colony('staghorn3', 43, {...stag, reach: .18, height: .19, stems: 8, gap: .027, piece: .008, fork: [.033, .5], thin: .0036, thick: .0085, lift: .1}, .1);
// Pocillopora: compact heads, stout blunt branches that fork into equal parts.
const poc = {gap: .0185, piece: .0062, lift: .01, fork: [.024, .35], angle: 1.15, equal: true, wobble: .1, thin: .0082, thick: .0088, late: 0, low: .12, foot: .2};
colony('cluster0', 5, {...poc, reach: .15, height: .155, stems: 13}, .06);
colony('cluster1', 8, {...poc, reach: .16, height: .15, stems: 10, gap: .0225, fork: [.031, .4], thin: .0095, thick: .0095}, .07);
colony('cluster2', 17, {...poc, reach: .09, height: .095, stems: 10, gap: .0155, piece: .005, fork: [.019, .35], thin: .0066, thick: .007}, .045);

// Acropora hyacinthus: flat plates in tiers on a short foot. A thin sheet, fused spokes below it, a lawn of small
// upright branches on it and a fringe that grows outwards.
function table(name, seed, reach, tiers, gap) {
  const rand = random(seed), sheets = [], spokes = {points: [], parent: [], radius: []}, turf = [];
  const put = (p, from, r) => { spokes.points.push(p); spokes.parent.push(from < 0 ? spokes.points.length - 1 : from); spokes.radius.push(r); return spokes.points.length - 1; };
  const scale = Math.max(.55, Math.min(1.15, reach / .75));
  let below; // height of the first plate
  tiers.forEach(({x = 0, z = 0, y, size, tilt = 0, way = 0}, tier) => {
    const s = seed * 7.1 + tier * 13.7;
    const rim = a => size * (.87 + .16 * fbm3(Math.cos(a) * 1.3 + s, Math.sin(a) * 1.3, s, 3) + .045 * fbm3(Math.cos(a) * 6 + s, Math.sin(a) * 6, s, 2));
    // A shallow bowl with uneven ground.
    const level = (px, pz, share) => y + .075 * size * share ** 2.2 + .05 * size * fbm3(px / size * 1.6 + s, pz / size * 1.6, s, 3) + tilt * (px * Math.cos(way) + pz * Math.sin(way)) - .11 * size * (1 - smooth(0, .42, share)) ** 1.5;
    if (!tier) below = (px, pz) => level(px - x, pz - z, Math.hypot(px - x, pz - z) / rim(Math.atan2(pz - z, px - x))) - .004;
    const place = (a, share) => { const r = rim(a) * share, px = Math.cos(a) * r, pz = Math.sin(a) * r; return [x + px, level(px, pz, share), z + pz]; };
    for (const [k, [around, out]] of [[56, 14], [28, 7], [14, 4]].entries()) {
      const position = [], index = [], both = [[1, 0], [-1, 1]], shares = [];
      for (const [face, half] of both) for (let j = 0; j <= out; j++) for (let i = 0; i <= around; i++) {
        const share = (Math.max(j, .1) / out) ** .8, p = place(i / around * 6.283185, share), thick = .011 * scale * (1 - .6 * share);
        position.push(p[0], p[1] + (half ? -thick : 0), p[2]);
        shares.push(Math.max(.12, share));
        const a = half * (out + 1) * (around + 1) + j * (around + 1) + i;
        if (i < around && j < out) index.push(...face > 0 ? [a, a + 1, a + around + 1, a + 1, a + around + 2, a + around + 1] : [a, a + around + 1, a + 1, a + 1, a + around + 1, a + around + 2]);
      }
      // Along the edge the two faces meet.
      const half = (out + 1) * (around + 1);
      for (let i = 0; i < around; i++) { const a = out * (around + 1) + i, b = a + half; index.push(a, a + 1, b, a + 1, b + 1, b); }
      // The trunk, share 0: a wide foot, a waist and ribs that spread into the spokes of the plate. Upper plates stand
      // on the one below.
      const turns = [42, 28, 14][k], floors = [14, 9, 4][k], first = position.length / 3, foot = tier && y > tiers[0].y ? below(x, z) : -.42 * scale;
      const waist = .075 * size + .012, low = Math.max(foot, 0), neck = mix(low, y - .11 * size, .5);
      for (let j = 0; j <= floors; j++) for (let i = 0; i <= turns; i++) {
        const a = i / turns * 6.283185, v = j / floors, rib = 1 - Math.abs(Math.sin(a * 3.5 + s + .5 * Math.sin(a * 2 + s))), lump = fbm3(Math.cos(a) * 1.5 + s, v * 3, Math.sin(a) * 1.5, 3);
        const up = Math.max(0, v * 2 - 1), down = Math.max(0, 1 - v * 2);
        const r = (up ? mix(waist, .4 * size, up ** 1.7) : mix(waist, .11 * size + .03, smooth(0, .8, down))) * (1 + (.5 * rib - .16) * (1 - .6 * up) + .4 * lump * (1 - up));
        const px = Math.cos(a) * r, pz = Math.sin(a) * r, share = r / rim(a), top = level(px, pz, share) - .011 * scale * (1 - .6 * share);
        position.push(x + px, up ? mix(neck, top - .004 + .008 * up ** 6, 1 - (1 - up) ** 2) : mix(neck, foot, down ** 1.2), z + pz);
        shares.push(0);
        const o = first + j * (turns + 1) + i;
        if (i < turns && j < floors) index.push(o, o + turns + 1, o + 1, o + 1, o + turns + 1, o + turns + 2);
      }
      (sheets[k] ??= []).push({position, index, shares, tier});
    }
    // Spokes fork as they part from each other.
    let live = Array.from({length: 14}, (_, i) => ({a: i / 14 * 6.283 + rand() * .25, id: -1}));
    const piece = .035 * scale, wide = .075 * scale;
    for (let r = .24 * size; r < size; r += piece) {
      const next = [];
      live.sort((p, q) => p.a - q.a);
      live.forEach((one, i) => {
        const share = r / rim(one.a);
        if (share > .97) return;
        const a = one.a + (rand() - .5) * .35 * piece / r, p = place(a, share), thick = .011 * scale * (1 - .6 * share), body = mix(.015, .0042, share ** .7) * scale;
        const id = put([p[0], p[1] - thick + body * .15, p[2]], one.id, body), b = live[(i + 1) % live.length].a + (i + 1 === live.length ? 6.283185 : 0);
        next.push({a, id});
        if ((b - one.a) * r > wide * (1 + .5 * rand())) next.push({a: mix(one.a, b, .5), id});
      });
      live = next;
    }
    for (const [px, , pz] of scatter(seed * 31 + tier, size * 1.05, gap, (px, pz) => Math.hypot(px, pz) < rim(Math.atan2(pz, px)) * .985)) {
      const a = Math.atan2(pz, px), share = Math.hypot(px, pz) / rim(a), edge = smooth(.86, 1, share), lean = .12 + .25 * share + .9 * edge;
      const d = unit([Math.cos(a) * lean + (rand() - .5) * .45, 1, Math.sin(a) * lean + (rand() - .5) * .45]);
      turf.push({p: [x + px, level(px, pz, share) - .002, z + pz], d, tall: gap * mix(1.55, 1.05, edge) * (.75 + .5 * rand()) * (1 + .5 * fbm3(px * 9, pz * 9, s, 2)), wide: gap * .44 * (.85 + .35 * rand()), rim: edge});
    }
    // The fringe: young branches that grow outwards.
    const around = Math.round(6.283 * size / (gap * .8));
    for (let i = 0; i < around; i++) {
      const a = (i + rand() * .7) / around * 6.283185, p = place(a, .985), up = .18 + .5 * rand() - .25 * (i % 3 === 0);
      turf.push({p: [p[0], p[1] - .004 * scale, p[2]], d: unit([Math.cos(a), up, Math.sin(a)]), tall: gap * (1.2 + .9 * rand()), wide: gap * .33 * (.85 + .3 * rand()), rim: 1});
    }
  });
  const own = {position: new Float32Array(spokes.points.flat()), parent: new Uint32Array(spokes.parent), radius: new Float32Array(spokes.radius)};
  const whole = list => {
    const position = [], index = [], share = [];
    for (const one of list) { const from = position.length / 3; position.push(...one.position); index.push(...one.index.map(i => i + from)); share.push(...one.shares); }
    return {position: new Float32Array(position), index: new Uint32Array(index), share: new Float32Array(share)};
  };
  const fine = whole(sheets[0]);
  skeleton(name + 'spokes', own, .1 * scale);
  sheets.forEach((list, k) => {
    const one = whole(list), normal = normals(one.position, one.index);
    parts[name + 'sheet' + k] = {...one, normal, open: crevices({...one, normal}, {rays: 40, reach: .3 * scale, by: fine}).map((v, i) => one.share[i] ? v : v ** .4)};
  });
  // Upper plates shade the lawn on the lower ones.
  const dots = {position: new Float32Array(turf.flatMap(t => [t.p[0] + t.d[0] * t.tall * .8, t.p[1] + .03, t.p[2] + t.d[2] * t.tall * .8])), normal: new Float32Array(turf.flatMap(() => [0, 1, 0])), index: new Uint32Array()};
  const open = crevices(dots, {rays: 24, reach: .3 * scale, by: fine});
  // A few points hang under an upper plate and are shaded by it only.
  parts[name + 'lawn'] = {position: new Float32Array(turf.flatMap(t => t.p)), normal: new Float32Array(turf.flatMap(t => t.d)), index: new Uint32Array(3),
    open, tall: Float32Array.from(turf, t => t.tall / .08), thick: Float32Array.from(turf, t => t.wide / .04), rim: Float32Array.from(turf, t => t.rim)};
}
table('table0', 3, .72, [{y: .27, size: .7, tilt: .03, way: 1}, {x: .2, z: .16, y: .37, size: .42, tilt: .06, way: .6}], .0155);
table('table1', 6, 1.12, [{y: .42, size: 1.08, tilt: .02, way: 2.4}, {x: -.42, z: .22, y: .29, size: .62, tilt: .04, way: 2.6}, {x: .28, z: -.2, y: .55, size: .56, tilt: .03}], .021);
table('table2', 9, .36, [{y: .14, size: .35, tilt: .06, way: 4}], .0125);
table('table3', 12, .4, [{y: .16, size: .37, tilt: .08, way: 1.6}, {x: -.12, z: .1, y: .23, size: .24, tilt: .1, way: 2.4}], .0135);

// Domes: a surface that every direction from the middle meets once.
function dome(name, sizes, shape, reach) {
  let finest;
  sizes.forEach((n, k) => {
    const {points, index} = ball(n, -.42), position = new Float32Array(points.flatMap(shape)), normal = normals(position, index);
    const one = {position, index: new Uint32Array(index), normal};
    finest ??= one;
    parts[name + k] = {...one, open: crevices(one, {rays: 40, reach, by: finest})};
  });
}
// Porites: lumps beside and on top of each other, narrower at the foot.
function porites(name, seed, high, lumps, size, deep) {
  const rand = random(seed), tops = Array.from({length: lumps}, (_, i) => { const y = 1 - (i + .5) / lumps * 1.3, r = Math.sqrt(1 - y * y), a = i * 2.399963 + rand() * .7; return {d: unit([r * Math.cos(a), y + (rand() - .5) * .15, r * Math.sin(a)]), w: size * (.7 + .6 * rand()), h: .55 + .45 * rand()}; });
  dome(name, [28, 14, 6, 3], d => {
    // Lumps stand apart: deep folds between them. A little noise bends their outlines.
    const e = unit([d[0] + .16 * fbm3(d[0] * 3 + seed, d[1] * 3, d[2] * 3, 2), d[1] + .16 * fbm3(d[0] * 3, d[1] * 3 + seed, d[2] * 3, 2), d[2] + .16 * fbm3(d[0] * 3, d[1] * 3, d[2] * 3 + seed, 2)]);
    let sum = 0;
    for (const t of tops) { const c = Math.acos(Math.max(-1, Math.min(1, e[0] * t.d[0] + e[1] * t.d[1] + e[2] * t.d[2]))) / t.w; if (c < 1) sum += ((1 - c * c) ** .6 * t.h) ** 14; }
    const r = .7 + deep * Math.max(.15, sum ** (1 / 14)) + .22 * fbm3(d[0] * 1.2 + seed, d[1] * 1.2, d[2] * 1.2, 3) + .07 * fbm3(d[0] * 7 + seed, d[1] * 7, d[2] * 7, 2);
    return [d[0] * r, d[1] * r * (d[1] < 0 ? 1.25 : high), d[2] * r];
  }, .15);
}
porites('boulder0', 21, .84, 62, .3, .38);
porites('boulder1', 22, .7, 130, .2, .3);
porites('boulder2', 23, 1.05, 34, .4, .46);
function meander(name, seed, high) {
  dome(name, [20, 10, 5, 3], d => {
    const r = .92 + .3 * fbm3(d[0] * 1.2 + seed, d[1] * 1.2, d[2] * 1.2, 2) + .1 * Math.abs(fbm3(d[0] * 2.6 + seed, d[1] * 2.6, d[2] * 2.6, 2));
    return [d[0] * r, d[1] * r * (d[1] < 0 ? 1.2 : high), d[2] * r];
  }, .3);
}
meander('brain0', 31, .85);
meander('brain1', 36, .96);

// Montipora and Turbinaria: thin leaves around a common foot with rims that fold because they grow faster than the
// middle. shelf: 0 leaves stand like a cup, 1 they lie above each other like shelves; ruffle: how much the rims fold.
function leaves(name, seed, reach, height, count, {shelf, ruffle, arc}, sizes = [[36, 7], [24, 5], [12, 3], [6, 2]]) {
  const rand = random(seed), list = Array.from({length: count}, (_, i) => {
    const t = (i + .5) / count;
    return {a: i * 2.399963 + rand() * .7, arc: mix(arc[0], arc[1], t) * (.8 + .4 * rand()), in: mix(.02, .12, t) * reach, out: mix(.45, 1, t ** .8) * reach * (.82 + .26 * rand()), s: rand() * 50,
      rise: mix(mix(1, .4, t), .22, shelf) * height * (.8 + .4 * rand()), low: mix(.06 * rand(), .8 * (1 - t), shelf) * height, bow: mix(1, 1.7, shelf) * (.9 + .3 * rand())};
  });
  const place = (l, u, t) => {
    // Round outlines: a leaf has no corners.
    const v = -Math.cos(Math.PI * u), w = v * .5 * l.arc, edge = Math.max(0, 1 - v * v) ** .42, lobe = .88 + .5 * fbm3(w * 1.7 + l.s, l.s, 0, 2);
    const fold = w * 4.4 + l.s + 1.3 * fbm3(w * 1.2, l.s, 3, 2), wave = Math.sin(fold) * .7 + Math.sin(fold * 1.83 + 1) * .3, loose = ruffle * t * t;
    const r = l.in + (l.out - l.in) * t * lobe * edge, a = l.a + w + .12 * loose * Math.cos(fold), out = r * (1 + .1 * wave * loose);
    return [Math.cos(a) * out, l.low + l.rise * t ** l.bow * edge ** .6 + .15 * height * wave * loose + .16 * height * fbm3(Math.cos(a) * r / reach * 2.5 + l.s, Math.sin(a) * r / reach * 2.5, 1, 2) * t - .05 * (1 - t), Math.sin(a) * out];
  };
  let finest;
  sizes.forEach(([across, along], k) => {
    const position = [], index = [], share = [], normal = [];
    for (const l of list) {
      const n = across + 1, one = {position: [], index: []};
      for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) {
        one.position.push(...place(l, i / across, .04 + .96 * (j / along) ** .85));
        if (i < across && j < along) { const a = j * n + i; one.index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
      }
      const up = normals(one.position, one.index), total = one.position.length / 3;
      // The upper face looks to the middle and up. Near leaves have two faces and a rim between them.
      const sign = up.reduce((s, v, i) => i % 3 === 1 ? s + v : s, 0) < 0 ? -1 : 1, faces = k < 1 ? [1, -1] : [1], from = position.length / 3;
      for (const face of faces) for (let i = 0; i < total; i++) {
        const j = Math.floor(i / n) / along, thick = face < 0 ? .0035 * (1.5 - j) : 0;
        for (let a = 0; a < 3; a++) { position.push(one.position[i * 3 + a] - up[i * 3 + a] * sign * thick); normal.push(up[i * 3 + a] * sign * face); }
        share.push(j);
      }
      const turned = (face, [a, b, c]) => face * sign > 0 ? [a, b, c] : [a, c, b];
      faces.forEach((face, f) => { for (let i = 0; i < one.index.length; i += 3) index.push(...turned(face, one.index.slice(i, i + 3)).map(v => v + from + f * total)); });
      if (faces.length > 1) {
        const edge = [...Array.from({length: along + 1}, (_, j) => j * n), ...Array.from({length: across}, (_, i) => along * n + i + 1), ...Array.from({length: along}, (_, j) => (along - 1 - j) * n + across)];
        for (let i = 0; i + 1 < edge.length; i++) { const [a, b] = [edge[i] + from, edge[i + 1] + from]; index.push(...turned(1, [a, b, a + total]), ...turned(1, [b, b + total, a + total])); }
      }
    }
    const one = {position: new Float32Array(position), index: new Uint32Array(index), normal: new Float32Array(normal), share: new Float32Array(share.map(v => Math.max(0, Math.min(1, v))))};
    finest ??= one;
    parts[name + k] = {...one, open: crevices(one, {rays: 40, reach: .22 * reach / .4, by: finest})};
  });
}
leaves('leaf0', 51, .44, .3, 12, {shelf: 1, ruffle: .55, arc: [3.6, 2.4]});
leaves('leaf1', 52, .25, .17, 11, {shelf: .85, ruffle: .7, arc: [3.8, 2.6]});
leaves('leaf2', 53, .3, .23, 15, {shelf: .6, ruffle: .8, arc: [3.4, 2]});

pack(path.join(root, 'src/assets/models/coral.bin'), parts);
