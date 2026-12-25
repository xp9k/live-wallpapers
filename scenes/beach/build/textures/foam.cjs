'use strict';
// node build/textures/foam.cjs in scenes/beach: src/assets/surf/foam.webp, three grey tiles one
// below another. Every channel is made even: a value v is above the share v of the tile. In the
// first one a cover c of foam therefore hides the share c of the water.
const fs = require('node:fs');
const path = require('node:path');
const {chromium, options} = require('../../../../build/browser.cjs');
const size = 1024, out = path.join(__dirname, '../../src/assets/surf');

(async () => {
  const browser = await chromium.launch(options);
  try {
    const page = await browser.newPage();
    const data = await page.evaluate(async ([source, size]) => {
      const canvas = new OffscreenCanvas(size, size), gl = canvas.getContext('webgl2', {preserveDrawingBuffer: true});
      const program = gl.createProgram();
      for (const [type, text] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.);}'], [gl.FRAGMENT_SHADER, source]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      gl.useProgram(program);
      gl.uniform1f(gl.getUniformLocation(program, 'size'), size);
      const sheet = new OffscreenCanvas(size, size * 3), context = sheet.getContext('2d'), bytes = new Uint8Array(size * size * 4);
      for (let channel = 0; channel < 3; channel++) {
        gl.uniform1i(gl.getUniformLocation(program, 'channel'), channel);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
        const values = Uint16Array.from({length: size * size}, (_, i) => bytes[4 * i] << 8 | bytes[4 * i + 1]);
        const share = new Float64Array(65537);
        for (const v of values) share[v + 1]++;
        for (let v = 0; v < 65536; v++) share[v + 1] += share[v];
        const image = context.createImageData(size, size);
        values.forEach((v, i) => image.data.set([0, 1, 2, 3].map(k => k < 3 ? share[v] / values.length * 255 : 255), 4 * i));
        context.putImageData(image, 0, channel * size);
      }
      const blob = await sheet.convertToBlob({type: 'image/webp', quality: .86});
      return btoa(Array.from(new Uint8Array(await blob.arrayBuffer()), b => String.fromCharCode(b)).join(''));
    }, [fs.readFileSync(path.join(__dirname, 'foam.frag'), 'utf8'), size]);
    fs.mkdirSync(out, {recursive: true});
    fs.writeFileSync(path.join(out, 'foam.webp'), Buffer.from(data, 'base64'));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
