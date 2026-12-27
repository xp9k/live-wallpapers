'use strict';
// Checks of the castle for build/verify.cjs. In Chromium: Lively menu, limits, light by the time of
// day, lamps at night, clouds, snowfall, wind and still air, frame rate, pauses, quality, resize, a lost
// video card and a computer without WebGL 2.
const assert = require('node:assert/strict');
const path = require('node:path');
const {defaults, choices} = require('../src/modules/settings.js');

const id = 'org.xp9k.castle', pictures = ['thumbnail.jpg', 'preview.gif'];
const saved = ['wind Double 0.6', 'light Double 1', 'clouds String some', 'snowfall String some', 'garland String show',
  'quality String ultra', 'fps Double 30', 'timeMode String auto', 'hour Double 14', 'paused Bool false', 'autoPause Bool true'];

async function check({browser, url, out, json}) {
  const menu = json('LivelyProperties.json');
  assert.deepEqual(Object.keys(menu), ['timeMode', 'hours', 'minutes', 'clouds', 'snowfall', 'garland', 'wind', 'light', 'quality', 'fps', 'paused']);
  const page = await browser.newPage({viewport: {width: 1280, height: 720}});
  const errors = [], requests = [], done = [], faults = [];
  // Faults of the picture itself are gathered: one run tells all of them.
  const expect = (good, text) => { if (!good) faults.push(text); };
  const watch = target => {
    target.on('pageerror', error => errors.push(error.message));
    target.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  };
  watch(page);
  page.on('request', request => { if (!request.url().startsWith('data:')) requests.push(request.url()); });
  const stats = () => page.evaluate(() => castleWallpaper.getStats());
  const ready = () => page.waitForFunction(() => window.castleWallpaper?.getStats().ready, null, {timeout: 120000});
  const configure = values => page.evaluate(v => castleWallpaper.configure(v), values);
  // Lively sends every saved value after the page has loaded.
  const lively = values => page.evaluate(v => { for (const [name, value] of Object.entries(v)) livelyPropertyListener(name, value); }, values);
  // Mean colour 0..255 of a part [left, top, right, bottom] of a moment. Of several moments: how much
  // the last differs from the first in the mean, and how many pixels differ clearly. Read in the task
  // that drew the picture.
  const look = (moments, part = [0, 0, 1, 1]) => page.evaluate(([moments, [left, top, right, bottom]]) => {
    const copy = document.createElement('canvas'), scene = document.getElementById('scene');
    const w = copy.width = 1280, h = copy.height = 720, context = copy.getContext('2d', {willReadFrequently: true});
    const [a, ...rest] = moments.map(({time, ...values}) => {
      castleWallpaper.configure(values);
      castleWallpaper.seek(time);
      context.drawImage(scene, 0, 0, w, h);
      return context.getImageData(left * w, top * h, (right - left) * w, (bottom - top) * h).data;
    });
    const b = rest.pop(), colour = [0, 0, 0], count = a.length / 4;
    let change = 0, clear = 0;
    for (let i = 0; i < a.length; i += 4) {
      let most = 0;
      for (let k = 0; k < 3; k++) {
        colour[k] += a[i + k] / count;
        if (b) { const by = Math.abs(a[i + k] - b[i + k]); change += by / count / 3; most = Math.max(most, by); }
      }
      if (most > 16) clear++;
    }
    const [red, green, blue] = colour;
    return {red, green, blue, mean: (red + green + blue) / 3, change, clear};
  }, [[moments].flat(), part]);
  const at = {...defaults, timeMode: 'manual', time: 8};

  // The saved values of the menu, its limits, and the hour.
  await page.goto(url + '?hour=19&time=4.1&paused=1');
  await ready();
  let now = await stats();
  assert.deepEqual([now.paused, now.settings.timeMode, now.time, now.hour, now.scale], [true, 'manual', 4.1, 19, 1]);
  await lively(Object.fromEntries(Object.entries(menu).map(([name, item]) => [name, item.value])));
  now = await stats();
  assert.deepEqual(now.settings, defaults, 'The Lively menu starts with the defaults of the scene');
  assert.equal(now.paused, false);
  const clock = await page.evaluate(() => { const d = new Date(); return [castleWallpaper.getStats().hour, d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600]; });
  assert.ok(Math.abs(clock[0] - clock[1]) < 3 / 3600, 'The clock of the computer: ' + clock);
  await lively({paused: true, wind: 150, light: 120, clouds: 3, snowfall: 5, garland: 2, quality: 0, timeMode: 1, hours: 21, minutes: 30, fps: 24});
  now = await stats();
  assert.deepEqual(now.settings, {wind: 1.5, light: 1.2, clouds: 'many', snowfall: 'storm', garland: 'chase', quality: 'eco', fps: 24, timeMode: 'manual', hour: 21.5});
  assert.deepEqual([now.hour, now.paused], [21.5, true]);
  await lively({hours: 13});
  assert.equal((await stats()).hour, 13.5);
  await lively({minutes: 7});
  assert.equal((await stats()).hour, (13 * 60 + 7) / 60);
  await lively({minutes: 30, hours: 21});
  await lively({quality: 99, snowfall: -1, garland: 9, clouds: 1.5, hours: null, minutes: null, unknown: 10, toString: 1});
  await configure({wind: -1, light: 9, fps: 0, quality: 'invalid', clouds: 5, snowfall: 'x', garland: 'x', hour: 'x'});
  now = await stats();
  assert.deepEqual([now.settings, now.hour],
    [{wind: 0, light: 1.5, clouds: 'many', snowfall: 'storm', garland: 'chase', quality: 'eco', fps: 8, timeMode: 'manual', hour: 21.5}, 21.5], 'Limits and wrong values');
  for (const [timeMode, minutes] of [['day5', 5], ['day10', 10], ['day30', 30]]) {
    await configure({timeMode, hour: 17});
    await page.evaluate(time => castleWallpaper.seek(time), minutes * 60 * 7 / 24);
    now = await stats();
    assert.deepEqual([now.settings.timeMode, now.hour], [timeMode, 0], `A day in ${minutes} minutes`);
  }
  done.push('Lively menu, limits, computer clock');

  // Light by the hour: a bright day, a blue night in which the snow stays visible.
  const clear = {...at, snowfall: 'none', clouds: 'none', wind: 0}, light = {};
  for (const hour of [0, 7.6, 12, 16.6, 22]) light[hour] = await look({...clear, hour});
  const text = 'Light by the hour: ' + JSON.stringify(light);
  expect(light[12].mean > 90 && light[12].mean < 200 && light[0].mean > 14 && light[12].mean > light[0].mean * 1.8, text);
  // Sky and snow of the courtyard are blue at night, the windows of the hall are warm.
  const sky = [.3, .02, .5, .12], hall = [.62, .54, .75, .68];
  const night = await look({...clear, hour: 0}, sky), windows = await look({...clear, hour: 0}, hall), noon = await look({...clear, hour: 12}, hall);
  expect(night.blue > night.red * 1.3, 'Blue night sky: ' + JSON.stringify(night));
  expect(windows.red / windows.blue > 1.25 * noon.red / noon.blue, 'Lamps at night: ' + JSON.stringify([windows, noon]));
  // Nobody may see a jump, also when the sun gives way to the moon and back, and at midnight.
  for (let hour = 0; hour < 24; hour += .5) {
    const {change} = await look([{...clear, hour}, {hour: (hour + .02) % 24, time: 8}]);
    expect(change < 1.6, `Light jumps at ${hour}: ${change}`);
  }
  done.push('light by time, lamps at night');

  // The more clouds, the less blue the sky at noon.
  const cover = [];
  for (const clouds of choices.clouds) { const c = await look({...clear, hour: 12, clouds}, sky); cover.push(c.blue / c.red); }
  expect(cover.at(-1) < cover[0] - .05 && cover.every((blue, k) => !k || blue < cover[k - 1] + .02), 'Amount of clouds: ' + cover);
  done.push('clouds');

  // Up to heavy snow every step moves more of the picture than the one before, none leaves it still.
  // From there on flakes stand out less from the white air: they stay as many, and the hall fades step by step.
  const moved = [];
  for (const snowfall of choices.snowfall) moved.push((await look([{...at, hour: 14, clouds: 'none', wind: 0, snowfall}, {time: 8.2}])).change);
  const heavy = choices.snowfall.indexOf('heavy');
  expect(moved[0] < .02 && moved.every((by, k) => !k || by > (k > heavy ? moved[heavy] * .85 : moved[k - 1])), 'Amount of snow: ' + moved);
  const seen = [];
  for (const snowfall of choices.snowfall) {
    const moment = {...at, hour: 14, clouds: 'none', wind: 0, snowfall};
    seen.push((await look([moment], [.40, .86, .66, .97])).mean - (await look([moment], [.69, .60, .86, .70])).mean);
  }
  expect(seen.every((by, k) => !k || by < seen[k - 1] * (k < heavy ? 1 : .9)), 'Sight in the snow: ' + seen);
  // The far castle fades in a severe storm, but the picture never becomes empty.
  const contrast = async snowfall => (await look([{...at, hour: 14, snowfall, wind: 1.5}, {time: 8.05}])).mean;
  expect(await contrast('storm') > 60, 'A storm by day is not dark');
  done.push('snowfall');

  // The wind moves fir and lanterns. Without it nothing stirs, and the same moment is the same picture.
  const quiet = {...clear, hour: 12}, windy = await look([{...quiet, wind: 1.5}, {time: 8.7}]), calm = await look([quiet, {time: 8.7}]);
  expect(windy.change > .05 && calm.change < windy.change / 4, 'Wind: ' + [windy.change, calm.change]);
  for (const still of [{...clear, hour: 12}, {...at, hour: 22, wind: 0}, {...at, hour: 15, wind: 1.3, snowfall: 'storm'}]) {
    const {change} = await look([still, {time: 71}, still]);
    // The card may round a star or two by one step.
    expect(change < 1e-4, `The same moment must be the same picture, at ${still.hour}, wind ${still.wind}: ${change}`);
  }
  done.push('wind and still air');

  // Two pauses, of the user and of the host. The chosen frame rate is an upper limit.
  // Even at the lowest one the time must not run slower.
  await configure({...defaults, timeMode: 'manual', quality: 'eco', fps: 8});
  await page.evaluate(() => { castleWallpaper.pause(false); wallpaperPropertyListener.setPaused(true); });
  assert.equal((await stats()).paused, true);
  await page.evaluate(() => livelyWallpaperPlaybackChanged('{"IsPaused":false}'));
  const start = await stats();
  await page.waitForTimeout(3000);
  await page.evaluate(() => castleWallpaper.pause(true));
  const end = await stats();
  const [drawn, passed] = [end.frames - start.frames, end.time - start.time];
  assert.ok(drawn > 5 && drawn < 30 && passed > 2 && passed < 4, `${drawn} frames in 3 s, ${passed.toFixed(2)} s on the clock of the scene`);
  await page.waitForTimeout(300);
  assert.deepEqual([(await stats()).time, (await stats()).frames], [end.time, end.frames], 'Paused scene must not be drawn');
  done.push(`frame rate (${drawn} frames in 3 s at 8), pauses`);

  // Every quality shows the same picture, with fewer pixels and flakes.
  await page.setViewportSize({width: 1920, height: 1080});
  await page.waitForFunction(() => castleWallpaper.getStats().resolution[0] === 1600);
  const sizes = [], means = [];
  for (const quality of choices.quality) {
    means.push((await look({...at, quality})).mean);
    sizes.push((await stats()).resolution.join('x'));
  }
  assert.deepEqual(sizes, ['1600x900', '1920x1080', '1920x1080'], 'Resolution by quality');
  assert.ok(means.every(mean => Math.abs(mean / means[2] - 1) < .04), 'Light by quality: ' + means);
  await page.setViewportSize({width: 3840, height: 2160});
  await page.waitForFunction(() => String(castleWallpaper.getStats().resolution) === '3840,2160');
  assert.ok((await look(at)).mean > 60, 'Black at 4K');
  done.push('quality');

  for (const [width, height] of [[1080, 1920], [2560, 1080], [1280, 720]]) {
    await page.setViewportSize({width, height});
    await page.waitForFunction(size => String(castleWallpaper.getStats().resolution) === size, width + ',' + height);
    assert.ok((await look(at)).mean > 60, 'Black at ' + width + 'x' + height);
    await page.screenshot({path: path.join(out, width + 'x' + height + '.jpg'), animations: 'disabled'});
  }
  for (const hour of [7.6, 16.8, 22]) {
    await look({...at, hour});
    await page.screenshot({path: path.join(out, String(hour).replace('.', '_') + '.jpg'), animations: 'disabled'});
  }
  done.push('resize');

  // The video card takes everything away and comes back.
  const before = await look(at);
  await page.evaluate(() => {
    window.card = document.getElementById('scene').getContext('webgl2').getExtension('WEBGL_lose_context');
    card.loseContext();
  });
  await page.waitForFunction(() => !castleWallpaper.getStats().ready);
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
  const after = await look(at);
  assert.ok(Math.abs(after.mean / before.mean - 1) < .01, `Restored picture: ${[before.mean, after.mean]}`);
  await page.evaluate(() => castleWallpaper.destroy());
  assert.equal((await stats()).ready, false);
  const folder = url.slice(0, url.lastIndexOf('/') + 1);
  assert.deepEqual([...new Set(requests.map(file => file.replace(folder, '').split('?')[0]))].sort(), ['index.html', 'main.js', 'picture.js', 'still.jpg', 'style.css'],
    'Everything comes from the archive');
  done.push('restored video card');

  const old = await browser.newPage({viewport: {width: 1280, height: 720}});
  watch(old);
  await old.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await old.goto(url);
  await old.waitForFunction(() => !document.documentElement.classList.contains('loading'));
  const picture = await old.evaluate(() => ({ready: castleWallpaper.getStats().ready, width: document.getElementById('still').naturalWidth,
    scene: getComputedStyle(document.getElementById('scene')).opacity}));
  assert.ok(!picture.ready && picture.width > 0 && picture.scene === '0', 'Without WebGL 2 the still picture stays: ' + JSON.stringify(picture));
  done.push('still picture without WebGL 2');

  assert.deepEqual(errors, []);
  assert.deepEqual(faults, [], 'The picture');
  console.log('PASS castle: ' + done.join(', '));
}
module.exports = {id, pictures, saved, check};
