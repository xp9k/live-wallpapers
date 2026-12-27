'use strict';
// Draws the clouds of the sky once: node build/sky/draw.cjs [--only=name] from scenes/castle.
// Result: src/assets/sky/cloud-<plane>.webp, six grey pictures, and clouds.json with the places on the sheet.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const {chromium, options} = require('../../../../build/browser.cjs');
const only = (process.argv.find(s => s.startsWith('--only=')) || '').slice(7);
// width, height, seed, height of the eye (radians), thickness, torn, amount, density, large and small rolls,
// stretch, softness of the edge. sheet: a broken layer high over the viewer, flock: small high clouds, mid and low: the same
// layer farther and farther away, nearly from its edge, shred: what is torn off.
const clouds = {
  sheetA: [1700, 520, 11, .38, .15, .35, .62, 19, .62, 1.6, .80, .40], sheetB: [1700, 520, 27, .38, .13, .50, .40, 17, .55, 2.0, .70, .50],
  flockA: [1300, 420, 35, .42, .070, .45, .62, 28, 1.5, 2.9, .85, .55], flockB: [1300, 420, 58, .42, .060, .60, .55, 26, 1.9, 3.4, .55, .60],
  midA: [1500, 300, 4, .24, .11, .35, .46, 19, .62, 1.7, .70, .45], midB: [1500, 300, 19, .24, .095, .50, .50, 18, .80, 2.1, .55, .48],
  lowA: [1500, 160, 23, .125, .065, .40, .36, 20, .60, 1.6, .55, .48], lowB: [1500, 160, 7, .125, .055, .50, .32, 20, .75, 1.9, .45, .52], lowC: [1500, 160, 31, .125, .060, .55, .36, 20, .85, 2.1, .45, .55],
  shredA: [620, 200, 3, .28, .070, .80, .50, 17, 1.1, 2.4, .60, .65], shredB: [620, 200, 14, .28, .060, .90, .44, 16, 1.3, 2.7, .50, .75], shredC: [620, 200, 42, .28, .075, .75, .55, 17, 1.0, 2.2, .70, .65]
};
const width = 3000;
(async () => {
  const names = Object.keys(clouds).filter(n => !only || only.split(',').includes(n));
  // Rows from the highest cloud on, every cloud into the first row that has room.
  const table = {}, rows = [];
  for (const n of [...names].sort((a, b) => clouds[b][1] - clouds[a][1])) {
    const [w, h] = clouds[n];
    let row = rows.find(r => r.x + w <= width && r.h >= h);
    if (!row) rows.push(row = {x: 0, h, y: rows.reduce((s, r) => s + r.h, 0)});
    table[n] = [row.x, row.y, w, h]; row.x += w;
  }
  const height = rows.reduce((s, r) => s + r.h, 0), browser = await chromium.launch(options);
  try {
    const page = await browser.newPage();
    page.on('console', m => { if (m.type() !== 'log' && /rror/.test(m.text())) console.error(m.text()); });
    await page.setContent('<canvas id=c></canvas>');
    const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
    const info = await page.evaluate(([noise, marching, planning, width, height]) => {
      const c = document.getElementById('c'); c.width = width; c.height = height;
      const gl = window.gl = c.getContext('webgl2', {preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false, powerPreference: 'high-performance'});
      gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
      const make = f => {
        const p = gl.createProgram();
        for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'], [gl.FRAGMENT_SHADER, f]]) {
          const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o);
          if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
        }
        gl.linkProgram(p); return p;
      };
      const n = 128, t = gl.createTexture(), fb = gl.createFramebuffer(), p = make(noise);
      gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA16F, n, n, n);
      for (const k of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_' + k + '_FILTER'], gl.LINEAR);
      for (const k of 'STR') gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_WRAP_' + k], gl.REPEAT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.useProgram(p); gl.viewport(0, 0, n, n);
      for (let z = 0; z < n; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, z); gl.uniform1f(gl.getUniformLocation(p, 'slice'), (z + .5) / n); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      // The plan of the cloud that is being drawn, on the second unit.
      window.plan = make(planning); window.planned = gl.createFramebuffer(); const flat = gl.createTexture();
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, flat); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, 1024, 512);
      for (const k of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k + '_FILTER'], gl.LINEAR);
      for (const k of 'ST') gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, planned); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, flat, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      window.march = make(marching); gl.useProgram(march); gl.viewport(0, 0, width, height);
      const d = gl.getExtension('WEBGL_debug_renderer_info');
      return d && gl.getParameter(d.UNMASKED_RENDERER_WEBGL);
    }, [read('noise.frag'), read('clouds.frag'), read('plan.frag'), width, height]);
    console.log(info, width + 'x' + height);
    const planes = [['left', 0, 0], ['right', 0, 1], ['front', 0, 2], ['back', 0, 3], ['cover', 1, 0], ['dome', 1, 1]];
    const files = await page.evaluate(async ([clouds, table, names, planes, width, height]) => {
      const pixel = new Uint8Array(4), pictures = [];
      for (let part = 0; part < 2; part++) {
        gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
        for (const name of names) {
          const [w, h, seed, eye, thick, torn, amount, density, large, small, stretch, soft] = clouds[name], [x, y] = table[name];
          const wide = w / 500, tall = h / 500, deep = (tall - thick * 1.3 * Math.cos(eye)) / (2 * Math.sin(eye));
          // First the plan, then the cloud, with the same numbers.
          const set = program => {
            const u = n => gl.getUniformLocation(program, n);
            gl.useProgram(program); gl.uniform1i(u('noise'), 0);
            gl.uniform4f(u('look'), eye, thick, torn, seed * 1.37); gl.uniform4f(u('form'), wide * .5, deep, amount, density); gl.uniform4f(u('grid'), large, small, stretch, soft);
            return u;
          };
          set(plan); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, planned); gl.viewport(0, 0, 1024, 512); gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, width, height); gl.enable(gl.SCISSOR_TEST);
          const u = set(march); gl.uniform1i(u('plan'), 1); gl.uniform1i(u('part'), part);
          gl.uniform4f(u('frame'), -wide / 2, -deep * Math.sin(eye) - thick * .15, wide, tall);
          gl.uniform2f(u('corner'), x, height - y - h); gl.uniform2f(u('cells'), w, h);
          for (let j = 0; j < h; j += 40) for (let i = 0; i < w; i += 60) {
            gl.scissor(x + i, height - y - h + j, Math.min(60, w - i), Math.min(40, h - j));
            gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          }
          if (gl.isContextLost()) throw new Error('The video card gave up at ' + name);
          await new Promise(r => setTimeout(r));
        }
        const all = new Uint8Array(width * height * 4); gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, all); pictures.push(all);
      }
      const out = {}, canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
      const pen = canvas.getContext('2d');
      for (const [name, part, channel] of planes) {
        const image = pen.createImageData(width, height), from = pictures[part];
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const v = from[((height - 1 - y) * width + x) * 4 + channel], i = (y * width + x) * 4; image.data[i] = image.data[i + 1] = image.data[i + 2] = v; image.data[i + 3] = 255; }
        pen.putImageData(image, 0, 0);
        out[name] = canvas.toDataURL('image/webp', name === 'cover' ? .84 : .76).split(',')[1];
      }
      return out;
    }, [clouds, table, names, planes, width, height]);
    const dir = only ? path.join(root, '.cache/light/clouds') : path.join(root, 'src/assets/sky');
    fs.mkdirSync(dir, {recursive: true});
    for (const [name, data] of Object.entries(files)) { const b = Buffer.from(data, 'base64'); fs.writeFileSync(path.join(dir, 'cloud-' + name + '.webp'), b); console.log(name, (b.length / 1024 | 0) + ' KB'); }
    fs.writeFileSync(path.join(dir, 'clouds.json'), JSON.stringify({size: [width, height], clouds: table}));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
