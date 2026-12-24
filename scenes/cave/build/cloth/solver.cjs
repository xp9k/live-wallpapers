'use strict';
// Cloth as particles on a grid, solved by extended position based dynamics (XPBD) with small
// substeps: threads that hardly stretch, softer shear, bending through the middle of three
// particles, friction, rounded boxes, resting particles of other cloth and the own thickness.
function noise(seed) {
  const hash = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 974634777); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const value = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
  };
  // About -1..1.
  return (x, y, octaves = 3) => { let s = 0, k = 1, n = 0; for (let o = 0; o < octaves; o++) { s += k * (value(x, y) * 2 - 1); n += k; k *= .5; x = x * 2 + 17.3; y = y * 2 + 5.1; } return s / n; };
}
class Cloth {
  constructor(count) {
    this.n = count;
    this.p = new Float64Array(count * 3);
    this.q = new Float64Array(count * 3);
    this.v = new Float64Array(count * 3);
    this.w = new Float64Array(count).fill(1);
    this.touch = new Uint8Array(count);
    this.links = {i: [], j: [], rest: [], soft: []};
    this.bends = {i: [], j: [], k: [], soft: [], x: []};
    this.boxes = [];
    this.margin = .004;
    this.friction = .5;
    this.time = 0;
  }
  link(i, j, rest, soft = 0) { const l = this.links; l.i.push(i); l.j.push(j); l.rest.push(rest); l.soft.push(soft); }
  bend(i, j, k, soft) { const b = this.bends; b.i.push(i); b.j.push(j); b.k.push(k); b.soft.push(soft); }
  // Threads of a sheet of cols x rows particles; at(c,r) gives the index, grow(c,r) lengthens the rest shape,
  // pressed(c,r) marks an ironed crease that does not spring open.
  weave(cols, rows, at, stepX, stepY, {shear = 2e-6, bending = 1e-6, stretch = 0, grow = () => 1, pressed = () => false} = {}) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const g = grow(c, r), here = at(c, r);
      if (c + 1 < cols) this.link(here, at(c + 1, r), stepX * g, stretch);
      if (r + 1 < rows) this.link(here, at(c, r + 1), stepY * g, stretch);
      if (c + 1 < cols && r + 1 < rows) {
        const d = Math.hypot(stepX, stepY) * g;
        this.link(here, at(c + 1, r + 1), d, shear);
        this.link(at(c + 1, r), at(c, r + 1), d, shear);
      }
      if (c + 2 < cols && !pressed(c + 1, r)) this.bend(here, at(c + 1, r), at(c + 2, r), bending);
      if (r + 2 < rows) this.bend(here, at(c, r + 1), at(c, r + 2), bending);
    }
  }
  freeze() {
    for (const o of [this.links, this.bends]) for (const k of Object.keys(o)) o[k] = /^[ijk]$/.test(k) ? Int32Array.from(o[k]) : Float64Array.from(o[k]);
  }
  // Resting particles of finished cloth: [x,y,z,...] with a radius.
  obstacles(points, radius) { this.rest = {points, radius, grid: new Grid(points, radius + this.margin)}; }
  // The own thickness: particles further apart along the cloth than skip keep the distance.
  thickness(distance, skip) { this.own = {distance, skip}; }
  step(dt, {gravity = -9.8, damping = .6, force} = {}) {
    const {p, q, v, w, n} = this, drag = Math.exp(-damping * dt);
    q.set(p);
    for (let i = 0; i < n; i++) if (w[i]) {
      const a = 3 * i;
      v[a + 1] += gravity * dt;
      v[a] *= drag; v[a + 1] *= drag; v[a + 2] *= drag;
    }
    if (force) force(v, dt);
    for (let a = 0; a < 3 * n; a++) if (w[a / 3 | 0]) {
      const m = Math.max(-3, Math.min(3, v[a]));
      p[a] += m * dt;
    }
    const L = this.links, back = this.flip = !this.flip, scale = 1 / (dt * dt);
    for (let t = 0, m = L.i.length; t < m; t++) {
      const e = back ? m - 1 - t : t, i = L.i[e] * 3, j = L.j[e] * 3, wi = w[L.i[e]], wj = w[L.j[e]];
      const x = p[i] - p[j], y = p[i + 1] - p[j + 1], z = p[i + 2] - p[j + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-9;
      const s = (d - L.rest[e]) / ((wi + wj + L.soft[e] * scale) * d || 1);
      p[i] -= x * s * wi; p[i + 1] -= y * s * wi; p[i + 2] -= z * s * wi;
      p[j] += x * s * wj; p[j + 1] += y * s * wj; p[j + 2] += z * s * wj;
    }
    const B = this.bends;
    for (let t = 0, m = B.i.length; t < m; t++) {
      const e = back ? m - 1 - t : t, i = B.i[e], j = B.j[e], k = B.k[e], a = i * 3, b = j * 3, c = k * 3;
      const s = 1 / (w[i] * .25 + w[j] + w[k] * .25 + B.soft[e] * scale);
      for (let o = 0; o < 3; o++) {
        const g = ((p[a + o] + p[c + o]) * .5 - p[b + o]) * s;
        p[a + o] -= g * .5 * w[i]; p[c + o] -= g * .5 * w[k]; p[b + o] += g * w[j];
      }
    }
    if (this.own && (this.time = this.time + 1) % 2 === 0) this.apart();
    this.touch.fill(0);
    if (this.rest) this.avoid();
    this.solids();
    for (let a = 0; a < 3 * n; a++) v[a] = (p[a] - q[a]) / dt;
  }
  rub(i, nx, ny, nz, push) {
    // Friction: the slide along the surface shrinks by the pressure.
    const {p, q} = this, a = 3 * i;
    p[a] += nx * push; p[a + 1] += ny * push; p[a + 2] += nz * push;
    let x = p[a] - q[a], y = p[a + 1] - q[a + 1], z = p[a + 2] - q[a + 2];
    const f = x * nx + y * ny + z * nz;
    x -= f * nx; y -= f * ny; z -= f * nz;
    const slide = Math.hypot(x, y, z), s = Math.min(1, this.friction * push / (slide || 1));
    p[a] -= x * s; p[a + 1] -= y * s; p[a + 2] -= z * s;
    this.touch[i] = 1;
  }
  solids() {
    const {p, w, n, margin} = this;
    for (let i = 0; i < n; i++) if (w[i]) {
      const a = 3 * i;
      for (const {min, max, round: r = 0} of this.boxes) {
        const x = p[a], y = p[a + 1], z = p[a + 2];
        const cx = Math.max(min[0] + r, Math.min(max[0] - r, x)), cy = Math.max(min[1] + r, Math.min(max[1] - r, y)), cz = Math.max(min[2] + r, Math.min(max[2] - r, z));
        const dx = x - cx, dy = y - cy, dz = z - cz, d = Math.sqrt(dx * dx + dy * dy + dz * dz), need = r + margin;
        if (d >= need) continue;
        if (d > 1e-7) this.rub(i, dx / d, dy / d, dz / d, need - d);
        else {
          // Deep inside: out through the nearest face.
          let best = 1e9, axis = 0, side = 1;
          for (let o = 0; o < 3; o++) for (const g of [-1, 1]) {
            const m = g < 0 ? p[a + o] - min[o] : max[o] - p[a + o];
            if (m < best) { best = m; axis = o; side = g; }
          }
          this.rub(i, axis === 0 ? side : 0, axis === 1 ? side : 0, axis === 2 ? side : 0, Math.min(best + margin, .003));
        }
      }
    }
  }
  avoid() {
    const {p, w, n} = this, {points, radius, grid} = this.rest, need = radius + this.margin;
    for (let i = 0; i < n; i++) if (w[i]) {
      const a = 3 * i;
      let nx = 0, ny = 0, nz = 0, deep = 0;
      grid.near(p[a], p[a + 1], p[a + 2], j => {
        const x = p[a] - points[3 * j], y = p[a + 1] - points[3 * j + 1], z = p[a + 2] - points[3 * j + 2], d = Math.sqrt(x * x + y * y + z * z);
        if (d >= need || d < 1e-9) return;
        const s = need - d; nx += x / d * s; ny += y / d * s; nz += z / d * s; deep = Math.max(deep, s);
      });
      const l = Math.hypot(nx, ny, nz);
      if (l > 1e-9) this.rub(i, nx / l, ny / l, nz / l, deep);
    }
  }
  apart() {
    const {p, w, n, own: {distance, skip}} = this, grid = new Grid(p, distance);
    for (let i = 0; i < n; i++) {
      const a = 3 * i;
      grid.near(p[a], p[a + 1], p[a + 2], j => {
        if (j <= i || skip(i, j)) return;
        const b = 3 * j, x = p[a] - p[b], y = p[a + 1] - p[b + 1], z = p[a + 2] - p[b + 2], d = Math.sqrt(x * x + y * y + z * z);
        if (d >= distance || d < 1e-9) return;
        const s = (distance - d) / d * .4, wi = w[i], wj = w[j];
        p[a] += x * s * wi; p[a + 1] += y * s * wi; p[a + 2] += z * s * wi;
        p[b] -= x * s * wj; p[b + 1] -= y * s * wj; p[b + 2] -= z * s * wj;
        // Two layers lying on each other move together.
        for (let o = 0; o < 3; o++) { const m = ((p[a + o] - this.q[a + o]) - (p[b + o] - this.q[b + o])) * .06; p[a + o] -= m * wi; p[b + o] += m * wj; }
      });
    }
  }
}
class Grid {
  constructor(points, cell) {
    const n = points.length / 3, size = 1 << 17;
    this.cell = cell; this.mask = size - 1;
    this.start = new Int32Array(size + 1); this.items = new Int32Array(n);
    const key = new Int32Array(n);
    for (let i = 0; i < n; i++) { key[i] = this.key(Math.floor(points[3 * i] / cell), Math.floor(points[3 * i + 1] / cell), Math.floor(points[3 * i + 2] / cell)); this.start[key[i] + 1]++; }
    for (let i = 0; i < size; i++) this.start[i + 1] += this.start[i];
    const fill = this.start.slice();
    for (let i = 0; i < n; i++) this.items[fill[key[i]]++] = i;
  }
  key(x, y, z) { return (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & this.mask; }
  near(x, y, z, run) {
    const c = this.cell, i = Math.floor(x / c), j = Math.floor(y / c), k = Math.floor(z / c);
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) {
      const h = this.key(i + a, j + b, k + d);
      for (let e = this.start[h]; e < this.start[h + 1]; e++) run(this.items[e]);
    }
  }
}
module.exports = {Cloth, noise};
