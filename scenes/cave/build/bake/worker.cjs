'use strict';
// Rays of the light bake. Three kinds of work: which triangles are seen from inside, what every
// patch sees, what every probe sees.
const {parentPort, workerData: w} = require('node:worker_threads');
const {caster} = require('./bvh.cjs');
const cast = caster(w.tree), {tri, hole, radius} = w;
let seed = 1;
const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const sphere = () => { const z = random() * 2 - 1, a = random() * 2 * Math.PI, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), z, r * Math.sin(a)]; };
// Where a ray that met nothing has gone: 1 the sky through the hole, 2 the mouth, 0 a leak.
function gone(o, d) {
  if (d[1] > .01) {
    const t = (hole[1] - o[1]) / d[1];
    if (t < -1.2) return 1;
    const x = (o[0] + d[0] * t - hole[0]) / radius[0], z = (o[2] + d[2] * t - hole[2]) / radius[1];
    if (Math.hypot(x, z) < 1.7) return 1;
  }
  return d[2] > .15 ? 2 : 0;
}
function normal(id) {
  const t = id * 9, ax = tri[t + 3] - tri[t], ay = tri[t + 4] - tri[t + 1], az = tri[t + 5] - tri[t + 2], bx = tri[t + 6] - tri[t], by = tri[t + 7] - tri[t + 1], bz = tri[t + 8] - tri[t + 2];
  const n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx], l = Math.hypot(...n) || 1;
  return n.map(v => v / l);
}
const jobs = {
  // Fronts and backs seen from free points, one count per triangle.
  look({points, rays}) {
    const front = new Uint32Array(tri.length / 9), back = new Uint32Array(front.length);
    for (const p of points) for (let i = 0; i < rays; i++) {
      let o = p, d = sphere();
      for (let k = 0; k < 3; k++) {
        const h = cast(...o, ...d);
        if (!h) break;
        (h.back ? back : front)[h.id]++;
        let n = normal(h.id);
        if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] > 0) n = n.map(v => -v);
        const s = sphere();
        o = o.map((v, a) => v + d[a] * h.t + n[a] * 1e-3);
        d = n.map((v, a) => v + s[a] * .999);
      }
    }
    return {front, back};
  },
  // Colours of the plain pictures, given back to the patches they show.
  paint({eye, rays, colours}) {
    const sum = new Float64Array(w.patches * 4);
    for (let i = 0; i < rays.length / 3; i++) {
      const h = cast(...eye, rays[i * 3], rays[i * 3 + 1], rays[i * 3 + 2]);
      if (!h) continue;
      const p = w.patchOf[h.id];
      if (p < 0) continue;
      if (!(colours[i * 4] + colours[i * 4 + 1] + colours[i * 4 + 2] > 0)) continue; // nothing was drawn there
      for (let c = 0; c < 3; c++) sum[p * 4 + c] += colours[i * 4 + c];
      sum[p * 4 + 3]++;
    }
    return sum;
  },
  // points: x,y,z and normal. Shares of the hemisphere by patch, sky, mouth, and the beam by hour.
  patch({points, rays, suns}) {
    const share = new Float32Array(w.patches), beam = new Float32Array(suns.length), n = points.length / 6;
    let sky = 0, mouth = 0, lost = 0;
    for (let i = 0; i < n; i++) {
      const nx = points[i * 6 + 3], ny = points[i * 6 + 4], nz = points[i * 6 + 5];
      const o = [points[i * 6] + nx * 2e-3, points[i * 6 + 1] + ny * 2e-3, points[i * 6 + 2] + nz * 2e-3];
      for (let r = 0; r < rays; r++) {
        const s = sphere(), l = Math.hypot(nx + s[0], ny + s[1], nz + s[2]) || 1, d = [(nx + s[0]) / l, (ny + s[1]) / l, (nz + s[2]) / l];
        const h = cast(...o, ...d);
        if (h) { const p = w.patchOf[h.id]; if (p >= 0) share[p]++; else lost++; } else { const g = gone(o, d); if (g === 1) sky++; else if (g === 2) mouth++; else lost++; }
      }
      suns.forEach((d, k) => {
        const c = nx * d[0] + ny * d[1] + nz * d[2];
        if (c > 0 && gone(o, d) === 1 && !cast(...o, ...d, true)) beam[k] += c;
      });
    }
    for (let p = 0; p < share.length; p++) share[p] /= n * rays;
    for (let k = 0; k < beam.length; k++) beam[k] /= n;
    return {share, beam, sky: sky / (n * rays), mouth: mouth / (n * rays), lost: lost / (n * rays)};
  },
  // Four numbers per patch and one more column for the mouth; bad: share of rays that see backs.
  probe({at, rays}) {
    const c = new Float32Array((w.patches + 1) * 4), one = 4 * Math.PI / rays;
    let bad = 0;
    for (let i = 0; i < rays; i++) {
      // Fibonacci sphere, turned by chance.
      const z = 1 - (2 * i + 1) / rays, a = i * 2.39996323 + at[0] * 91 + at[2] * 37, r = Math.sqrt(1 - z * z), d = [r * Math.cos(a), z, r * Math.sin(a)];
      const h = cast(...at, ...d);
      let column = -1;
      if (h) { if (h.back !== w.flip[h.id] > 0) bad++; else column = w.patchOf[h.id]; } else { const g = gone(at, d); if (g === 2) column = w.patches; else if (!g) bad++; }
      if (column < 0) continue;
      const o = column * 4;
      c[o] += one / 4; c[o + 1] += one / 2 * d[0]; c[o + 2] += one / 2 * d[1]; c[o + 3] += one / 2 * d[2];
    }
    return {c, bad: bad / rays};
  }
};
parentPort.on('message', ({id, kind, job}) => { seed = (id * 7919 + 12345) >>> 0; parentPort.postMessage({id, result: jobs[kind](job)}); });
