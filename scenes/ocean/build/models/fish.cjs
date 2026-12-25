'use strict';
// Makes the fish: meshes in three grades of detail (src/assets/models/fish.bin), what the page has to know
// about every species (src/assets/models/fish.json) and their skins as raw pictures in .cache/fish, which
// build/textures/fish.py packs into src/assets/textures. node build/models/fish.cjs [species...] paints only
// these again. Then: python build/textures/fish.py
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const {normals, pack} = require('./pack.cjs');
const {species, clamp, step, mix, times, band} = require('./fish-species.cjs');
const names = Object.keys(species), rad = Math.PI / 180;

// A smooth curve through points [t, value...] that never swings beyond them.
function curve(points, column) {
  const n = points.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((points[i + 1][column] - points[i][column]) / (points[i + 1][0] - points[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return t => {
    let i = 0;
    while (i < n - 2 && t > points[i + 1][0]) i++;
    const h = points[i + 1][0] - points[i][0], u = clamp((t - points[i][0]) / h), v = 1 - u;
    return (1 + 2 * u) * v * v * points[i][column] + u * u * (3 - 2 * u) * points[i + 1][column] + u * v * v * h * m[i] - u * u * v * h * m[i + 1];
  };
}
// The whole anatomy of a species as functions. x runs from the snout (.5) to the end of the tail stalk (-.5).
function anatomy(one) {
  const [high, deep, thick] = [1, 2, 3].map(column => curve(one.body, column)), end = one.blunt ?? .014;
  // The snout is a small dome, not a cut pipe.
  const dome = t => t >= end ? 1 : Math.sqrt(1 - (1 - Math.max(0, t) / end) ** 2 * .985), middle_ = high(0) + deep(0);
  const top = t => middle_ / 2 + (high(t) - middle_ / 2) * dome(t), low = t => middle_ / 2 + (deep(t) - middle_ / 2) * dome(t), wide = t => thick(t) * dome(t);
  // A point of the skin on the right side at a height y.
  function skin(t, y) {
    const middle = (top(t) + low(t)) / 2, h = (top(t) - low(t)) / 2, s = clamp((y - middle) / h, -1, 1);
    return wide(t) * Math.sqrt(1 - s * s) ** one.round;
  }
  // A point of the dorsal (side 1) or anal fin (side -1): tau along the base, along from the base to the rim.
  function sail(fin, side) {
    const length = curve(fin.rays, 1), lean = curve(fin.rays, 2);
    return (tau, along) => {
      const t = fin.from + (fin.to - fin.from) * tau, base = (side > 0 ? top(t) : low(t)) - side * .014;
      const l = length(tau) * along + .014, a = (lean(tau) - (fin.curl ?? 0) * along * .5) * rad;
      return [.5 - t - Math.cos(a) * l, base + side * Math.sin(a) * l];
    };
  }
  const dorsal = sail(one.dorsal, 1), anal = sail(one.anal, -1), {spread, middle, lobe, power} = one.tail, root = [top(1), low(1)];
  const tail = (across, along) => {
    const l = (middle + (lobe - middle) * Math.abs(across) ** power) * along, a = across * spread * rad;
    const y = root[1] + (root[0] - root[1]) * (across * .5 + .5) * .96;
    // The rays leave the stalk nearly straight and then spread.
    return [-.488 - Math.cos(a) * l, y + Math.sin(a) * l * (.55 + .45 * along) * 1.18];
  };
  return {top, low, wide, skin, dorsal, anal, tail};
}
// Lowest corner and size of the side view that the skin is painted on.
function frame(form) {
  let [l, r, b, t] = [1, -1, 1, -1];
  const see = ([x, y]) => { l = Math.min(l, x); r = Math.max(r, x); b = Math.min(b, y); t = Math.max(t, y); };
  for (let i = 0; i <= 60; i++) {
    see([.5 - i / 60, form.top(i / 60)]); see([.5 - i / 60, form.low(i / 60)]);
    for (let k = 0; k <= 8; k++) { see(form.dorsal(i / 60, k / 8)); see(form.anal(i / 60, k / 8)); see(form.tail(i / 30 - 1, k / 8)); }
  }
  return {low: [l - .012, b - .012], size: [r - l + .024, t - b + .024]};
}

// What a point belongs to, eight steps of a byte: body, dorsal and anal fin, tail, pectoral, pelvic, eye.
const kinds = {body: 0, sail: 1, tail: 2, pectoral: 3, pelvic: 4, eye: 5};
function mesh(one, form, grade) {
  const position = [], normal = [], index = [], fin = [];
  const [rings, around, sails, high, fans] = [[52, 26, 26, 6, 13], [22, 14, 12, 3, 7], [9, 6, 5, 1, 3]][grade];
  const put = (x, y, z, n, kind, along = 0, across = 0) => { position.push(x, y, z); normal.push(...n); fin.push(kind / 7, along, across); return position.length / 3 - 1; };
  // The body: rings closer together at the head.
  const first = put(.5 + .0004, (form.top(0) + form.low(0)) / 2, 0, [1, 0, 0], 0);
  for (let j = 0; j <= rings; j++) {
    const t = (j / rings) ** 1.7, top = form.top(t), low = form.low(t), w = form.wide(t);
    for (let i = 0; i < around; i++) {
      const a = i / around * 2 * Math.PI, c = Math.cos(a);
      put(.5 - t, (top + low) / 2 + (top - low) / 2 * Math.sin(a), w * Math.sign(c) * Math.abs(c) ** one.round, [0, 0, 1], 0, 0, 0);
    }
  }
  for (let i = 0; i < around; i++) {
    const n = (i + 1) % around;
    index.push(first, 1 + n, 1 + i);
    for (let j = 0; j < rings; j++) { const a = 1 + j * around, b = a + around; index.push(a + i, a + n, b + i, a + n, b + n, b + i); }
  }
  const smooth = normals(Float32Array.from(position), index);
  for (let i = 0; i < smooth.length; i++) normal[i] = smooth[i];
  // Fins are single sheets, a grid of rays (n) by lengths (m).
  function sheet(n, m, at, facing, kind) {
    const from = position.length / 3;
    for (let i = 0; i <= n; i++) for (let k = 0; k <= m; k++) put(...at(i / n, k / m), facing, kind, k / m, i / n);
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = from + i * (m + 1) + k, b = a + m + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const flat = place => (u, k) => [...place(u, k), 0], peak = one.dorsal.peak;
  // More points in front, or around the one long ray.
  const at = u => !peak ? u ** 1.25 : u < .42 ? peak * (1 - (1 - u / .42) ** 1.7) : peak + (1 - peak) * ((u - .42) / .58) ** 1.9;
  sheet(sails, high, flat((u, k) => form.dorsal(at(u), k)), [0, 0, 1], kinds.sail);
  sheet(Math.max(4, sails >> 1), high, flat(form.anal), [0, 0, 1], kinds.sail);
  sheet(grade === 2 ? 4 : fans + 5, high, flat((u, k) => form.tail(u * 2 - 1, k)), [0, 0, 1], kinds.tail);
  if (grade < 2) for (const side of [1, -1]) {
    const {at, turn} = arm(one, form);
    sheet(fans, high + 1, (u, k) => {
      const [bx, by, bz] = at, a = (one.pectoral[3] * (u * 2 - 1) + turn) * rad, l = one.pectoral[2] * k * (1 - .46 * Math.abs(u * 2 - 1) ** 2.4);
      const root = (u * 2 - 1) * one.pectoral[4] * .34 * (1 - k * .5);
      return [bx - Math.cos(a) * l, by - root - Math.sin(a) * l, side * (bz + .06 * l)];
    }, [0, 0, side], kinds.pectoral);
    const [pt, pl, pw] = one.pelvic;
    sheet(grade ? 2 : 5, high, (u, k) => {
      const a = (18 + 30 * u) * rad, l = pl * k * (.55 + .45 * Math.sin(Math.PI * (.25 + .6 * u)));
      return [.5 - pt - pw * u * (1 - k) - Math.cos(a) * l, form.low(pt) + .02 - Math.sin(a) * l, side * (.012 + .16 * l)];
    }, [0, 0, side], kinds.pelvic);
    // The eye: a low dome that stands out of the socket.
    const [et, ey, er] = one.eye, z = form.skin(et, ey), dx = form.skin(et + .02, ey) - form.skin(et - .02, ey), dy = form.skin(et, ey + .02) - form.skin(et, ey - .02);
    let n = [dx / .04, -dy / .04, 1];
    const len = Math.hypot(...n);
    n = n.map(v => v / len);
    const u = [n[2], 0, -n[0]].map(v => v / Math.hypot(n[0], n[2])), v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]].map(k => -k);
    const from = position.length / 3, spokes = grade ? 8 : 18, circles = grade ? 2 : 5;
    const dome = (rho, a) => {
      const c = Math.cos(a) * rho, s = Math.sin(a) * rho, up = Math.sqrt(Math.max(0, 1 - rho * rho * .92)) * .5 - .2;
      const p = [.5 - et, ey, z].map((o, k) => o + er * (c * u[k] + s * v[k] + up * n[k])), f = [0, 1, 2].map(k => c * u[k] * .55 + s * v[k] * .55 + Math.sqrt(1 - rho * rho * .5) * n[k]), fl = Math.hypot(...f);
      put(p[0], p[1], side * p[2], [f[0] / fl, f[1] / fl, side * f[2] / fl], kinds.eye, .5 + .5 * c, .5 + .5 * s);
    };
    dome(0, 0);
    for (let j = 1; j <= circles; j++) for (let i = 0; i < spokes; i++) dome(j / circles, i / spokes * 2 * Math.PI);
    for (let i = 0; i < spokes; i++) {
      const e = (i + 1) % spokes;
      index.push(from, from + 1 + i, from + 1 + e);
      for (let j = 0; j < circles - 1; j++) { const a = from + 1 + j * spokes, b = a + spokes; index.push(a + i, b + i, a + e, a + e, b + i, b + e); }
    }
  }
  return {position, normal, index, fin};
}
// Where the pectoral fin grows and how it lies at rest.
const arm = (one, form) => ({at: [.5 - one.pectoral[0], one.pectoral[1], form.skin(one.pectoral[0], one.pectoral[1]) * .97], turn: 12});

// Repeatable noise.
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), p = hash(i, j), q = hash(i + 1, j), r = hash(i, j + 1), s = hash(i + 1, j + 1);
  return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v;
}
// Overlapping scales: each has a round rear rim and covers the next one. edge: 0 in the middle, 1 at the rim.
function scale(t, v, [columns, rows]) {
  const a = t * columns, r = (v * .5 + .5) * rows, near = Math.floor(r);
  let best = null;
  for (let row = near - 1; row <= near + 1; row++) {
    const shift = row & 1 ? .5 : 0, c0 = Math.floor(a - shift);
    for (let c = c0 - 1; c <= c0; c++) {
      const da = a - shift - c, db = r - row - .5, e = Math.hypot((da - .28) / .92, db / .72);
      if (da < -.7 || e > 1 || best && best.c <= c + shift) continue;
      best = {c: c + shift, a: da, b: db, edge: clamp(e), id: hash(c * 7 + 3, row * 13 + 5)};
    }
  }
  return best ?? {c: 0, a: 0, b: 0, edge: 1, id: .5};
}

