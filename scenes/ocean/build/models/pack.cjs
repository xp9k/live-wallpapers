'use strict';
// Common to the scripts that make the meshes of the reef: smooth normals, light in the crevices, one file
// for several meshes. src/modules/models.js reads the file. A mesh: {position, normal, index, ...extra} with
// flat arrays in metres; extra arrays hold values 0..1, one to four per point, e.g. {shade, tip}.
const fs = require('node:fs');
const path = require('node:path');
const {build, caster} = require('./bvh.cjs');

function normals(position, index) {
  const n = new Float32Array(position.length);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    const ux = position[b] - position[a], uy = position[b + 1] - position[a + 1], uz = position[b + 2] - position[a + 2];
    const vx = position[c] - position[a], vy = position[c + 1] - position[a + 1], vz = position[c + 2] - position[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [a, b, c]) { n[k] += x; n[k + 1] += y; n[k + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
  return n;
}
// Share of open directions around every point, 0..1: rays up to reach metres, against the mesh itself or
// against another one (by). Rays from below count less, there is little light.
function crevices({position, normal, index}, {rays = 48, reach = .2, by = null} = {}) {
  const from = by ?? {position, index}, tri = new Float32Array(from.index.length * 3);
  for (let i = 0; i < from.index.length; i++) for (let a = 0; a < 3; a++) tri[i * 3 + a] = from.position[from.index[i] * 3 + a];
  const cast = caster(build(tri)), result = new Float32Array(position.length / 3);
  for (let i = 0; i < result.length; i++) {
    const [nx, ny, nz] = [normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]], lift = Math.min(.002, reach * .02);
    let sum = 0, all = 0;
    for (let k = 0; k < rays; k++) {
      // Even spread over the sphere, turned from point to point, folded to the side of the normal.
      const z = 1 - 2 * (k + .5) / rays, r = Math.sqrt(1 - z * z), a = k * 2.399963 + i * 1.7;
      let x = r * Math.cos(a), y = r * Math.sin(a), w = z, d = x * nx + y * ny + w * nz;
      if (d < 0) { x -= 2 * d * nx; y -= 2 * d * ny; w -= 2 * d * nz; d = -d; }
      const weight = d * (.55 + .45 * y);
      all += weight;
      const hit = cast(position[i * 3] + nx * lift, position[i * 3 + 1] + ny * lift, position[i * 3 + 2] + nz * lift, x, y, w, false, reach);
      sum += weight * (hit ? (hit.t / reach) ** 1.5 : 1);
    }
    result[i] = sum / all;
  }
  return result;
}
function pack(file, meshes) {
  const head = [], parts = [];
  let length = 0;
  const add = array => {
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength), at = length;
    parts.push(bytes, Buffer.alloc(-bytes.length & 3));
    length += bytes.length + (-bytes.length & 3);
    return at;
  };
  for (const [name, {position, index, normal = normals(position, index), ...extra}] of Object.entries(meshes)) {
    const count = position.length / 3, low = [1e9, 1e9, 1e9], high = [-1e9, -1e9, -1e9];
    for (let i = 0; i < position.length; i++) { low[i % 3] = Math.min(low[i % 3], position[i]); high[i % 3] = Math.max(high[i % 3], position[i]); }
    const step = low.map((v, a) => (high[a] - v) / 65535 || 1e-9), wide = count > 65535, at = {}, sizes = {};
    at.position = add(Uint16Array.from(position, (v, i) => Math.round((v - low[i % 3]) / step[i % 3])));
    const facing = new Int8Array(count * 4);
    for (let i = 0; i < count * 3; i++) facing[Math.floor(i / 3) * 4 + i % 3] = Math.round(Math.max(-1, Math.min(1, normal[i])) * 127);
    at.normal = add(facing);
    for (const [key, values] of Object.entries(extra)) {
      sizes[key] = values.length / count;
      at[key] = add(Uint8Array.from(values, v => Math.round(Math.max(0, Math.min(1, v)) * 255)));
    }
    at.index = add(wide ? Uint32Array.from(index) : Uint16Array.from(index));
    head.push({name, count, index: index.length, wide, low, step, extra: sizes, at});
  }
  let text = Buffer.from(JSON.stringify(head));
  text = Buffer.concat([text, Buffer.alloc(-text.length & 3, 32)]);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(text.length);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, Buffer.concat([size, text, ...parts]));
  console.log(path.basename(file), Math.round(fs.statSync(file).size / 1024) + ' KiB:', head.map(one => `${one.name} ${one.index / 3}`).join(', '));
}
module.exports = {normals, crevices, pack, build, caster};
