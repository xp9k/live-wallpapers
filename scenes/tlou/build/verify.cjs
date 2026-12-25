'use strict';
// Checks of the room for build/verify.cjs. In Chromium: Lively menu, limits, both versions of the
// scene (light by time, fireflies, frame rate, pause, resize, a lost video card), the switch between
// them and a computer without WebGL 2.
const assert = require('node:assert/strict');
const path = require('node:path');
const {defaults} = require('../src/modules/settings.js');

const id = 'org.tlou.stillalive', pictures = ['thumbnail.jpg', 'preview.gif'];
const saved = ['wind Double 1', 'light Double 1', 'dust Double 1.4', 'quality String ultra', 'fps Double 60', 'timeMode String auto',
  'hour Double 13', 'fireflies Double 24', 'mode String 3d', 'load String free',
  'resolution String full', 'haze String full', 'shadows String full', 'paused Bool false', 'autoPause Bool true'];

async function check({browser, url, out, json}) {
  const menu = json('LivelyProperties.json');
  assert.deepEqual(Object.keys(menu), ['mode', 'timeMode', 'hours', 'minutes', 'fireflies', 'wind', 'light', 'dust', 'quality',
    'load', 'resolution', 'haze', 'shadows', 'fps', 'paused']);
  const page = await browser.newPage({viewport: {width: 1280, height: 720}});
  const errors = [], requests = [];
  page.on('request', request => requests.push(path.posix.basename(new URL(request.url()).pathname)));
  const watch = target => {
    target.on('pageerror', error => errors.push(error.message));
    target.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  };
  watch(page);
  const stats = () => page.evaluate(() => tlouWallpaper.getStats());
  const ready = () => page.waitForFunction(() => window.tlouWallpaper?.getStats().ready, null, {timeout: 120000});
  const configure = values => page.evaluate(v => tlouWallpaper.configure(v), values);
  // Lively sends every saved value after the page has loaded.
  const lively = values => page.evaluate(v => { for (const [name, value] of Object.entries(v)) livelyPropertyListener(name, value); }, values);
  // Mean brightness of a part of the picture, read in the task that drew it.
  const brightness = (values, [x, y, w, h] = [0, 0, 1, 1]) => page.evaluate(([values, x, y, w, h]) => {
    tlouWallpaper.configure(values);
    tlouWallpaper.seek(19);
    const scene = document.getElementById('scene'), copy = document.createElement('canvas');
    copy.width = scene.width * w; copy.height = scene.height * h;
    const context = copy.getContext('2d');
    context.drawImage(scene, -scene.width * x, -scene.height * y);
    const {data} = context.getImageData(0, 0, copy.width, copy.height);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2];
    return sum / (data.length / 4 * 765);
  }, [values, x, y, w, h]);
  // Mean and largest difference of a part of the picture between two moments, 0..255.
  const change = (values, area, moments = [19, 22]) => page.evaluate(([values, [x, y, w, h], moments]) => {
    tlouWallpaper.configure(values);
    const scene = document.getElementById('scene'), copy = document.createElement('canvas');
    copy.width = Math.round(scene.width * w); copy.height = Math.round(scene.height * h);
    const context = copy.getContext('2d', {willReadFrequently: true});
    const [a, b] = moments.map(moment => {
      tlouWallpaper.seek(moment);
      context.drawImage(scene, -Math.round(scene.width * x), -Math.round(scene.height * y));
      return context.getImageData(0, 0, copy.width, copy.height).data;
    });
    let sum = 0, most = 0;
    for (let i = 0; i < a.length; i++) {
      const difference = Math.abs(a[i] - b[i]);
      sum += difference;
      most = Math.max(most, difference);
    }
    return {mean: sum / (a.length * .75), most};
  }, [values, area, moments]);
  const normal = {timeMode: 'manual', quality: 'high', load: 'free', resolution: 'full', haze: 'full', shadows: 'full', wind: 1, light: 1, dust: 0, fireflies: 0};

  // What both versions of the scene must do.
  async function checkScene(mode, screenshot) {
    const day = await brightness({...normal, hour: 13}), night = await brightness({hour: 1});
    assert.ok(day > .05 && night < day * .5, `${mode}: night must be darker than midday: ${[day, night]}`);
    const glass = [.5, 0, .3, .8], glow = {};
    for (const [hour, fireflies] of [[1, 0], [1, 64], [13, 0], [13, 64]]) glow[`${hour}/${fireflies}`] = await brightness({hour, fireflies}, glass);
    assert.ok(glow['1/64'] > glow['1/0'] * 1.003, mode + ': fireflies must glow at night: ' + JSON.stringify(glow));
    assert.ok(Math.abs(glow['13/64'] / glow['13/0'] - 1) < .002, mode + ': fireflies must be invisible by day: ' + JSON.stringify(glow));

    // Two pauses, of the user and of the host. The chosen frame rate is an upper limit.
    await configure({quality: 'eco', fps: 15});
    await page.evaluate(() => { tlouWallpaper.pause(false); wallpaperPropertyListener.setPaused(true); });
    assert.equal((await stats()).paused, true);
    await page.evaluate(() => wallpaperPropertyListener.setPaused(false));
    const {frames, time} = await stats();
    await page.waitForTimeout(3000);
    await page.evaluate(() => tlouWallpaper.pause(true));
    now = await stats();
    assert.ok(now.time > time && now.frames > frames + 5 && now.frames < frames + 50, `${mode}, frame rate: ${now.frames - frames} frames in 3 s`);
    await page.waitForTimeout(300);
    assert.deepEqual([(await stats()).time, (await stats()).frames], [now.time, now.frames], mode + ': paused scene must not be drawn');

    // The cheaper picture shows the same room.
    const usual = await brightness({quality: 'ultra', hour: 13});
    for (const cheap of [{haze: 'simple'}, {shadows: 'simple'}, {resolution: 'low'}, {haze: 'full', shadows: 'full', resolution: 'full'}]) {
      const now = await brightness(cheap);
      assert.ok(Math.abs(now / usual - 1) < .03, `${mode}, ${JSON.stringify(cheap)}: ${[usual, now]}`);
    }
    // The resolution follows its setting. The 2.5D version leaves all of this alone.
    await page.setViewportSize({width: 1920, height: 1080});
    const size = async values => { await configure(values); return (await stats()).resolution.join('x'); };
    assert.deepEqual([await size({resolution: 'medium'}), await size({resolution: 'low'}), await size({load: 'least'}), await size({resolution: 'full', load: 'free'})],
      mode === '3D' ? ['1440x810', '1280x720', '1280x720', '1920x1080'] : Array(4).fill('1920x1080'), mode + ': resolution');
    // A limit of the load keeps the resolution above 720 lines and the rate below 30.
    if (mode === '3D') {
      await configure({load: 'least', fps: 60});
      await page.evaluate(() => tlouWallpaper.pause(false));
      await page.waitForTimeout(8000);
      const begun = await stats();
      await page.waitForTimeout(3000);
      await page.evaluate(() => tlouWallpaper.pause(true));
      const limited = await stats();
      assert.ok(Math.min(...limited.resolution) >= 719 && limited.frames - begun.frames < 100, `${mode}, least load: ${JSON.stringify(limited)}`);
    }
    await page.setViewportSize({width: 1280, height: 720});
    await configure({quality: 'ultra', hour: 13, load: 'free'});
    await page.setViewportSize({width: 720, height: 1280});
    await page.waitForFunction(() => String(tlouWallpaper.getStats().resolution) === '720,1280');
    await page.setViewportSize({width: 1280, height: 720});
    await page.waitForFunction(() => String(tlouWallpaper.getStats().resolution) === '1280,720');
    await page.screenshot({path: path.join(out, screenshot), animations: 'disabled'});

    // The video card takes everything away and comes back.
    const before = await brightness({});
    await page.evaluate(() => {
      window.card = document.getElementById('scene').getContext('webgl2').getExtension('WEBGL_lose_context');
      card.loseContext();
    });
    await page.waitForFunction(() => !tlouWallpaper.getStats().ready);
    await page.evaluate(() => card.restoreContext());
    await ready();
    const after = await brightness({});
    assert.ok(Math.abs(after / before - 1) < .01, `${mode}, restored picture: ${[before, after]}`);
  }

  await page.goto(url + '?paused=1&time=19&hour=13');
  await ready();
  let now = await stats();
  assert.deepEqual([now.paused, now.settings.timeMode, now.hour, now.time.toFixed(3)], [true, 'manual', 13, '19.000']);
  await lively(Object.fromEntries(Object.entries(menu).map(([name, item]) => [name, item.value])));
  now = await stats();
  assert.deepEqual(now.settings, defaults, 'The Lively menu starts with the defaults of the scene');
  assert.equal(now.paused, false);
  const saved = {timeMode: 1, hours: 21, minutes: 30, fireflies: 40, wind: 75, light: 125, dust: 50, quality: 0, load: 2, resolution: 1, haze: 1, shadows: 1, fps: 24, paused: true};
  await page.goto(url);
  await ready();
  await lively(saved);
  now = await stats();
  assert.deepEqual(now.settings, {wind: .75, light: 1.25, dust: .5, quality: 'eco', fps: 24, timeMode: 'manual', hour: 21.5, fireflies: 40, mode: '3d',
    load: 'low', resolution: 'medium', haze: 'simple', shadows: 'simple'});
  assert.deepEqual([now.hour, now.paused], [21.5, true]);
  await lively({quality: 99, hour: null, unknown: 10, toString: 1});
  await configure({wind: 9, dust: -1, light: 'x', fps: null});
  now = await stats();
  assert.deepEqual([now.settings.quality, now.hour, now.settings.wind, now.settings.dust, now.settings.light, now.settings.fps],
    ['eco', 21.5, 2, 0, 1.25, 24], 'Limits and wrong values');

  await checkScene('3D', 'scene-windows.png');
  assert.ok(requests.includes('room.js') && !requests.includes('picture.js'), '3D must load only its own version: ' + requests);
  await page.evaluate(() => tlouWallpaper.destroy());
  assert.equal((await stats()).ready, false);

  // The 2.5D version opens without the three-dimensional room.
  requests.length = 0;
  await page.goto(url + '?mode=2.5d&paused=1&time=19&hour=13');
  await ready();
  now = await stats();
  assert.deepEqual([now.paused, now.settings.mode, now.hour, now.time.toFixed(3)], [true, '2.5d', 13, '19.000']);
  await checkScene('2.5D', 'scene-windows-2.5d.png');
  assert.ok(requests.includes('picture.js') && !requests.includes('room.js'), '2.5D must load only its own version: ' + requests);

  // Wind moves the left curtain. The solid bars of the window stand still.
  const curtain = [.35, .1, .2, .7], bar = [.575, .25, .012, .15];
  const calm = await change({...normal, hour: 13, wind: 0}, curtain), windy = await change({wind: 1}, curtain);
  assert.ok(windy.mean > .3 && windy.mean > calm.mean * 4, 'Wind must move the curtain: ' + JSON.stringify({calm, windy}));
  const solid = await change({wind: 1}, bar);
  assert.ok(solid.mean < 1.5 && solid.most <= 4, 'Window bars must not move: ' + JSON.stringify(solid));

  // The other version takes over at the same moment with the same settings.
  await configure({quality: 'eco', wind: .75, fireflies: 40, fps: 24});
  for (const mode of ['3d', '2.5d']) {
    await page.evaluate(() => tlouWallpaper.seek(33));
    const kept = await stats();
    assert.equal(await page.evaluate(mode => {
      tlouWallpaper.configure({mode});
      return tlouWallpaper.getStats().ready;
    }, mode), false, 'The other version has to load: ' + mode);
    await ready();
    now = await stats();
    assert.deepEqual([now.settings, now.paused, now.time.toFixed(3)], [{...kept.settings, mode}, true, '33.000']);
    assert.ok(await brightness({hour: 13}) > .05, 'Empty picture after the switch to ' + mode);
  }
  await page.goto(url);
  await ready();
  await lively({mode: 1, ...saved});
  await ready();
  now = await stats();
  assert.deepEqual(now.settings, {wind: .75, light: 1.25, dust: .5, quality: 'eco', fps: 24, timeMode: 'manual', hour: 21.5, fireflies: 40, mode: '2.5d',
    load: 'low', resolution: 'medium', haze: 'simple', shadows: 'simple'});
  assert.deepEqual([now.hour, now.paused], [21.5, true]);
  await page.evaluate(() => tlouWallpaper.destroy());
  assert.equal((await stats()).ready, false);

  const old = await browser.newPage({viewport: {width: 1280, height: 720}});
  watch(old);
  await old.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await old.goto(url);
  const still = await old.evaluate(() => ({ready: tlouWallpaper.getStats().ready, width: document.getElementById('still').naturalWidth,
    scene: getComputedStyle(document.getElementById('scene')).opacity}));
  assert.ok(!still.ready && still.width > 0 && still.scene === '0', 'Without WebGL 2 the still picture stays: ' + JSON.stringify(still));

  assert.deepEqual(errors, []);
  console.log('PASS tlou: Lively menu and saved values, limits, 3D and 2.5D (light by time, fireflies, frame rate, pause, resize, restored video card), wind and solid window in 2.5D, switch of the version, still picture without WebGL 2');
}
module.exports = {id, pictures, saved, check};
