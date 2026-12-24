'use strict';
// A tree of boxes over triangles in shared memory, for the light bake.
function build(tri) { // Float32Array of 9 numbers per triangle
  const n = tri.length / 9, order = new Uint32Array(n), low = new Float32Array(n * 3), high = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    order[i] = i;
    for (let a = 0; a < 3; a++) {
      const p = tri[i * 9 + a], q = tri[i * 9 + 3 + a], r = tri[i * 9 + 6 + a];
      low[i * 3 + a] = Math.min(p, q, r); high[i * 3 + a] = Math.max(p, q, r);
    }
  }
  // Node: 6 bounds; link: first triangle and count, or left child and 0.
  const bounds = new Float32Array(new SharedArrayBuffer(n * 2 * 6 * 4)), link = new Uint32Array(new SharedArrayBuffer(n * 2 * 2 * 4));
  let used = 1;
  const stack = [[0, 0, n]], BINS = 12;
  while (stack.length) {
    const [node, from, to] = stack.pop();
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = from; i < to; i++) for (let a = 0, t = order[i] * 3; a < 3; a++) {
      const l = low[t + a], h = high[t + a], m = (l + h) / 2;
      if (l < b[a]) b[a] = l; if (h > b[a + 3]) b[a + 3] = h;
      if (m < c[a]) c[a] = m; if (m > c[a + 3]) c[a + 3] = m;
    }
    bounds.set(b, node * 6);
    const leaf = () => { link[node * 2] = from; link[node * 2 + 1] = to - from; };
    if (to - from <= 3) { leaf(); continue; }
    let best = Infinity, axis = -1, cut = 0;
    for (let a = 0; a < 3; a++) {
      const span = c[a + 3] - c[a];
      if (span < 1e-6) continue;
      const count = new Uint32Array(BINS), box = Array.from({length: BINS}, () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
      for (let i = from; i < to; i++) {
        const t = order[i] * 3, k = Math.min(BINS - 1, Math.floor(((low[t + a] + high[t + a]) / 2 - c[a]) / span * BINS)), q = box[k];
        count[k]++;
        for (let e = 0; e < 3; e++) { if (low[t + e] < q[e]) q[e] = low[t + e]; if (high[t + e] > q[e + 3]) q[e + 3] = high[t + e]; }
      }
      const area = q => { const x = q[3] - q[0], y = q[4] - q[1], z = q[5] - q[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
      const grow = (q, r) => { for (let e = 0; e < 3; e++) { q[e] = Math.min(q[e], r[e]); q[e + 3] = Math.max(q[e + 3], r[e + 3]); } };
      const right = new Float64Array(BINS), q = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
      for (let k = BINS - 1, m = 0; k > 0; k--) { grow(q, box[k]); m += count[k]; right[k] = area(q) * m; }
      const p = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
      for (let k = 0, m = 0; k < BINS - 1; k++) {
        grow(p, box[k]); m += count[k];
        const cost = area(p) * m + right[k + 1];
        if (m && m < to - from && cost < best) { best = cost; axis = a; cut = c[a] + span * (k + 1) / BINS; }
      }
    }
    if (axis < 0) { leaf(); continue; }
    let i = from, j = to - 1;
    while (i <= j) {
      const t = order[i] * 3;
      if ((low[t + axis] + high[t + axis]) / 2 < cut) i++; else { const o = order[i]; order[i] = order[j]; order[j--] = o; }
    }
    if (i === from || i === to) i = (from + to) >> 1;
    link[node * 2] = used; link[node * 2 + 1] = 0;
    stack.push([used, from, i], [used + 1, i, to]);
    used += 2;
  }
  // Triangles in the order of the leaves, as a corner and two edges.
  const packed = new Float32Array(new SharedArrayBuffer(n * 9 * 4)), ids = new Uint32Array(new SharedArrayBuffer(n * 4));
  ids.set(order);
  for (let i = 0; i < n; i++) for (let a = 0, t = order[i] * 9; a < 3; a++) {
    packed[i * 9 + a] = tri[t + a]; packed[i * 9 + 3 + a] = tri[t + 3 + a] - tri[t + a]; packed[i * 9 + 6 + a] = tri[t + 6 + a] - tri[t + a];
  }
  return {bounds, link, packed, ids};
}
// The nearest hit: fills hit.t, hit.id and hit.back; any: stops at the first one.
function caster({bounds, link, packed, ids}) {
  const stack = new Uint32Array(128), hit = {t: 0, id: -1, back: false};
  return (ox, oy, oz, dx, dy, dz, any = false, far = 1e9) => {
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
    let top = 0, best = far, found = -1, back = false;
    stack[top++] = 0;
    const enter = n => {
      const o = n * 6, a = (bounds[o] - ox) * ix, b = (bounds[o + 3] - ox) * ix, c = (bounds[o + 1] - oy) * iy, d = (bounds[o + 4] - oy) * iy, e = (bounds[o + 2] - oz) * iz, f = (bounds[o + 5] - oz) * iz;
      const l = Math.max(Math.min(a, b), Math.min(c, d), Math.min(e, f), 0), h = Math.min(Math.max(a, b), Math.max(c, d), Math.max(e, f), best);
      return l <= h * 1.000001 ? l : Infinity;
    };
    while (top) {
      const n = stack[--top], first = link[n * 2], count = link[n * 2 + 1];
      if (!count) {
        const a = enter(first), b = enter(first + 1);
        if (a < b) { if (b < best) stack[top++] = first + 1; if (a < best) stack[top++] = first; } else { if (a < best) stack[top++] = first; if (b < best) stack[top++] = first + 1; }
        continue;
      }
      for (let i = first; i < first + count; i++) {
        const p = i * 9, ex = packed[p + 3], ey = packed[p + 4], ez = packed[p + 5], fx = packed[p + 6], fy = packed[p + 7], fz = packed[p + 8];
        const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz;
        if (Math.abs(det) < 1e-14) continue;
        const inv = 1 / det, tx = ox - packed[p], ty = oy - packed[p + 1], tz = oz - packed[p + 2];
        const u = (tx * px + ty * py + tz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const t = (fx * qx + fy * qy + fz * qz) * inv;
        if (t > 1e-5 && t < best) { best = t; found = i; back = det < 0; if (any) { hit.id = ids[i]; hit.t = t; return hit; } }
      }
    }
    if (found < 0) return null;
    hit.t = best; hit.id = ids[found]; hit.back = back;
    return hit;
  };
}
module.exports = {build, caster};
