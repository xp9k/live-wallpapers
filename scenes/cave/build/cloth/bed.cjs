'use strict';
// Lays the bed: sheet, pillows and blanket fall, are pushed about and come to rest.
// node build/cloth/bed.cjs [sheet] [pillows] [blanket]. Result: src/assets/models/cloth-bed.bin
// Axes: x from the foot end to the head end, y up, z from the near side to the far side.
const fs = require('node:fs');
const path = require('node:path');
const {Cloth, noise} = require('./solver.cjs');
const root = path.resolve(__dirname, '../..');
const work = path.join(root, '.cache/fabric');
fs.mkdirSync(work, {recursive: true});
const save = (name, cols, rows, points, extra = {}) => { fs.writeFileSync(path.join(work, name + '.json'), JSON.stringify({cols, rows, ...extra, points: Array.from(points, x => Math.round(x * 1e5) / 1e5)})); };
const load = name => JSON.parse(fs.readFileSync(path.join(work, name + '.json')));
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Measures of the frame in src/modules/bed.js.
const mattress = {min: [.118, .31, .070], max: [2.316, .60, 1.536], round: .045};
const frame = [
  {min: [.014, .22, .08], max: [.062, .722, 1.524], round: .005},
  {min: [2.331, .22, .08], max: [2.42, 1.3, 1.524], round: .005},
  {min: [0, 0, 0], max: [.086, .772, .086], round: .007},
  {min: [0, 0, 1.520], max: [.086, .772, 1.606], round: .007},
  {min: [2.309, 0, 0], max: [2.395, 1.26, .086], round: .007}];
const rails = [{min: [.05, .222, .017], max: [2.335, .425, .056], round: .005}, {min: [.05, .222, 1.550], max: [2.335, .425, 1.589], round: .005}];

