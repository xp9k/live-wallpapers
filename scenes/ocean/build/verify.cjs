'use strict';
// Checks of the reef for build/verify.cjs. In Chromium: exact time by the computer clock and by
// hand, settings from Lively and Wallpaper Engine, no controls on the page. Both versions of the
// scene (3D and 2.5D): light by time, frame rate, pause, resize, lost video card, the switch between them.
const assert = require('node:assert/strict');
const path = require('node:path');
const schema = require('../src/settings.json');
const keys = Object.keys(schema).sort();

const id = 'org.xp9k.oceanparadise', pictures = ['preview.jpg', 'preview.gif'], extra = ['project.json', 'LICENSE.txt'];
const saved = ['mode String 3d', 'timeMode String auto', 'hour Int 9', 'minute Int 30', 'quality String auto',
  'resolution String full', 'edges String smooth', 'water String full', 'fps Int 30', 'autoPause Bool true'];

async function check({browser, url, out, json}) {
  const lively = json('LivelyProperties.json'), engine = json('project.json').general.properties;
  assert.deepEqual(Object.keys(lively).sort(), keys);
  assert.deepEqual(Object.keys(engine).sort(), keys);
  const page = await browser.newPage({viewport: {width: 960, height: 540}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  const requests = [];
  page.on('request', request => requests.push(path.posix.basename(new URL(request.url()).pathname)));
  const stats = () => page.evaluate(() => oceanParadise.stats());
  const frame = async () => {
    const {frames} = await stats();
    await page.waitForFunction(n => oceanParadise.stats().frames > n + 1, frames, {timeout: 60000});
    return stats();
  };
  const shot = async file => {
    await frame();
    return page.screenshot({path: path.join(out, file)});
  };
  const luma = async png => page.evaluate(async data => {
    const image = new Image(); image.src = 'data:image/png;base64,' + data; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = 96; canvas.height = 54;
    const context = canvas.getContext('2d'); context.drawImage(image, 0, 0, 96, 54);
    const pixels = context.getImageData(0, 0, 96, 54).data;
    let sum = 0; for (let i = 0; i < pixels.length; i += 4) sum += pixels[i] + pixels[i + 1] + pixels[i + 2];
    return sum / (96 * 54 * 765);
  }, png.toString('base64'));
  const open = async query => {
    await page.goto(url + query);
    await page.waitForFunction(() => window.oceanParadise?.stats().ready, null, {timeout: 60000});
    return frame();
  };

  // The clock of the computer, to the second.
  let now = await open('');
  const clock = await page.evaluate(() => {
    const d = new Date();
    return {drawn: oceanParadise.stats().time, hour: d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600};
  });
  assert.equal(now.timeMode, 'auto');
  assert.ok(Math.abs(clock.hour - clock.drawn) < 3 / 3600, `Clock: ${JSON.stringify(clock)}`);
  await page.clock.setFixedTime(new Date(2026, 11, 22, 17, 42, 30));
  assert.ok(Math.abs((await frame()).time - (17 + 42.5 / 60)) < 1e-6, 'Exact time, no shift');

  // Nothing on the page reacts to double click or keys.
  const before = await page.evaluate(() => document.body.innerHTML);
  await page.mouse.dblclick(480, 270);
  for (const key of ['t', 'Escape', 'ArrowLeft', 'ArrowRight']) await page.keyboard.press(key);
  assert.equal(await page.evaluate(() => document.body.innerHTML), before);
  assert.equal(await page.locator('button,input,select,section').count(), 0);
  assert.equal((await frame()).timeMode, 'auto');

  // Lively sends every saved value on load, then changes one by one.
  await page.evaluate(p => { for (const [n, v] of Object.entries(p)) livelyPropertyListener(n, v.value); }, lively);
  now = await frame();
  for (const key of keys) assert.equal(now[key], schema[key].default, 'Lively default: ' + key);
  await page.evaluate(() => {
    livelyPropertyListener('timeMode', 1); livelyPropertyListener('hour', 23); livelyPropertyListener('minute', 7);
    livelyPropertyListener('quality', 1); livelyPropertyListener('parallax', false);
  });
  now = await frame();
  assert.deepEqual([now.timeMode, now.hour, now.minute, now.quality, now.parallax], ['manual', 23, 7, 'low', false]);
  assert.equal(now.time, 23 + 7 / 60);
  // Wrong payloads are ignored, -1 has no special meaning.
  await page.evaluate(() => {
    livelyPropertyListener('quality', 99); livelyPropertyListener('minute', null); livelyPropertyListener('toString', 1);
    livelyPropertyListener('hour', -1);
  });
  now = await frame();
  assert.deepEqual([now.timeMode, now.hour, now.minute, now.quality], ['manual', 0, 7, 'low']);

  // Wallpaper Engine sends the same values in one object.
  await page.evaluate(p => wallpaperPropertyListener.applyUserProperties(p), engine);
  now = await frame();
  for (const key of keys) assert.equal(now[key], schema[key].default, 'Wallpaper Engine default: ' + key);

  assert.ok(requests.includes('scene.js') && !requests.includes('picture.js'), '3D loads only its own version: ' + requests);

  // What both versions of the scene must do.
  async function checkScene(mode) {
    // Light by the time of day.
    const at = async (hour, minute) => {
      await page.evaluate(v => oceanParadise.configure({timeMode: 'manual', quality: 'low', ...v}), {hour, minute});
      return luma(await shot(`time-${mode}-${hour}-${minute}.png`));
    };
    const day = await at(12, 0), sunset = await at(17, 45), night = await at(23, 0);
    assert.ok(day > sunset && sunset > night, `Light: ${[day, sunset, night]}`);

    // The frame rate is a limit: a display that refreshes faster must not cost more.
    const rate = async fps => {
      await page.evaluate(v => oceanParadise.configure({quality: 'low', fps: v}), fps);
      await frame();
      return page.evaluate(async () => {
        const from = oceanParadise.stats().frames, start = performance.now();
        await new Promise(done => setTimeout(done, 3000));
        return (oceanParadise.stats().frames - from) / (performance.now() - start) * 1000;
      });
    };
    const slow = await rate(15), usual = await rate(30);
    assert.ok(slow > 10 && slow < 16.5 && usual > slow * 1.4 && usual < 32, `Frame rate: ${[slow, usual]}`);

    await page.evaluate(() => wallpaperPropertyListener.setPaused(true));
    const paused = await stats();
    await page.waitForTimeout(400);
    assert.equal((await stats()).frames, paused.frames, 'Paused scene must not be drawn');
    await page.evaluate(() => livelyWallpaperPlaybackChanged('{"IsPaused":false}'));
    await page.setViewportSize({width: 540, height: 960});
    await frame();
    assert.equal(await page.evaluate(() => document.querySelector('canvas').getContext('webgl2').getError()), 0);

    for (const quality of Object.keys(schema.quality.options)) {
      await page.evaluate(v => oceanParadise.configure({hour: 12, quality: v}), quality);
      assert.ok(await luma(await shot(`shape-${mode}.png`)) > .1, mode + ' is not black: ' + quality);
    }
    // The lighter settings show the same reef. The 2.5D version leaves them alone.
    const whole = await luma(await shot(`shape-${mode}.png`));
    for (const lighter of [{edges: 'plain'}, {water: 'simple'}, {resolution: 'low'}]) {
      await page.evaluate(v => oceanParadise.configure(v), lighter);
      const now = await luma(await shot(`shape-${mode}.png`));
      assert.ok(Math.abs(now / whole - 1) < .06, `${mode}, ${JSON.stringify(lighter)}: ${[whole, now]}`);
    }
    await page.setViewportSize({width: 1920, height: 1080});
    const size = resolution => page.evaluate(v => {
      oceanParadise.configure({resolution: v});
      const {width, height} = document.querySelector('canvas');
      return width + 'x' + height;
    }, resolution);
    assert.deepEqual([await size('medium'), await size('low'), await size('full')],
      mode === '3d' ? ['1440x810', '1280x720', '1920x1080'] : Array(3).fill('1920x1080'), mode + ': resolution');
    await page.evaluate(() => oceanParadise.configure({edges: 'smooth', water: 'full'}));
    await page.setViewportSize({width: 540, height: 960});
    // The video card takes everything away and comes back.
    const bright = await luma(await shot(`shape-${mode}.png`));
    await page.evaluate(() => { window.card = document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); card.loseContext(); });
    await page.waitForFunction(() => !oceanParadise.stats().ready);
    await page.evaluate(() => card.restoreContext());
    await page.waitForFunction(() => oceanParadise.stats().ready, null, {timeout: 60000});
    assert.ok(Math.abs(await luma(await shot(`shape-${mode}.png`)) / bright - 1) < .15, mode + ': the picture after the loss');
    await page.setViewportSize({width: 960, height: 540});
  }
  await checkScene('3d');

  // The 2.5D version starts without the three-dimensional reef.
  requests.length = 0;
  now = await open('?mode=2.5d');
  assert.equal(now.mode, '2.5d');
  await checkScene('2.5d');
  assert.ok(requests.includes('picture.js') && !requests.includes('scene.js'), '2.5D loads only its own version: ' + requests);

  // Lively and Wallpaper Engine switch the version while the page runs, other settings stay.
  await open('');
  await page.evaluate(() => { livelyPropertyListener('quality', 1); livelyPropertyListener('mode', 1); });
  const taken = async mode => {
    await page.waitForFunction(mode => oceanParadise.stats().ready && oceanParadise.stats().mode === mode, mode, {timeout: 60000});
    const {quality, mode: own} = await frame();
    assert.deepEqual([quality, own], ['low', mode]);
    assert.equal(await page.locator('canvas').count(), 1);
  };
  await taken('2.5d');
  // The page starts with the version that was chosen last.
  assert.equal((await open('')).mode, '2.5d');
  await page.evaluate(() => wallpaperPropertyListener.applyUserProperties({mode: {value: 0}, quality: {value: 1}}));
  await taken('3d');
  // A quick change of mind while the other version is being loaded.
  await page.evaluate(() => { for (const mode of ['2.5d', '3d', '2.5d']) oceanParadise.configure({mode}); });
  await taken('2.5d');
  await page.evaluate(() => oceanParadise.configure({mode: '3d'}));
  await taken('3d');

  now = await open('?time=17:20&quality=high&fps=60&parallax=0');
  assert.deepEqual([now.timeMode, now.hour, now.minute, now.quality, now.level, now.fps, now.parallax], ['manual', 17, 20, 'high', 'high', 60, false]);
  assert.deepEqual(errors, []);
  console.log('PASS ocean: exact clock, manual time, no controls on the page, Lively and Wallpaper Engine settings, 3D and 2.5D: light by time, frame rate, pause, resize, lost video card, switch');
}
module.exports = {id, pictures, extra, saved, check};
