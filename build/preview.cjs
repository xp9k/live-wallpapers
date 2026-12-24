'use strict';
// docs/preview.gif of a scene: a whole day, from noon to noon, in twelve seconds. The picture of
// the scene in the README and in the Lively library. node build/preview.cjs [scene...]
// Build machine only: Playwright Chromium and gifski (in .cache/gifski/win, PATH or GIFSKI).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {spawnSync} = require('node:child_process');
const {chromium, options} = require('./browser.cjs');
const {bundle} = require('./page.cjs');
const {root, plan} = require('./scenes.cjs');

const fps = 12, frames = 144, width = 640, height = 360, limit = 8 << 20;
const own = path.join(root, '.cache/gifski/win/gifski.exe');
const encoder = process.env.GIFSKI || (fs.existsSync(own) ? own : 'gifski');

async function record(browser, one) {
  const {key, home, page: {api}, preview} = one;
  const directory = path.join(root, '.cache/preview-frames', key), output = path.join(home, 'docs/preview.gif');
  fs.rmSync(directory, {recursive: true, force: true});
  fs.mkdirSync(directory, {recursive: true});
  bundle(one);
  // Drawn twice as large: the encoder makes the edges smooth.
  const page = await browser.newPage({viewport: {width: width * 2, height: height * 2}});
  const errors = [], files = [];
  page.on('pageerror', error => errors.push(error.message));
  // The clock of the animation belongs to this script: a frame is drawn when it is asked for.
  await page.addInitScript(() => {
    let waiting = new Map(), last = 0, now = 0;
    window.requestAnimationFrame = run => { waiting.set(++last, run); return last; };
    window.cancelAnimationFrame = id => waiting.delete(id);
    window.advance = ms => {
      const due = waiting;
      waiting = new Map();
      now += ms;
      for (const run of due.values()) run(now);
    };
  });
  await page.goto(pathToFileURL(path.join(home, 'src/index.html')).href + '?' + preview.query);
  await page.waitForFunction(api => { const p = window[api]; return p && (p.getStats ?? p.stats)().ready; }, api, {timeout: 120000, polling: 100});
  const light = [];
  for (let i = -1; i < frames; i++) {
    const minutes = (12 * 60 + Math.max(0, i) * 24 * 60 / frames) % (24 * 60);
    const picture = await page.evaluate(([api, minutes, first, step]) => {
      const p = window[api], whole = Math.floor(minutes / 60);
      // Only the reef keeps minutes apart.
      p.configure({timeMode: 'manual', ...'minute' in (p.stats?.() ?? {}) ? {hour: whole, minute: minutes % 60} : {hour: minutes / 60}});
      // Before the first frame the scene comes to life. The soft light of the cave follows the
      // hour over several drawings of the same moment.
      if (p.seek) {
        const time = p.getStats().time + (first ? 0 : step / 1000);
        for (let k = 0; k < 13; k++) p.seek(time);
      } else for (let k = 0; k < (first ? 60 : 1); k++) advance(step);
      const scene = document.querySelector('canvas'), copy = document.createElement('canvas');
      const data = scene.toDataURL('image/png');
      copy.width = 32; copy.height = 18;
      const context = copy.getContext('2d');
      context.drawImage(scene, 0, 0, 32, 18);
      return {data, mean: context.getImageData(0, 0, 32, 18).data.reduce((sum, v, k) => k % 4 < 3 ? sum + v : sum, 0) / (32 * 18 * 3)};
    }, [api, minutes, i < 0, 1000 / fps]);
    if (i < 0) continue;
    files.push(path.join(directory, String(i).padStart(3, '0') + '.png'));
    fs.writeFileSync(files.at(-1), Buffer.from(picture.data.split(',')[1], 'base64'));
    light.push(picture.mean);
  }
  await page.close();
  assert.deepEqual(errors, []);
  assert.ok(light[0] > light[frames / 2] * 1.5, `${key}: noon must be brighter than midnight: ${[light[0], light[frames / 2]]}`);
  const result = spawnSync(encoder, ['--quiet', '--fps', String(fps), '--width', String(width), '--height', String(height),
    '--quality', String(preview.gif ?? 80), '--repeat', '0', '--output', output, ...files], {encoding: 'utf8', timeout: 300000});
  if (result.status !== 0) throw new Error(result.stderr || String(result.error));
  const {size} = fs.statSync(output);
  console.log(`${key}: ${frames} frames, ${width}x${height}, ${(size / 1048576).toFixed(1)} MiB, light at noon ${light[0].toFixed(0)}, at midnight ${light[frames / 2].toFixed(0)}`);
  assert.ok(size < limit, key + ': the preview is too large, lower "gif" in scene.cjs');
}

(async () => {
  if (spawnSync(encoder, ['--version']).status !== 0) throw new Error('gifski not found. Set GIFSKI to its executable.');
  const {scenes} = plan(process.argv.slice(2));
  const browser = await chromium.launch(options);
  try { for (const one of scenes) await record(browser, one); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