function sheet() {
  const step = .0115, x0 = 1.24, cols = 99, z0 = -.205, rows = 169, n = noise(3), H = .003;
  const c = new Cloth(cols * rows), at = (a, b) => b * cols + a;
  c.margin = H; c.friction = .35;
  c.boxes = [mattress, ...rails];
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const i = at(k, r) * 3, z = z0 + r * step;
    c.p[i] = x0 + k * step; c.p[i + 1] = .625 + .004 * n(k / 9, r / 9); c.p[i + 2] = z;
    // Tucked between mattress and rail.
    if (r < 4 || r > rows - 5) c.w[at(k, r)] = 0;
  }
  // Starts already bent round the edge of the mattress.
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const i = at(k, r) * 3, z = c.p[i + 2];
    if (z < .07) { c.p[i + 1] = .61 - (.07 - z); c.p[i + 2] = .063; }
    if (z > 1.536) { c.p[i + 1] = .61 - (z - 1.536); c.p[i + 2] = 1.543; }
    if (c.p[i] > 2.316) { c.p[i + 1] -= c.p[i] - 2.316; c.p[i] = 2.323; }
  }
  c.weave(cols, rows, at, step, step, {bending: 5e-5, shear: 5e-6, grow: (k, r) => 1.016 + .025 * n(k / 12, r / 12, 2)});
  c.freeze();
  const low = Array.from({length: cols}, (_, k) => .5 + .5 * n(k / 11, 7.7));
  for (let s = 0; s < 1600; s++) {
    // The tuck is pulled unevenly, which draws slanting folds down the side.
    const pull = smooth(0, 500, s) * .030;
    for (let k = 0; k < cols; k++) for (let r = 0; r < 4; r++) { const i = at(k, r) * 3; if (s === 0) continue; c.p[i + 1] -= (pull - smooth(0, 500, s - 1) * .030) * low[k]; }
    c.step(1 / 480, {damping: s < 1100 ? 2 : 12});
  }
  save('sheet', cols, rows, c.p, {step});
}
// Two layers sewn along the border and filled.
function pillow(name, {size, place, seed, fill, statics, grow = .03, bending, step = .0088, pushes = [], stops = [], friction = .6, held = false}) {
  const cols = 2 * Math.round(size[0] / step / 2) + 1, rows = 2 * Math.round(size[1] / step / 2) + 1, n = noise(seed);
  const border = (k, r) => k === 0 || r === 0 || k === cols - 1 || r === rows - 1;
  const lower = new Int32Array(cols * rows);
  let count = cols * rows;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) lower[r * cols + k] = border(k, r) ? r * cols + k : count++;
  const c = new Cloth(count), top = (k, r) => r * cols + k, under = (k, r) => lower[r * cols + k];
  c.margin = .003; c.friction = friction;
  c.boxes = [mattress, frame[1], ...stops];
  if (statics) c.obstacles(statics, .012);
  // Real cases are cut with softly pulled-in sides.
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const u = k / (cols - 1) - .5, v = r / (rows - 1) - .5, d = Math.min(.5 - Math.abs(u), .5 - Math.abs(v));
    for (const [i, g] of [[top(k, r), 1], [under(k, r), -1]]) {
      const q = place(u * size[0], v * size[1], g * .06 * Math.sqrt(Math.min(1, d * 5)) + .001 * n(k / 5, r / 5 + g * 9));
      c.p.set(q, 3 * i);
    }
  }
  if (held) for (let k = Math.round(cols * .08); k < cols * .92; k++) c.w[top(k, 0)] = 0;
  if (held) for (let k = Math.round(cols * .1); k < cols * .9; k++) c.w[top(k, rows - 1)] = 0;
  for (const [at, o] of [[top, 0], [under, 50]]) c.weave(cols, rows, at, step, step, {bending, shear: 3e-6, grow: (k, r) => 1 + grow * (.6 + n(k / 15 + o, r / 15, 2)) * smooth(0, 7, Math.min(k, r, cols - 1 - k, rows - 1 - r))});
  c.freeze();
  const faces = [];
  for (let r = 0; r + 1 < rows; r++) for (let k = 0; k + 1 < cols; k++) {
    faces.push(top(k, r), top(k + 1, r), top(k + 1, r + 1), top(k, r), top(k + 1, r + 1), top(k, r + 1));
    faces.push(under(k, r), under(k + 1, r + 1), under(k + 1, r), under(k, r), under(k, r + 1), under(k + 1, r + 1));
  }
  const N = new Float64Array(count * 3), goal = fill * size[0] * size[1] * Math.min(...size);
  let sign = 0;
  for (let s = 0; s < 2600; s++) {
    N.fill(0);
    let V = 0;
    const p = c.p;
    for (let f = 0; f < faces.length; f += 3) {
      const a = faces[f] * 3, b = faces[f + 1] * 3, d = faces[f + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[d] - p[a], vy = p[d + 1] - p[a + 1], vz = p[d + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      V += (p[a] * x + p[a + 1] * y + p[a + 2] * z) / 6;
      for (const i of [a, b, d]) { N[i] += x; N[i + 1] += y; N[i + 2] += z; }
    }
    sign ||= Math.sign(V);
    V *= sign;
    const P = Math.max(-150, Math.min(420, 2600 * (goal / V - 1))) / (step * step * 6) * sign * smooth(0, 300, s);
    c.step(1 / 480, {damping: s < 1900 ? 1.5 : 14, force: (v, dt) => {
      for (let i = 0; i < 3 * count; i++) v[i] += N[i] * P * dt;
      for (const {from, to, at, radius, speed} of pushes) if (s > from && s < to) for (let i = 0; i < count; i++) {
        const a = 3 * i, d = Math.hypot(p[a] - at[0], p[a + 1] - at[1], p[a + 2] - at[2]);
        if (d < radius) for (let o = 0; o < 3; o++) v[a + o] += speed[o] * (1 - d / radius) * dt;
      }
    }});
  }
  const flat = new Float64Array(cols * rows * 6);
  for (let g = 0; g < 2; g++) for (let i = 0; i < cols * rows; i++) for (let o = 0; o < 3; o++) flat[(g * cols * rows + i) * 3 + o] = c.p[(g ? lower[i] : i) * 3 + o];
  save(name, cols, rows, flat, {layers: 2, step});
  let min = [9, 9, 9], max = [-9, -9, -9];
  for (let i = 0; i < flat.length; i++) { min[i % 3] = Math.min(min[i % 3], flat[i]); max[i % 3] = Math.max(max[i % 3], flat[i]); }
  console.log(name, cols, rows, 'box', min.map(x => x.toFixed(2)), max.map(x => x.toFixed(2)));
  return flat;
}
// Turns a flat pillow (u along the bed's width, v towards the head end) up by an angle about its lower edge.
const leaning = ({x, y, z, lean, turn = 0, roll = 0, height}) => (u, v, w) => {
  const c = Math.cos(roll), s = Math.sin(roll);
  [u, v] = [u * c - v * s, u * s + v * c];
  v += height / 2;
  let a = v * Math.cos(lean) - w * Math.sin(lean), b = v * Math.sin(lean) + w * Math.cos(lean), t = u;
  [a, t] = [a * Math.cos(turn) - t * Math.sin(turn), a * Math.sin(turn) + t * Math.cos(turn)];
  return [x + a, y + b, z + t];
};
function pillows() {
  const front = {min: [1.2, .59, 0], max: [1.95, .69, 1.55], round: .02};
  const near = pillow('pillow-near', {size: [.68, .43], seed: 11, fill: .19, bending: 8e-5, grow: .045, stops: [front],
    place: leaning({x: 1.995, y: .66, z: .43, lean: .78, turn: .02, height: .43}),
    pushes: [{from: 900, to: 1050, at: [2.03, .85, .54], radius: .16, speed: [10, -60, 0]}]});
  const far = pillow('pillow-far', {size: [.68, .43], seed: 12, fill: .19, bending: 8e-5, grow: .045, stops: [front],
    place: leaning({x: 1.995, y: .66, z: 1.13, lean: .78, turn: -.02, height: .43})});
  const both = new Float64Array(near.length + far.length);
  both.set(near); both.set(far, near.length);
  pillow('pillow-plaid', {size: [.74, .46], seed: 13, fill: .155, bending: 3e-5, grow: .03, friction: 1.3, statics: both,
    // Its foot is held where the turned blanket carries it, its top where it leans on the others.
    held: true,
    place: (u, v, w) => leaning({x: 1.905, y: .668, z: .795, lean: .58, turn: .17, height: .375})(u, v * .375 / .46, w)});
}
function blanket() {
  const step = .0125, cols = 173, rows = 167, H = .013, n = noise(21), z0 = -.205, foot = .10;
  const c = new Cloth(cols * rows), at = (k, r) => r * cols + k;
  c.margin = H; c.friction = .9;
  // A soft filling: the top swells and rolls over the edge in a wide curve.
  const filling = {min: [.118, .31, .038], max: [1.67, .628, 1.545], round: .095};
  c.boxes = [mattress, filling, frame[0], ...frame.slice(2, 4), ...rails];
  const statics = [...load('pillow-near').points, ...load('pillow-far').points, ...load('pillow-plaid').points];
  c.obstacles(Float64Array.from(statics), .006);
  // The crease of the turned-back end runs a little askew.
  const crease = r => 1.665 + foot + .05 * smooth(0, rows - 1, r) + .012 * n(r / 30, 1.5);
  const gap = .036, bow = gap * Math.PI / 2;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    // It lies a little askew: deeper at the foot than at the head.
    const s = k * step, z = z0 + r * step - .055 * (1 - k / cols), e = crease(r);
    // Slack along the hanging side starts as wide waves, which become its folds.
    let x, y = .660 + .003 * n(k / 8, r / 8) + .016 * smooth(30, 12, r) * Math.sin(k * step * 27 + 2.2 * n(k / 24, 5.5));
    if (s < foot) { x = .098; y -= foot - s; }
    else if (s < e) x = .098 + s - foot;
    else if (s < e + bow) { const a = (s - e) / bow * Math.PI; x = .098 + e - foot + gap / 2 * Math.sin(a); y += gap / 2 * (1 - Math.cos(a)); }
    else { x = .098 + e - foot - (s - e - bow); y += gap; }
    c.p.set([x, y, z], 3 * at(k, r));
  }
  // The rest shape is larger than the bed in soft patches: that slack becomes folds. The turned
  // part is creased more finely than the body.
  c.weave(cols, rows, at, step, step, {bending: 5e-5, shear: 1e-5, pressed: (k, r) => Math.abs(k * step - crease(r) - bow / 2) < .045, grow: (k, r) => {
    const turned = smooth(0, 8, k - crease(r) / step);
    return 1.033 + .036 * n(k / 17, r / 21, 2) + .075 * smooth(34, 10, r) * (1 + .6 * n(k / 16, 3.3, 1)) + turned * (.035 + .07 * n(k / 6 + 9, r / 5, 2));
  }});
  c.freeze();
  c.thickness(2 * H + .001, (i, j) => Math.abs(i % cols - j % cols) <= 2 && Math.abs((i / cols | 0) - (j / cols | 0)) <= 2);
  // Hands push the cloth into ridges that friction then keeps.
  const hands = [
    {from: 700, to: 960, at: [.97, .62, .78], radius: .20, speed: [9, 26, 6]},
    {from: 800, to: 1060, at: [1.25, .62, 1.05], radius: .18, speed: [-12, 26, -9]},
    {from: 750, to: 960, at: [.55, .62, .45], radius: .16, speed: [10, 24, 9]},
    {from: 900, to: 1100, at: [.35, .62, 1.10], radius: .17, speed: [9, 24, -7]},
    {from: 900, to: 1100, at: [1.15, .62, .25], radius: .15, speed: [-9, 24, 6]}];
  const home = c.p.slice();
  for (let s = 0; s < 3000; s++) {
    c.step(1 / 480, {damping: s < 300 ? 8 : s < 2300 ? 1.5 : 10, force: (v, dt) => {
      // The weight of thick wool holds the lying part near its place.
      if (s < 2600) for (let r = 32; r < rows - 32; r++) for (let k = 14; k < cols; k++) for (const o of [0, 2]) { const a = 3 * at(k, r) + o; v[a] = v[a] * .97 + (home[a] - c.p[a]) * 500 * dt; }
      for (const {from, to, at: h, radius, speed} of hands) if (s > from && s < to) for (let i = 0; i < c.n; i++) {
        const a = 3 * i, d = Math.hypot(c.p[a] - h[0], c.p[a + 1] - h[1], c.p[a + 2] - h[2]);
        if (d < radius) for (let o = 0; o < 3; o++) v[a + o] += speed[o] * (1 - d / radius) * dt;
      }
    }});
    if (s % 500 === 0) console.log('blanket', s);
  }
  // Traces of single touching particles are smoothed away.
  const p = c.p;
  for (let t = 0; t < 6; t++) {
    const o = p.slice(), g = t % 2 ? -.33 : .32;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) for (let a = 0; a < 3; a++) {
      let s = 0, m = 0;
      if (k && k < cols - 1) { s += o[3 * at(k - 1, r) + a] + o[3 * at(k + 1, r) + a]; m += 2; }
      if (r && r < rows - 1) { s += o[3 * at(k, r - 1) + a] + o[3 * at(k, r + 1) + a]; m += 2; }
      if (m) p[3 * at(k, r) + a] += g * (s / m - o[3 * at(k, r) + a]);
    }
  }
  save('blanket-raw', cols, rows, p, {step, half: H, foot});
  finish();
}
// Hands smooth the top, the turned end is cut shorter and slanted and gets small creases.
function finish() {
  const {cols, rows, points: p, ...rest} = load('blanket-raw'), at = (k, r) => 3 * (r * cols + k), n = noise(77);
  const bow = r => (1.665 + rest.foot + .05 * smooth(0, rows - 1, r) + .012 * noise(21)(r / 30, 1.5)) / rest.step;
  const soft = p.slice();
  for (let t = 0; t < 70; t++) {
    const o = soft.slice();
    for (let r = 1; r < rows - 1; r++) for (let k = 1; k < cols - 1; k++) for (let a = 0; a < 3; a++)
      soft[at(k, r) + a] = o[at(k, r) + a] * .5 + (o[at(k - 1, r) + a] + o[at(k + 1, r) + a] + o[at(k, r - 1) + a] + o[at(k, r + 1) + a]) * .125;
  }
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const w = .85 * smooth(30, 46, r) * smooth(rows - 24, rows - 40, r) * smooth(12, 26, k) * smooth(bow(r) - 4, bow(r) - 14, k);
    for (let a = 0; a < 3; a++) p[at(k, r) + a] += (soft[at(k, r) + a] - p[at(k, r) + a]) * w;
  }
  const o = p.slice(), R = 44;
  for (let k = 0; k < cols; k++) {
    const u = k - bow(0) - 4;
    if (u <= 0) continue;
    const cut = 2.2 * smooth(0, 4, u) + 4.3 * smooth(4, cols - 1 - bow(0) - 4, u);
    for (let r = 0; r < R; r++) {
      const q = cut + r * (R - cut) / R, i = Math.floor(q), f = q - i;
      for (let a = 0; a < 3; a++) p[at(k, r) + a] = o[at(k, i) + a] * (1 - f) + o[at(k, i + 1) + a] * f;
    }
  }
  const q = p.slice();
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const u = k - bow(r) - 5, w = smooth(0, 6, u);
    if (!w) continue;
    const e = (i, j, a) => q[i + a] - q[j + a], k0 = at(Math.max(0, k - 1), r), k1 = at(Math.min(cols - 1, k + 1), r), r0 = at(k, Math.max(0, r - 1)), r1 = at(k, Math.min(rows - 1, r + 1));
    let N = [e(k1, k0, 1) * e(r1, r0, 2) - e(k1, k0, 2) * e(r1, r0, 1), e(k1, k0, 2) * e(r1, r0, 0) - e(k1, k0, 0) * e(r1, r0, 2), e(k1, k0, 0) * e(r1, r0, 1) - e(k1, k0, 1) * e(r1, r0, 0)];
    const l = Math.hypot(...N) * Math.sign(N[1] + (r < rows / 2 ? -N[2] : N[2])) || 1;
    // Sharp folds: ridges where a slanting noise crosses zero.
    const fold = (1 - Math.min(1, 2.6 * Math.abs(n((k + r * .5) / 9, r / 15, 2)))) * .007 + (1 - Math.min(1, 2.6 * Math.abs(n(k / 6 + 40, (r - k * .6) / 8, 2)))) * .004;
    for (let a = 0; a < 3; a++) p[at(k, r) + a] += N[a] / l * fold * w;
  }
  save('blanket', cols, rows, p, rest);
}
// Cases keep pointed corners that the filling does not reach.
function corners(g) {
  const {cols, rows, points: p} = g, m = cols * rows, mid = [0, 1, 2].map(a => { let s = 0; for (let i = 0; i < 2 * m; i++) s += p[3 * i + a]; return s / 2 / m; });
  for (const [ck, cr] of [[0, 0], [cols - 1, 0], [0, rows - 1], [cols - 1, rows - 1]]) {
    const c = 3 * (cr * cols + ck), d = mid.map((x, a) => p[c + a] - x), l = Math.hypot(...d);
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const w = smooth(11, 0, Math.hypot(k - ck, r - cr));
      if (w) for (const g of [0, m]) for (const a of [0, 2]) p[3 * (g + r * cols + k) + a] += d[a] / l * .020 * w;
    }
  }
}
// All grids in one file: a table of numbers, then positions in 1/16384 m as 16-bit integers.
function pack() {
  const names = ['blanket', 'sheet', 'pillow-near', 'pillow-far', 'pillow-plaid'], table = [], parts = [];
  for (const name of names) {
    const g = load(name), layers = g.layers || 1;
    if (name === 'pillow-near' || name === 'pillow-far') corners(g);
    table.push(g.cols, g.rows, layers);
    // Differences to the previous point pack better, the page is compressed in the packages.
    parts.push(Int16Array.from(g.points, x => Math.round(x * 12000)));
  }
  const size = parts.reduce((s, a) => s + a.length, 0), out = new Int16Array(table.length + size);
  out.set(table);
  let o = table.length;
  for (const a of parts) { out.set(a, o); o += a.length; }
  const file = path.join(root, 'src/assets/models/cloth-bed.bin');
  fs.writeFileSync(file, Buffer.from(out.buffer));
  console.log(file, out.byteLength);
}
const jobs = {sheet, pillows, blanket, finish}, wanted = process.argv.slice(2).filter(a => jobs[a]);
for (const k of wanted.length ? wanted : ['sheet', 'pillows', 'blanket']) { console.time(k); jobs[k](); console.timeEnd(k); }
pack();
