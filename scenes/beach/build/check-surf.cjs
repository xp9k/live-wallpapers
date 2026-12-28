'use strict';
// node scenes/beach/build/check-surf.cjs [name of a case...]
// Plays the surf of the 3D version in Chromium and follows every wave from outside, column by column:
// - it breaks once, its clock never runs back, its place and height do not jump, no number runs away;
// - no steep front goes without a wave of its own, also where two of them follow each other;
// - the lip hangs over in the drawn mesh and comes down on the water when the clock says so;
// - over the bar the surface goes ashore and the lower layer out to sea, and a closed tank keeps its water;
// - without waves nothing breaks.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium, options} = require('../../../build/browser.cjs');
const {bundleFile} = require('../../../build/page.cjs');

const cases = {
  eco: {quality: 'eco', mesh: true}, high: {quality: 'high', mesh: true}, ultra: {quality: 'ultra', mesh: true},
  small: {quality: 'high', waves: .5}, large: {quality: 'high', waves: 2, wind: 1.4},
  storm: {quality: 'high', waves: 2, wind: 2, weather: 'storm'}, still: {quality: 'high', waves: 0, wind: 0, seconds: 8},
  closed: {quality: 'eco', closed: true, seconds: 20}
};
// Walls instead of the open sides, no swell after the start and no water that sinks into the sand.
const start = 34, walls = [
  ['if(c.x==last.x)v.x=l.y;', 'if(c.x==last.x)v.x=0.;'],
  ['if(c.y==last.y)v.y=', 'if(c.y==last.y)v.y=surfGrid.z>' + start + '.?0.:'],
  ['max(zl,zo)):right;', 'max(zl,zo)):0.;'],
  ['if(c.x==last.x)right=left;', 'if(c.x==last.x)right=0.;'],
  ['if(zo>0.)h=', 'if(false)h=']
];

