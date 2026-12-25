'use strict';
// Checks of the New Year room for build/verify.cjs. In Chromium: Lively menu, limits, light by the
// time of day, tree, window, snow, TV set, clock and calendar, frame rate, pauses, resize, a lost
// video card and a computer without WebGL 2.
const assert = require('node:assert/strict');
const path = require('node:path');
const {defaults} = require('../src/modules/settings.js');

const id = 'org.ny.livewallpaper', pictures = ['thumbnail.jpg', 'preview.gif'], extra = ['LICENSE.txt'];
const saved = ['light Double 1', 'snow Double 1', 'tv Double 1', 'twinkle Double 1', 'quality String high', 'fps Double 30',
  'timeMode String auto', 'hour Double 19', 'paused Bool false', 'autoPause Bool true'];

async function check({browser, url, out, json}) {
  const menu = json('LivelyProperties.json');
  assert.deepEqual(Object.keys(menu), ['timeMode', 'hours', 'minutes', 'snow', 'tv', 'twinkle', 'light', 'quality', 'fps', 'paused']);
  const page = await browser.newPage({viewport: {width: 1280, height: 720}});
  const errors = [];
  const watch = target => {
    target.on('pageerror', error => errors.push(error.message));
    target.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  };
  watch(page);
  const stats = () => page.evaluate(() => nyWallpaper.getStats());
  const ready = () => page.waitForFunction(() => window.nyWallpaper?.getStats().ready, null, {timeout: 120000});
  const configure = values => page.evaluate(v => nyWallpaper.configure(v), values);
  // Lively sends every saved value after the page has loaded.
  const lively = values => page.evaluate(v => { for (const [name, value] of Object.entries(v)) livelyPropertyListener(name, value); }, values);
  // Mean brightness 0..255 of parts [left, top, right, bottom] of a moment, or how much they differ
  // from another moment. Read in the task that drew the picture.
  const look = (parts, one, other) => page.evaluate(([parts, moments]) => {
    const copy = document.createElement('canvas'), scene = document.getElementById('scene');
    const w = copy.width = 1280, h = copy.height = 720, context = copy.getContext('2d', {willReadFrequently: true});
    const [a, b] = moments.map(({time, ...values}) => {
      nyWallpaper.configure(values);
      nyWallpaper.seek(time);
      context.drawImage(scene, 0, 0, w, h);
      const {data} = context.getImageData(0, 0, w, h);
      return Float32Array.from({length: w * h}, (_, i) => (data[4 * i] + data[4 * i + 1] + data[4 * i + 2]) / 3);
    });
    return parts.map(([left, top, right, bottom]) => {
      let sum = 0, count = 0;
      for (let j = Math.floor(top * h); j < bottom * h; j++) for (let i = Math.floor(left * w); i < right * w; i++, count++) {
        sum += Math.abs(a[j * w + i] - (b ? b[j * w + i] : 0));
      }
      return sum / count;
    });
  }, [parts, other ? [one, other] : [one]]);
  const whole = [0, 0, 1, 1], corner = [.8, .05, 1, .5], tree = [.05, .1, .28, .75], view = [.31, .22, .36, .5];
  const screen = [.545, .55, .6, .63], dial = [.765, .17, .79, .23], sheet = [.55, .39, .62, .47], wall = [.13, .02, .2, .05];
  const at = {...defaults, timeMode: 'manual', time: 5};

  await page.goto(url + '?hour=19&time=4.1&paused=1&date=2028-02-29');
  await ready();
  let now = await stats();
  assert.deepEqual([now.paused, now.settings.timeMode, now.time, now.hour], [true, 'manual', 4.1, 19]);
  await lively(Object.fromEntries(Object.entries(menu).map(([name, item]) => [name, item.value])));
  now = await stats();
  assert.deepEqual(now.settings, defaults, 'The Lively menu starts with the defaults of the scene');
  assert.equal(now.paused, false);
  const clock = await page.evaluate(() => { const d = new Date(); return [nyWallpaper.getStats().hour, d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600]; });
  assert.ok(Math.abs(clock[0] - clock[1]) < 3 / 3600, 'The clock of the computer: ' + clock);
  await lively({paused: true, light: 120, snow: 150, tv: 40, twinkle: 0, quality: 0, timeMode: 1, hours: 21, minutes: 30, fps: 24});
  now = await stats();
  assert.deepEqual(now.settings, {light: 1.2, snow: 1.5, tv: .4, twinkle: 0, quality: 'eco', fps: 24, timeMode: 'manual', hour: 21.5});
  assert.deepEqual([now.hour, now.paused], [21.5, true]);
  // Menus of older versions had minutes.
  await lively({hour: 780});
  assert.equal((await stats()).hour, 13);
  await lively({minutes: 7});
  assert.equal((await stats()).hour, (13 * 60 + 7) / 60);
  await lively({minutes: 30, hours: 21});
  await lively({quality: 99, hours: null, minutes: null, hour: null, unknown: 10, toString: 1});
  await configure({snow: -1, tv: 3, twinkle: 2, fps: 0, light: 'x', quality: 'invalid'});
  now = await stats();
  assert.deepEqual([now.settings.snow, now.settings.tv, now.settings.twinkle, now.settings.fps, now.settings.light, now.settings.quality, now.hour],
    [0, 2, 1, 15, 1.2, 'eco', 21.5], 'Limits and wrong values');
  await configure({timeMode: 'cycle', hour: 17});
  await page.evaluate(() => nyWallpaper.seek(35));
  assert.equal((await stats()).hour, 0, 'A day in two minutes');

  // Light by the hour: the ceiling light in the evening, the tree and the lamp at night, the window by day.
  const [night, treeNight, outsideNight] = await look([corner, tree, view], {...at, hour: 2});
  const [evening] = await look([corner], {...at, hour: 19}), [day, outsideDay] = await look([corner, view], {...at, hour: 13});
  assert.ok(night < evening * .7 && day > night * 1.5, `Light of the room: ${[night, evening, day]}`);
  assert.ok(treeNight > night * 1.6, `The tree must glow at night: ${[treeNight, night]}`);
  assert.ok(outsideDay > outsideNight * 1.8, `Daylight outside: ${[outsideDay, outsideNight]}`);
  // Nobody may see a jump, except when the residents switch the ceiling light.
  for (const hour of [0, 8, 9, 12, 15.5, 16.5, 21]) {
    const [change] = await look([whole], {...at, hour}, {hour: hour + .02, time: 5});
    assert.ok(change < 1.5, `Light jumps at ${hour}: ${change}`);
  }

  // What moves by itself, and that it can be switched off.
  const [snow, noise, still] = await look([view, screen, wall], {...at, hour: 2}, {hour: 2, time: 5.5});
  assert.ok(snow > .5 && noise > 1 && still < .6, `Snow, TV set and the still wall: ${[snow, noise, still]}`);
  const [clear] = await look([view], {...at, hour: 2, snow: 0}, {hour: 2, time: 5.5});
  assert.ok(clear < snow / 3, `Window without snow: ${[clear, snow]}`);
  // Hands of the clock. The calendar is that of the chosen day.
  const [hands] = await look([dial], {...at, hour: 2}, {hour: 2.5, time: 5});
  assert.ok(hands > .5, 'Hands of the clock: ' + hands);
  const print = () => page.evaluate(([left, top, right, bottom]) => {
    nyWallpaper.configure({timeMode: 'manual', hour: 13, light: 1, quality: 'high'});
    nyWallpaper.seek(5);
    const scene = document.getElementById('scene'), copy = document.createElement('canvas');
    copy.width = scene.width; copy.height = scene.height;
    const context = copy.getContext('2d'), {width: w, height: h} = copy;
    context.drawImage(scene, 0, 0);
    return Array.from(context.getImageData(left * w, top * h, (right - left) * w, (bottom - top) * h).data);
  }, sheet);
  const leap = await print();

  // Two pauses, of the user and of the host. The chosen frame rate is an upper limit.
  await configure({...defaults, timeMode: 'manual', quality: 'eco', fps: 15});
  await page.evaluate(() => { nyWallpaper.pause(false); wallpaperPropertyListener.setPaused(true); });
  assert.equal((await stats()).paused, true);
  await page.evaluate(() => livelyWallpaperPlaybackChanged('{"IsPaused":false}'));
  const start = await stats();
  await page.waitForTimeout(3000);
  await page.evaluate(() => nyWallpaper.pause(true));
  const end = await stats();
  assert.ok(end.time > start.time && end.frames > start.frames + 5 && end.frames < start.frames + 50, `${end.frames - start.frames} frames in 3 s`);
  await page.waitForTimeout(300);
  assert.deepEqual([(await stats()).time, (await stats()).frames], [end.time, end.frames], 'Paused scene must not be drawn');

  await configure({...at, quality: 'ultra'});
  await page.setViewportSize({width: 540, height: 960});
  await page.waitForFunction(() => String(nyWallpaper.getStats().resolution) === '540,960');
  await page.screenshot({path: path.join(out, 'portrait.jpg'), animations: 'disabled'});
  await page.setViewportSize({width: 1280, height: 720});
  await page.waitForFunction(() => String(nyWallpaper.getStats().resolution) === '1280,720');
  await page.screenshot({path: path.join(out, 'evening.jpg'), animations: 'disabled'});

  // The video card takes everything away and comes back.
  const [before] = await look([whole], at);
  await page.evaluate(() => {
    window.card = document.getElementById('scene').getContext('webgl2').getExtension('WEBGL_lose_context');
    card.loseContext();
  });
  await page.waitForFunction(() => !nyWallpaper.getStats().ready);
  await page.evaluate(() => card.restoreContext());
  // Once more, in the middle of the building.
  await page.waitForTimeout(100);
  await page.evaluate(() => {
    document.getElementById('scene').addEventListener('webglcontextlost', () => setTimeout(() => card.restoreContext()), {once: true});
    card.loseContext();
  });
  await page.waitForTimeout(100);
  await ready();
  assert.deepEqual((await stats()).resolution, [1280, 720], 'Size after two losses');
  const [after] = await look([whole], at);
  assert.ok(Math.abs(after / before - 1) < .01, `Restored picture: ${[before, after]}`);
  await page.evaluate(() => nyWallpaper.destroy());
  assert.equal((await stats()).ready, false);

  await page.goto(url + '?hour=13&time=5&paused=1&date=2027-01-01');
  await ready();
  assert.notDeepEqual(await print(), leap, 'The calendar must follow the date');

  const old = await browser.newPage({viewport: {width: 1280, height: 720}});
  watch(old);
  await old.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await old.goto(url);
  await old.waitForFunction(() => !document.documentElement.classList.contains('loading'));
  const picture = await old.evaluate(() => ({ready: nyWallpaper.getStats().ready, width: document.getElementById('still').naturalWidth,
    scene: getComputedStyle(document.getElementById('scene')).opacity}));
  assert.ok(!picture.ready && picture.width > 0 && picture.scene === '0', 'Without WebGL 2 the still picture stays: ' + JSON.stringify(picture));

  assert.deepEqual(errors, []);
  console.log('PASS ny: Lively menu, limits, computer clock, light by time, tree, snow, TV set, clock, calendar, frame rate, pauses, resize, restored video card, still picture without WebGL 2');
}
module.exports = {id, pictures, extra, saved, check};