const width = 1024, height = 512, strip = 104, over = 2;
// Paints one species: colour, relief, opacity and shine.
function paint(name) {
  const one = species[name], form = anatomy(one), {low, size} = frame(form);
  const colour = Buffer.alloc(width * height * 3), rest = Buffer.alloc(width * height * 3);
  // Which fin lies where in the side view: the fins are drawn as fine grids that carry their own coordinates.
  const W = width * over, H = (height - strip) * over, where = new Uint8Array(W * H), U = new Float32Array(W * H), V = new Float32Array(W * H);
  function lay(kind, at, n, m, reach = 1.04) {
    const place = (u, k) => { const [x, y] = at(u, k); return [(x - low[0]) / size[0] * W, (y - low[1]) / size[1] * H]; };
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
      const c = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].map(([a, b]) => ({u: a / n, k: b / m * reach}));
      const p = c.map(({u, k}) => place(u, k));
      for (const [a, b, d] of [[0, 1, 2], [0, 2, 3]]) {
        const [x0, y0] = p[a], [x1, y1] = p[b], [x2, y2] = p[d], area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
        if (Math.abs(area) < 1e-9) continue;
        for (let y = Math.max(0, Math.floor(Math.min(y0, y1, y2))); y <= Math.min(H - 1, Math.max(y0, y1, y2)); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1, x2))); x <= Math.min(W - 1, Math.max(x0, x1, x2)); x++) {
          const px = x + .5, py = y + .5, w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / area, w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / area;
          if (w1 < -.001 || w2 < -.001 || w1 + w2 > 1.001) continue;
          const o = y * W + x;
          where[o] = kind;
          U[o] = c[a].u + w1 * (c[b].u - c[a].u) + w2 * (c[d].u - c[a].u);
          V[o] = c[a].k + w1 * (c[b].k - c[a].k) + w2 * (c[d].k - c[a].k);
        }
      }
    }
  }
  lay(1, form.dorsal, 440, 24); lay(2, form.anal, 160, 24); lay(3, (u, k) => form.tail(u * 2 - 1, k), 160, 24);
  // The rays of a fin: relief, darker lines and how much the skin between them lets through.
  function rays(q, count, spines, clear, whole) {
    const r = q.ray * count, f = r - Math.floor(r), hard = r < spines;
    // Soft rays split in two towards the rim.
    const apart = hard ? 0 : .25 * step(.35, 1, q.along), line = Math.min(Math.abs(f - apart), Math.abs(f - 1 + apart)) * 2;
    const on = 1 - step(.04, hard ? .24 : .34 - .8 * apart, line), joint = hard ? 0 : .12 * step(.3, .7, Math.sin(q.along * 74 + Math.floor(r)));
    // The skin is cut in between the spines and frayed a little at the rim.
    const rim = whole ? 1 - .012 * noise(r * 3, 3) : hard ? 1 - .3 * Math.sin(Math.PI * clamp(f)) ** .8 * step(0, .1, q.ray) : 1 - .035 * (1 - on) - .03 * noise(r * 1.7, 3);
    const open = 1 - clear * (1 - .75 * on) * step(.06, .3, q.along) * (.75 + .25 * q.along);
    return {on, open: q.along > rim ? 0 : open * step(rim, rim - .02, q.along), high: .5 + .38 * (on - .35) - joint * on};
  }
  function texel(x, y, o) {
    const t = .5 - x, inside = t > -.01 && t < 1.004 && y < form.top(clamp(t)) && y > form.low(clamp(t)), kind = where[o];
    if (inside || !kind) {
      const tc = clamp(t), up = form.top(tc), down = form.low(tc), yc = clamp(y, down, up), v = (yc - (up + down) / 2) / ((up - down) / 2);
      const s = scale(tc, v, one.scales), q = {part: 'body', t: tc, y: yc, v, scale: s, noise};
      const {colour: c, shine} = one.paint(q);
      const g = one.gill, cover = tc - (g + .012 * Math.sin(v * 4.4 + .9) - .06 * Math.abs(v + .12) ** 2.4), head = step(.012, -.012, cover);
      // Scales on the flank, smooth skin on the head, the step behind the gill cover, the mouth.
      let high = .5 + (1 - head) * (.16 * (s.a - .1) - .25 * step(.88, 1, s.edge)) + .2 * head * step(-.03, -.004, cover);
      let k = 1 + (1 - head) * (.1 * (s.id - .5) + .05 * (s.a - .2)) + .06 * (noise(tc * 46, yc * 46) - .5) + .05 * (noise(tc * 190, yc * 190) - .5);
      k *= 1 - (.34 * band(cover - .003, .002, .004) + .14 * step(.03, .004, cover) * step(-.002, .004, cover)) * step(.9, .55, Math.abs(v + .1));
      const front = tc - (g - .1 + .04 * Math.cos(yc * 13)), jaw = band(front, .003, .003) * step(.8, .5, Math.abs(v - .2)) * step(.1, -.02, yc);
      k *= 1 - .16 * jaw;
      const [ml, my] = one.mouth, lip = yc - my * (tc / ml) - (form.top(0) + form.low(0)) / 2, gape = step(ml, ml * .8, tc);
      k *= 1 - .8 * band(lip, .0028, .0022) * gape;
      high += gape * (.2 * band(Math.abs(lip) - .009, .006, .006) - .3 * band(lip, .003, .003));
      const [et, ey, er] = one.eye, far = Math.hypot(tc - et, yc - ey) / er;
      k *= 1 - .45 * band(far - 1.02, .1, .1); high += .12 * band(far - 1.2, .12, .12);
      k *= 1 - .7 * step(.007, .004, Math.hypot(tc - et * .5, (yc - ey * .8 - .01) * 1.2));
      // The line of small pores along the side.
      const line = v - .42 + .5 * step(.25, .9, tc);
      if (one.scales[1] < 40) k *= 1 - .14 * band(line, .03, .02) * step(.35, .8, Math.abs(s.b) < .3 ? 1 : 0) * (1 - head);
      return [...times(c, k), high, 1, shine * (.55 + .45 * (1 - head)) * (.86 + .28 * s.id)];
    }
    const u = U[o], along = V[o], part = ['', 'dorsal', 'anal', 'tail'][kind], fin = {dorsal: one.dorsal, anal: one.anal, tail: one.tail}[part];
    const tc = clamp(t), q = {part, t: tc, y, v: part === 'anal' ? -1 : 1, tau: u, ray: u, along: clamp(along), across: u * 2 - 1, noise, scale: {edge: 0, a: 0, id: .5}};
    if (part === 'tail') q.v = q.across;
    const {colour: c, shine, clear} = one.paint(q), count = part === 'tail' ? fin.rays : part === 'dorsal' ? fin.spines + 13 : fin.spines + 9;
    const ray = rays(q, count, part === 'tail' ? 0 : fin.spines, clear, fin.whole);
    const k = 1 - .2 * (1 - ray.on) * step(0, .3, along) + .12 * (noise(u * 60, along * 12) - .5) + .1 * ray.on;
    // Skin with scales runs out onto the fins, farthest on the tail.
    const out = part === 'tail' ? .85 * step(.2, .07, along - .07 * (1 - q.across ** 2) + .05 * (noise(u * 24, 9) - .5)) : .6 * step(.16, .02, along);
    let skin = times(c, k);
    if (out > 0) {
      const v = part === 'tail' ? q.across * .8 : q.v * .97, s = scale(tc + (part === 'tail' ? along * .16 : 0), v, one.scales);
      const own = one.paint({part: 'body', t: Math.min(tc, .99), y: part === 'tail' ? v * form.top(1) : y, v, scale: s, noise});
      skin = mix(skin, times(own.colour, 1 + .1 * (s.id - .5) - .1 * step(.85, 1, s.edge)), out);
    }
    return [...skin, ray.high, along > 1 ? 0 : ray.open + (1 - ray.open) * out, shine];
  }
  const sum = new Float64Array(6);
  const store = (px, py, count) => {
    const o = ((height - 1 - py) * width + px) * 3;
    for (let k = 0; k < 3; k++) { colour[o + k] = Math.round(255 * clamp(sum[k] / count)); rest[o + k] = Math.round(255 * clamp(sum[k + 3] / count)); }
    sum.fill(0);
  };
  for (let py = strip; py < height; py++) for (let px = 0; px < width; px++) {
    for (let j = 0; j < over; j++) for (let i = 0; i < over; i++) {
      const X = px * over + i, Y = (py - strip) * over + j, c = texel(low[0] + (X + .5) / W * size[0], low[1] + (Y + .5) / H * size[1], Y * W + X);
      for (let k = 0; k < 6; k++) sum[k] += c[k];
    }
    store(px, py, over * over);
  }
  // The strip below: eye, pectoral and pelvic fin.
  for (let py = 0; py < strip; py++) for (let px = 0; px < width; px++) {
    for (let j = 0; j < over; j++) for (let i = 0; i < over; i++) {
      const x = px + (i + .5) / over, y = clamp((py - 2 + (j + .5) / over) / 96);
      let c = [0, 0, 0, .5, 0, 0];
      if (x < 100) {
        const ex = (x - 2) / 96 * 2 - 1, ey = y * 2 - 1, r = Math.hypot(ex, ey), a = Math.atan2(ey, ex), [dark, iris] = one.iris;
        const pupil = Math.hypot(ex * .93 + .02, ey), streak = noise(a * 9 + 40, r * 4) * .5 + noise(a * 23 + 90, r * 7) * .5;
        let col = times(iris, .55 + .7 * streak);
        col = mix(col, mix(iris, [.8, .74, .5], .4), .6 * band(pupil - .6, .02, .03));
        col = mix(col, times(iris, .35), step(.78, .98, r));
        col = mix(col, [.008, .008, .011], step(.6, .55, pupil));
        c = [...col, .5, 1, .1];
      } else if (x < 460 && x > 104) {
        const along = clamp((x - 108) / 344, 0, 1.02), q = {part: 'pectoral', t: .4, y: 0, v: 0, tau: y, ray: y, along, across: y * 2 - 1, noise, scale: {edge: 0, a: 0, id: .5}}, p = one.paint(q), ray = rays(q, 15, 0, p.clear);
        c = [...times(p.colour, .88 + .2 * ray.on), ray.high, along > 1 ? 0 : ray.open, p.shine];
      } else if (x > 464 && x < 720) {
        const along = clamp((x - 468) / 244, 0, 1.02), q = {part: 'pelvic', t: .4, y: -.1, v: -1, tau: y, ray: y, along, across: y * 2 - 1, noise, scale: {edge: 0, a: 0, id: .5}}, p = one.paint(q), ray = rays(q, 6, 1, p.clear);
        c = [...times(p.colour, .88 + .2 * ray.on), ray.high, along > 1 ? 0 : ray.open, p.shine];
      }
      for (let k = 0; k < 6; k++) sum[k] += c[k];
    }
    store(px, py, over * over);
  }
  const out = path.join(root, '.cache/fish');
  fs.mkdirSync(out, {recursive: true});
  fs.writeFileSync(path.join(out, name + '.colour.raw'), colour);
  fs.writeFileSync(path.join(out, name + '.rest.raw'), rest);
  console.log('painted', name);
}

const meshes = {}, facts = [];
for (const name of names) {
  const one = species[name], form = anatomy(one), {low, size} = frame(form), {at} = arm(one, form);
  for (const grade of [0, 1, 2]) meshes[name + grade] = mesh(one, form, grade);
  const short = v => +v.toFixed(4);
  facts.push({name, low: low.map(short), size: size.map(short), arm: at.map(short), deep: short(form.top(.45) - form.low(.45)), wide: short(form.wide(.4))});
}
pack(path.join(root, 'src/assets/models/fish.bin'), meshes);
fs.writeFileSync(path.join(root, 'src/assets/models/fish.json'), JSON.stringify(facts) + '\n');
const chosen = process.argv.slice(2);
if (chosen[0] !== '-') names.filter(name => !chosen.length || chosen.includes(name)).forEach(paint);