// Runs in the page.
async function measure({start, seconds = 25, mesh, closed, ...settings}) {
  await studio.open({waves: 1, wind: 1, ...settings}, ['surf', 'water']);
  const {T, room} = studio, {renderer, world, parts: [surf, water]} = room, rate = 30;
  const seen = world.scene.getObjectByName('water').material.uniforms;
  const picture = (map, type, rows = map.image.height, index = 0, target = map.renderTarget) => {
    const data = new type(map.image.width * rows * 4);
    renderer.readRenderTargetPixels(target, 0, 0, map.image.width, rows, data, undefined, index);
    return data;
  };
  const half = Float32Array.from({length: 65536}, (_, v) => {
    const e = v >> 10 & 31, m = v & 1023;
    return (v >> 15 ? -1 : 1) * (e === 31 ? m ? NaN : Infinity : e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24);
  });
  const n = {columns: 0, falls: 0, again: 0, back: 0, jumps: 0, leaps: 0, wrong: 0, fronts: 0, lost: 0, pairs: 0, parted: 0, folded: 0};
  const falls = [], levels = [];
  let tracks, flow, times = 0, above;

  // The waves of one column. Not counted: the copy beside a change of slot, and a wave that fades into another one.
  function crests() {
    const map = seen.surfLines.value, w = map.image.width, d = picture(map, Float32Array);
    const place = picture(surf.waves.textures[0], Float32Array, 6, 0, surf.waves), clock = picture(surf.waves.textures[1], Float32Array, 6, 1, surf.waves);
    return {w, at: x => [0, 1, 2, 3, 4, 5].map(k => {
      const i = (3 * k * w + x) * 4, j = i + w * 4, own = (k * w + x) * 4;
      return {s: d[i], speed: d[i + 1], height: d[i + 2], life: d[i + 3], tau: d[j], hidden: place[own + 3] > 0 && clock[own + 1] >= 0 ? 0 : 1};
    })};
  }
  function follow(frame) {
    const {w, at} = crests(), found = [];
    tracks ??= Array.from({length: w}, () => []);
    for (let x = Math.round(w * .2); x < w * .8; x++) {
      const all = at(x), mine = tracks[x];
      n.wrong += all.filter(one => !Object.values(one).every(Number.isFinite)).length;
      found[x] = all.filter(one => one.life > .02);
      for (const one of found[x]) {
        if (one.hidden) continue;
        n.columns++;
        // The same wave lies where its speed has brought it. Its slot may have changed.
        let old, near = .45;
        for (const track of mine) {
          const miss = Math.abs(one.s - track.s + track.speed / rate);
          if (track.frame < frame && miss < near) { near = miss; old = track; }
        }
        if (!old) mine.push(old = {falls: 0});
        else if (old.frame === frame - 1) {
          if (old.tau > -1.9 && one.tau < old.tau - .02) n.back++;
          if (Math.min(one.life, old.life) > .3) {
            if (near > .15) n.jumps++;
            if (Math.abs(one.height - old.height) > .03 + .12 * one.height) n.leaps++;
          }
        }
        if (old.tau < 0 && one.tau >= 0 && one.tau < 4 && one.life > .1) { n.falls++; if (old.falls++) n.again++; }
        Object.assign(old, one, {frame});
      }
      // A wave that is hidden for a moment is remembered.
      for (const track of mine) if (track.frame < frame) track.s -= track.speed / rate;
      tracks[x] = mine.filter(track => frame - track.frame < 2.5 * rate && track.s > 8);
    }
    return found;
  }
  // The water itself, without knowing the waves: steep fronts, both currents, the mean level.
  function look(found) {
    const map = seen.surfLayers.value, w = map.image.width, h = map.image.height / 5, d = picture(map, Uint16Array), cell = 72 / w, r = Math.round(.7 / cell);
    const get = (layer, x, y, part) => half[d[((layer * h + y) * w + x) * 4 + part]];
    let sum = 0;
    for (let i = 0; i < w * h; i++) sum += half[d[i * 4]];
    levels.push(sum / w / h);
    for (let i = 0; i < d.length; i += 4) if ((d[i] >> 10 & 31) === 31 || (d[i + 1] >> 10 & 31) === 31) n.wrong++;
    flow ??= new Float64Array(w * h * 2);
    times++;
    for (let x = Math.round(w * .2); x < w * .8; x += 2) {
      for (let y = 0; y < h; y++) { flow[(y * w + x) * 2] += get(1, x, y, 1); flow[(y * w + x) * 2 + 1] += get(4, x, y, 1); }
      const drop = y => get(0, x, y + r, 0) - get(0, x, y - r, 0);
      let last = 0, before = null;
      for (let y = Math.round(5 / cell); y < 28 / cell; y++) {
        const one = drop(y), s = 6 + (y + .5) * cell;
        if (one < .12 || one < drop(y - 1) || one < drop(y + 1) || s - last < .8) continue;
        const known = found[x].some(crest => Math.abs(crest.s - s) < .8);
        n.fronts++;
        if (!known) n.lost++;
        // Closer together they are steps of one broken wave.
        if (before && s - before.s > 2.5) { n.pairs++; if (!known || !before.known) n.parted++; }
        if (!before || s - before.s > 2.5 || known) before = {s, known};
        last = s;
      }
    }
    flow.w = w; flow.h = h;
  }
  // Straight down on the waves whose lip is still in the air. An overhang covers a spot three times, and once
  // with its underside.
  function fold() {
    const strips = world.scene.getObjectByName('breakers');
    if (!above) {
      const material = new T.ShaderMaterial({
        vertexShader: strips.material.vertexShader, uniforms: strips.material.uniforms,
        fragmentShader: 'varying vec4 breakerIn;void main(){if(breakerIn.z>=0.)discard;gl_FragColor=vec4(.1,gl_FrontFacing?.1:0.,0.,1.);}',
        depthTest: false, depthWrite: false, side: T.DoubleSide, transparent: true, forceSinglePass: true, blending: T.AdditiveBlending
      });
      const scene = new T.Scene(), copy = new T.Mesh(strips.geometry, material), camera = new T.OrthographicCamera(-12, 12, 9, -9, .1, 50);
      copy.frustumCulled = false;
      scene.add(copy);
      camera.position.set(0, 20, -20);
      camera.up.set(0, 0, -1);
      camera.lookAt(0, 0, -20);
      above = {scene, camera, target: new T.WebGLRenderTarget(1200, 900, {depthBuffer: false})};
    }
    renderer.setRenderTarget(above.target);
    renderer.render(above.scene, above.camera);
    const d = picture(above.target.texture, Uint8Array, 900, 0, above.target);
    let count = 0;
    for (let i = 0; i < d.length; i += 4) {
      const layers = Math.round(d[i] / 25.5), one = Math.round(d[i + 1] / 25.5);
      if (layers > 2 && Math.min(one, layers - one) > 0) count++;
    }
    n.folded = Math.max(n.folded, count);
    // The points of the strips: how far the tip of the lip is from the water under it, in heights of the wave.
    const map = strips.material.uniforms.breakerSpots.value, w = map.image.width, rows = map.image.height / 12;
    const [spots, inner, waves] = [0, 1, 2].map(i => picture(map, Float32Array, 6 * rows, i));
    for (let k = 0; k < 6; k++) for (let x = 0; x < w; x += 2) {
      const at = row => ((k * rows + row) * w + x) * 4, tau = inner[at(0) + 2], height = waves[at(0)];
      if (waves[at(0) + 2] < .9 || height < .2 || tau >= 0 || tau < -.6) continue;
      let tip = 0, most = 0, best = 0, hollow = 0;
      for (let row = 1; row < rows; row++) {
        const z = spots[at(row) + 2];
        if (z > spots[at(most) + 2]) most = row;
        else if (spots[at(most) + 2] - z > best) { best = spots[at(most) + 2] - z; tip = most; hollow = row; }
      }
      if (best < .12 * height) continue;
      // The way from the tip to the nearest place of the face under it.
      const [z, y] = [spots[at(tip) + 2], spots[at(tip) + 1]];
      let near = 9;
      for (let row = hollow; row < rows - 1; row++) {
        const [a, b, c, d] = [spots[at(row) + 2], spots[at(row) + 1], spots[at(row + 1) + 2], spots[at(row + 1) + 1]];
        const part = Math.max(0, Math.min(1, ((z - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1)));
        near = Math.min(near, Math.hypot(a + part * (c - a) - z, b + part * (d - b) - y));
      }
      falls.push([tau, near / height]);
    }
  }

  room.seek(start);
  for (let frame = 0; frame < seconds * rate; frame++) {
    if (frame) room.step(1 / rate);
    surf.draw();
    const found = follow(frame);
    if (frame % 10 === 0) look(found);
    if (mesh && frame % 6 === 0) { water.draw(); fold(); }
  }
  // A straight line through all lips in the air: how far from the water they are at tau = 0.
  const mean = part => falls.reduce((sum, one) => sum + part(one), 0) / falls.length;
  const [tau, gap] = [mean(one => one[0]), mean(one => one[1])], speed = mean(one => (one[0] - tau) * (one[1] - gap)) / mean(one => (one[0] - tau) ** 2);
  // Over the bar, s 20 to 27: share of the places with the surface going ashore over an undertow.
  let opposed = 0, places = 0;
  for (let x = Math.round(flow.w * .2); x < flow.w * .8; x += 2) for (let y = Math.round(14 * flow.w / 72); y < 21 * flow.w / 72; y++) {
    const i = (y * flow.w + x) * 2;
    places++;
    if (flow[i] / times > .02 && flow[i + 1] / times < -.02) opposed++;
  }
  above?.target.dispose();
  room.dispose();
  return {...n, opposed: opposed / places, drift: levels[levels.length - 1] - levels[0], swing: Math.max(...levels) - Math.min(...levels),
    ...mesh && {lips: falls.length, speed, landing: gap - speed * tau}, mesh, closed};
}

// What is wrong with a case, in words.
function faults(name, r) {
  const list = [], share = (a, b) => a / Math.max(1, b);
  const must = (good, text) => { if (!good) list.push(name + ': ' + text); };
  must(r.wrong === 0, r.wrong + ' values are no numbers');
  if (name === 'still') {
    must(r.falls + r.fronts + r.columns === 0, 'something breaks without waves');
    return list;
  }
  // Metres of water over the whole tank: one is about .14 percent of its volume.
  if (r.closed) must(Math.abs(r.drift) < .001, 'the closed tank gains or loses water, ' + (1000 * r.drift).toFixed(2) + ' mm');
  else must(r.swing < .15, 'the water runs away, its mean level moves by ' + r.swing.toFixed(3) + ' m');
  must(r.falls > (name === 'small' ? 100 : 300), 'hardly any wave breaks: ' + r.falls);
  // Between walls the waves run to and fro, the rest is only asked of the open sea.
  if (r.closed) return list;
  must(share(r.again, r.falls) < .005, r.again + ' of ' + r.falls + ' falls are the second one of the same wave');
  must(share(r.back, r.columns) < .0001, 'the clock of a wave runs back ' + r.back + ' times');
  must(share(r.jumps, r.columns) < .0003, 'a front jumps ' + r.jumps + ' times');
  must(share(r.leaps, r.columns) < .0003, 'a height jumps ' + r.leaps + ' times');
  must(share(r.lost, r.fronts) < .04, r.lost + ' of ' + r.fronts + ' steep fronts have no wave');
  must(r.pairs > (name === 'small' ? 20 : 300) && share(r.parted, r.pairs) < .04, r.parted + ' of ' + r.pairs + ' pairs of fronts are not followed both');
  must(r.opposed > .25, 'the undertow is missing: only over ' + (100 * r.opposed).toFixed(0) + ' percent of the bar');
  if (r.mesh) {
    must(r.folded > 400, 'no lip hangs over: ' + r.folded);
    must(r.lips > 100, 'hardly any lip is seen in the air: ' + r.lips);
    must(r.speed < -.15 && r.landing < .2, // the drawn lip ends about an eighth of the height short of the water
      `the lip does not come down on the water: ${r.landing.toFixed(2)} heights away at the blow, ${r.speed.toFixed(2)} per unit of its clock`);
  }
  return list;
}

// patches: pairs of texts, one stands for the other in the shaders.
async function run(names = Object.keys(cases), {patches = [], studio = path.join(__dirname, 'studio.js'), page: code = measure} = {}) {
  const dir = path.join(__dirname, '../.cache/check-surf'), html = path.join(dir, 'index.html');
  fs.mkdirSync(dir, {recursive: true});
  bundleFile(studio, path.join(dir, 'studio.js'));
  fs.writeFileSync(html, '<canvas id="scene"></canvas><script src="studio.js"></script>');
  const browser = await chromium.launch(options), wrong = [];
  try {
    for (const name of names) {
      const page = await browser.newPage({viewport: {width: 1280, height: 720}}), pairs = [...patches, ...cases[name].closed ? walls : []], began = Date.now();
      await page.addInitScript(pairs => {
        const {shaderSource} = WebGL2RenderingContext.prototype;
        globalThis.waiting = new Set(pairs.map(([from]) => from));
        WebGL2RenderingContext.prototype.shaderSource = function (shader, text) {
          for (const [from, to] of pairs) if (text.includes(from)) { text = text.replace(from, () => to); waiting.delete(from); }
          return shaderSource.call(this, shader, text);
        };
      }, pairs);
      await page.goto(pathToFileURL(html).href);
      const result = await page.evaluate(code, {start, ...cases[name]});
      assert.deepEqual(await page.evaluate(() => [...waiting]), [], 'These lines of the shaders have changed');
      await page.close();
      console.log(name.padEnd(7) + ((Date.now() - began) / 1000).toFixed(0).padStart(3) + ' s ',
        Object.entries(result).filter(([, v]) => typeof v === 'number').map(([k, v]) => k + ' ' + +v.toFixed(4)).join(', '));
      wrong.push(...faults(name, result));
    }
  } finally { await browser.close(); }
  return wrong;
}
module.exports = {run, measure, cases};
if (require.main === module) run(process.argv.length > 2 ? process.argv.slice(2) : undefined).then(wrong => {
  if (wrong.length) { console.error('FAIL\n' + wrong.join('\n')); process.exitCode = 1; } else console.log('PASS surf');
}).catch(error => { console.error(error); process.exitCode = 1; });
