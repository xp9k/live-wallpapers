'use strict';
// What lies and lives on the bottom: broken coral, shells, sea urchins, starfish, giant clams, a sea cucumber.
// node build/models/ground-life.cjs writes src/assets/models/ground-life.bin, read by src/modules/ground-life.js.
// Every point has skin: light in the crevices, what it is made of (see ground.life.frag), two places on the body.
const path = require('node:path');
const {fbm, noise, random, smooth, mix} = require('../../src/modules/noise.js');
const {normals, crevices, pack} = require('./pack.cjs');
const parts = {rubble: 0, shell: 1, body: 2, spine: 3, blue: 4, orange: 5, valve: 6, mantle: 7, cucumber: 8};
const TAU = Math.PI * 2;

const fresh = () => ({position: [], index: [], skin: []});
// A sheet of points: at(u, v) gives [x, y, z, a, b]. round: the last column meets the first one.
function sheet(mesh, part, columns, rows, at, {round = false, turn = false} = {}) {
  const from = mesh.position.length / 3, wide = round ? columns : columns + 1;
  for (let j = 0; j <= rows; j++) for (let i = 0; i < wide; i++) {
    const [x, y, z, a = i / columns, b = j / rows] = at(i / columns, j / rows);
    mesh.position.push(x, y, z); mesh.skin.push(1, parts[part] / 255, a, b);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
    const a = from + j * wide + i, b = from + j * wide + (i + 1) % wide, c = a + wide, d = b + wide;
    mesh.index.push(...(turn ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
  }
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
// A tube along a path: line(t) gives a place, girth(t, a) its radius. Both ends are closed by a small radius.
function tube(mesh, part, sides, rows, line, girth, spread = t => t) {
  let side = [1, 0, 0];
  const rings = Array.from({length: rows + 1}, (_, j) => {
    const t = spread(j / rows), p = line(t), way = unit(line(Math.min(1, t + .01)).map((v, k) => v - line(Math.max(0, t - .01))[k]));
    const up = unit(cross(way, Math.abs(way[1]) > .9 ? [1, 0, 0] : [0, 1, 0]));
    side = up;
    return {t, p, side, up: cross(side, way)};
  });
  sheet(mesh, part, sides, rows, (u, v) => {
    const {t, p, side, up} = rings[Math.round(v * rows)], a = u * TAU, r = girth(t, a);
    return [0, 1, 2].map(k => p[k] + r * (Math.cos(a) * side[k] + Math.sin(a) * up[k])).concat(u, t);
  }, {round: true});
}
// A ball that a function pushes in and out.
function ball(mesh, part, sides, rows, at) {
  sheet(mesh, part, sides, rows, (u, v) => { const a = u * TAU, h = Math.cos(v * Math.PI), r = Math.sin(v * Math.PI); return at(r * Math.cos(a), h, -r * Math.sin(a), u, v); }, {round: true});
}
const rough = (x, y, z, f, seed) => fbm(x * f + seed + z * f * .7, y * f - z * f * .8 + seed * 1.7, 3);
function finish(mesh, reach, rays = 40) {
  mesh.normal = normals(mesh.position, mesh.index);
  const shade = crevices(mesh, {rays, reach});
  shade.forEach((v, i) => { mesh.skin[i * 4] = v; });
  return mesh;
}
const rand = random(5), models = {};

// Broken branches of staghorn, a metre long here: they are made smaller when they are laid out.
for (const [name, fork] of [['stick', 0], ['fork', 1]]) {
  const mesh = fresh(), bend = .12, seed = fork * 9 + 3;
  const main = t => [t - .5, bend * Math.sin(t * 3) + .03 * noise(t * 5, seed), .1 * noise(t * 2.2, seed + 4)];
  const girth = (r0, r1, k) => (t, a) => mix(r0, r1, t) * (1 + .22 * noise(t * 9 + k, a * 1.3) + .1 * noise(t * 23, a * 3 + k)) * Math.min(1, 12 * t + .3) * Math.min(1, 12 * (1 - t) + .22);
  const ends = t => .5 - .5 * Math.cos(Math.PI * (t * .7 + .15)) / Math.cos(Math.PI * .15);
  tube(mesh, 'rubble', 7, 9, main, girth(.115, .085, 1), ends);
  tube(mesh, 'rubble', 6, 5, t => main(.42 + .1 * t).map((v, k) => v + t * [.1, .12, .3 + fork * .16][k]), girth(.08, .055, 5), ends);
  if (fork) tube(mesh, 'rubble', 6, 5, t => main(.72).map((v, k) => v + t * [.2, .16, -.3][k]), girth(.07, .05, 8), ends);
  models[name] = finish(mesh, .4);
}
// Worn lumps and flat pieces of plates, radius 1.
for (const [name, tall, edge, seed] of [['lump', .75, .5, 1], ['stone', .62, .65, 7], ['shard', .17, .75, 4]]) {
  const mesh = fresh();
  ball(mesh, 'rubble', 11, 8, (x, y, z, u, v) => {
    const k = 1 + edge * rough(x, y, z, 1.4, seed * 3.1) + .16 * rough(x, y, z, 4.5, seed), flat = tall < .3 ? Math.sign(y) * Math.abs(y) ** .45 : y;
    return [x * k, flat * tall * (tall < .3 ? 1 + .5 * noise(x * 2, z * 2) : k), z * k * .82, u, v];
  });
  models[name] = finish(mesh, .9);
}
{
  // A cone shell on its side, and half of a cockle with ribs. Radius 1.
  const cone = fresh();
  tube(cone, 'shell', 12, 11, t => [t * 2.2 - 1.1, 0, 0], (t, a) => {
    const spire = t < .3 ? .72 * (t / .3) ** .8 : .72 * (1 - ((t - .3) / .7) ** 1.25 * .78);
    return Math.max(.03, spire * (1 + .07 * Math.sin((t * 34 - a) * (t < .32 ? 1 : 0)) + (t > .3 ? .05 * Math.cos(a - .6) : 0)));
  });
  models.cone = finish(cone, 1);
  const cockle = fresh();
  sheet(cockle, 'shell', 24, 7, (u, v) => {
    const a = (u - .5) * 3.6, r = v * (1 + .05 * Math.cos(u * 24 * Math.PI) * v), dome = Math.sqrt(Math.max(0, 1 - v * v));
    return [Math.sin(a) * r, .5 * (dome + .05 * Math.cos(u * 24 * Math.PI) * v) + .02, -Math.cos(a) * r + .2, u, v];
  }, {turn: true});
  models.cockle = finish(cockle, 1);
}
{
  // A long-spined urchin, radius of the body 1. Spines are longer above, some lean.
  const mesh = fresh(), count = 170;
  ball(mesh, 'body', 14, 9, (x, y, z, u, v) => { const k = 1 + .05 * Math.cos(u * TAU * 5); return [x * k, y * .72, z * k, u, v]; });
  for (let i = 0; i < count; i++) {
    const h = 1 - 1.45 * (i + .5) / count, a = i * 2.39996 + .2 * rand(), r = Math.sqrt(1 - h * h);
    const way = unit([r * Math.cos(a) + .3 * (rand() - .5), h * .9 + .12 + .25 * (rand() - .5), r * Math.sin(a) + .3 * (rand() - .5)]);
    const root = [r * Math.cos(a) * .95, h * .68, r * Math.sin(a) * .95], long = mix(2.2, 4.6, rand() ** .7) * (h < 0 ? .65 : 1), bend = [rand() - .5, rand() - .5, rand() - .5].map(v => v * .12 * long);
    const side = unit(cross(way, Math.abs(way[1]) > .8 ? [1, 0, 0] : [0, 1, 0])), up = cross(side, way), from = mesh.position.length / 3;
    for (const [t, w] of [[0, .055], [.5, .034]]) for (let k = 0; k < 3; k++) {
      const b = k * TAU / 3;
      for (let q = 0; q < 3; q++) mesh.position.push(root[q] + way[q] * long * t + bend[q] * t * t + w * (Math.cos(b) * side[q] + Math.sin(b) * up[q]));
      mesh.skin.push(1, parts.spine / 255, t, rand());
    }
    for (let q = 0; q < 3; q++) mesh.position.push(root[q] + way[q] * long + bend[q]);
    mesh.skin.push(1, parts.spine / 255, 1, 0);
    for (let k = 0; k < 3; k++) { const a = from + k, b = from + (k + 1) % 3; mesh.index.push(a, a + 3, b, b, a + 3, b + 3, a + 3, from + 6, b + 3); }
  }
  models.urchin = finish(mesh, 1.6, 32);
}
// Starfish, length of an arm 1: thin round arms of the blue one, wide ones of the orange one.
for (const [name, part, thick, tip, wave] of [['blue', 'blue', .115, .8, .34], ['orange', 'orange', .19, .38, .2]]) {
  const mesh = fresh();
  for (let k = 0; k < 5; k++) {
    const a = k * TAU / 5 + .12 * (rand() - .5), long = .92 + .16 * rand(), bend = wave * (rand() - .5) * 2, r = t => thick * mix(1.25, tip, t ** .8) * Math.sqrt(Math.max(.02, 1 - Math.max(0, (t - .86) / .14) ** 2));
    tube(mesh, part, 9, 16, t => { const b = a + bend * t * t; return [Math.cos(b) * long * t, r(t) * .55 + .01, Math.sin(b) * long * t]; }, (t, b) => r(t) * (Math.sin(b) < 0 ? .8 : 1) * (1 + .05 * noise(t * 30, b * 3)));
  }
  ball(mesh, part, 12, 6, (x, y, z, u, v) => [x * thick * 1.8, thick * (.85 + y * 1.16), z * thick * 1.8, u, .06 * v]);
  models[name] = finish(mesh, .3);
}
{
  // A giant clam, length 1: two thick folded shells and the mantle that hangs over their edge.
  const mesh = fresh(), folds = 4.5;
  const lip = u => { const x = Math.cos(Math.PI * u), body = Math.sin(Math.PI * u) ** .62, fold = Math.cos((u - .5) * TAU * folds); return {x: .5 * x * (1 + .04 * fold), out: body * (.17 + .055 * fold), y: (.36 + .085 * fold) * (.35 + .65 * body)}; };
  for (const side of [1, -1]) sheet(mesh, 'valve', 64, 13, (u, v) => {
    // v: from the keel up to the edge and over it to the inner side.
    const {x, out, y} = lip(u), t = Math.min(1, v / .8), inner = Math.max(0, (v - .8) / .2), scale = 1 + .035 * Math.abs(Math.sin(t * 17)) * t;
    const belly = Math.sin(t * 1.9) / Math.sin(1.9) * .35 + .65 * t;
    return [x * mix(.55, 1, t ** .7), y * t - inner * .07, side * (out * belly * scale * 1.12 + .012 - inner * .035), u, t - inner * .4];
  }, {turn: side > 0});
  sheet(mesh, 'mantle', 72, 22, (u, v) => {
    const w = v * 2 - 1, k = Math.abs(w), {x, out, y} = lip(mix(.02, .98, u)), frill = smooth(.55, 1, k), wave = Math.sin(u * 61 + w * 3) * .5 + Math.sin(u * 37 - 1) * .5;
    // Thick folds lie along the middle, the slit between them goes down.
    const slit = Math.exp(-(((w - .04) / .13) ** 2)) * smooth(.06, .25, u) * smooth(.97, .8, u);
    return [x * mix(.95, 1.03, frill), y * .86 + .045 * Math.sin(Math.min(1, k * 1.15) * Math.PI) - .1 * slit + frill * (.035 + .02 * wave) - .075 * smooth(.86, 1, k), w * (out * 1.12 + .035) + Math.sign(w) * frill * .014 * wave, u, v];
  });
  models.clam = finish(mesh, .16);
}
{
  // A sea cucumber, length 1, lying in a soft bend.
  const mesh = fresh();
  tube(mesh, 'cucumber', 18, 34, t => [t - .5, .1, .09 * Math.sin(t * 4.2 + .4)], (t, a) => {
    const end = Math.sqrt(Math.max(.004, 1 - Math.abs(t * 2 - 1) ** 5)) * (1 - .22 * Math.abs(t - .45));
    return .118 * end * (Math.sin(a) < 0 ? .84 : 1) * (1 + .035 * noise(t * 44, a * 5) + .05 * noise(t * 8, a * 1.5) + .02 * Math.sin(t * 60));
  });
  models.cucumber = finish(mesh, .2);
}
pack(path.join(__dirname, '../../src/assets/models/ground-life.bin'), Object.fromEntries(Object.entries(models).map(([name, m]) => [name, {position: Float32Array.from(m.position), index: m.index, normal: m.normal, skin: m.skin}])));
