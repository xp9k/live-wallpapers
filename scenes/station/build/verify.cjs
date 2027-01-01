'use strict';
// Checks of the station for build/verify.cjs. In Chromium: Lively menu, limits, light by the time of
// day, clouds, wind and still air, animals, fireflies, frame rate, pauses, quality, resize, a lost
// video card and a computer without WebGL 2.
const assert = require('node:assert/strict');
const path = require('node:path');
const {defaults, choices} = require('../src/modules/settings.js');
const {cat, poses} = require('../src/modules/animals/cat.js');
const {watch, meetings, owlFaults, joints, light, allowed} = require('./motion.cjs');

const id = 'org.xp9k.station', pictures = ['thumbnail.jpg', 'preview.gif'];
const saved = ['wind Double 1', 'light Double 1', 'clouds String some', 'animals String some', 'fireflies Double 60',
  'quality String ultra', 'fps Double 30', 'timeMode String auto', 'hour Double 14', 'paused Bool false', 'autoPause Bool true'];

// Every walk and every turn of the cat on the platform, and every crossing between the limb and the roof, for some hours of
// its life. Lengths in centimetres of the cat on the ground, in pixels of the painting on the limb.
function checkCat() {
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const feet = ['pawN', 'pawF', 'toeN', 'toeF'];
  for (const pose of [poses.sit, poses.wash]) {
    for (const side of ['N', 'F']) {
      const thigh = 'thigh' + side;
      assert.ok(pose[thigh][3] <= poses.stand[thigh][3], 'Seated thigh swells beyond its standing width');
      for (const [a, b] of [['knee', 'hock'], ['hock', 'heel'], ['heel', 'toe']]) {
        const length = p => distance(p[a + side], p[b + side]);
        assert.ok(Math.abs(length(pose) - length(poses.stand)) < .01, 'Seated cat changed length of ' + a + ' to ' + b);
      }
    }
  }
  for (const hour of [12, 17.6, 22]) {
    const animal = cat();
    let ground = null, branch = null, steps = 0, crossings = 0;
    for (let frame = 0; frame < 1200 * 24; frame++) {
      const state = animal.at(frame / 24, light(hour), {animals: 'many'}, () => hour), where = `at ${hour}:00, frame ${frame}`;
      const goes = state && (state.act === 'walk' || state.act === 'turn');
      if (state && !state.high && state.act !== 'pounce') {
        const {pose} = state;
        const planted = feet.filter(key => pose[key][1] <= (key.startsWith('paw') ? 1.901 : 1.701));
        assert.ok(planted.length >= 2, 'Cat lost support on the platform ' + where);
      }
      if (goes && !state.high) {
        const {pose, scale} = state, now = joints(state);
        assert.ok(Math.min(pose.toeN[1], pose.toeF[1]) <= 1.701, 'Both hind paws of the cat lifted ' + where);
        for (const side of ['N', 'F']) {
          assert.ok(Math.abs(distance(pose['shoulder' + side], pose['elbow' + side]) - 6.65) < .01, 'Cat upper arm stretched ' + where);
          assert.ok(Math.abs(distance(pose['elbow' + side], pose['wrist' + side]) - 6.45) < .01, 'Cat forearm stretched ' + where);
          assert.ok(Math.abs(distance(pose['wrist' + side], pose['paw' + side]) - 2.8) < .01, 'Cat wrist stretched ' + where);
          assert.ok(Math.abs(distance(pose['knee' + side], pose['hock' + side]) - 7.8) < .01, 'Cat shin stretched ' + where);
          assert.ok(Math.abs(distance(pose['hock' + side], pose['heel' + side]) - 4.4) < .01, 'Cat hock stretched ' + where);
          for (const rear of ['toeN', 'toeF']) {
            assert.ok(distance(pose['paw' + side], pose[rear]) > 4, 'Cat stepped on a front paw ' + where);
          }
        }
        for (const key of feet) {
          const last = ground?.[key], height = key.startsWith('paw') ? 1.901 : 1.701;
          if (last && Math.max(last.high, now[key].high) <= height) assert.ok(Math.hypot(now[key].x - last.x, now[key].y - last.y) / scale < .2, `Cat ${key} slid ${where}`);
        }
        ground = now;
        steps++;
      } else ground = null;
      if (goes && state.high && state.x >= 1050 && state.x <= 1160) {
        // Measured in the picture, after the whole drawing has tilted.
        const now = {points: joints(state), lean: state.lean};
        if (branch) {
          const shift = key => Math.hypot(now.points[key].x - branch.points[key].x, now.points[key].y - branch.points[key].y);
          const planted = feet.filter(key => shift(key) < .01);
          assert.ok(planted.length >= 2, 'Cat lost footing ' + where);
          for (const key of planted) assert.ok(now.points[key].x <= 1085 || now.points[key].x >= 1095, 'Cat stood in the gap between roof and limb ' + where);
          assert.ok(shift('head') < 2.1 && shift('tail5') < 3.3, 'Cat head or tail jumped ' + where);
          assert.ok(Math.max(shift('elbowN'), shift('elbowF')) < 6, 'Cat elbow jumped ' + where);
          assert.ok(Math.abs(now.lean - branch.lean) < 2.2, 'Cat tilted abruptly ' + where);
        } else crossings++;
        branch = now;
      } else branch = null;
    }
    assert.ok(steps > 1000 && crossings >= 2, `The cat hardly moved at ${hour}:00: ${steps} pictures, ${crossings} crossings`);
  }
}
// All animals, picture by picture: see motion.cjs.
function checkMotion() {
  const faults = new Map(), acts = watch({hours: [8, 12, 18.4, 22], seconds: 900}, (kind, value, name, act, where) => {
    if (value <= allowed(kind, name, act)) return;
    const key = `${kind} of ${name}, ${act}`;
    if (!(faults.get(key)?.value >= value)) faults.set(key, {value, where});
  });
  assert.deepEqual([...faults].map(([key, {value, where}]) => `${key}: ${value.toFixed(2)} at ${where}`), [], 'Movements of the animals');
  assert.deepEqual(meetings({hours: [8, 12, 18.4, 22], seconds: 900}).slice(0, 8), [], 'Animals in one another');
  assert.deepEqual(owlFaults({hours: [19.2, 22], seconds: 3600}).slice(0, 8), [], 'The owl');
  return Object.values(acts).reduce((sum, list) => sum + Object.keys(list).length, 0);
}

async function check({browser, url, out, json}) {
  checkCat();
  const acts = checkMotion();
  const menu = json('LivelyProperties.json');
  assert.deepEqual(Object.keys(menu), ['timeMode', 'hours', 'minutes', 'clouds', 'animals', 'fireflies', 'wind', 'light', 'quality', 'fps', 'paused']);
  const page = await browser.newPage({viewport: {width: 1280, height: 720}});
  const errors = [], requests = [], done = ['movements of the animals in ' + acts + ' acts'], faults = [];
  // Faults of the picture itself are gathered: one run tells all of them.
  const expect = (good, text) => { if (!good) faults.push(text); };
  const watch = target => {
    target.on('pageerror', error => errors.push(error.message));
    target.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  };
  watch(page);
  page.on('request', request => { if (!request.url().startsWith('data:')) requests.push(request.url()); });
  const stats = () => page.evaluate(() => stationWallpaper.getStats());
  const ready = () => page.waitForFunction(() => window.stationWallpaper?.getStats().ready, null, {timeout: 120000});
  const configure = values => page.evaluate(v => stationWallpaper.configure(v), values);
  // Lively sends every saved value after the page has loaded.
  const lively = values => page.evaluate(v => { for (const [name, value] of Object.entries(v)) livelyPropertyListener(name, value); }, values);
  // Mean colour 0..255 of a part [left, top, right, bottom] of a moment. Of several moments: how much
  // the last differs from the first in the mean, and how many pixels differ clearly. Read in the task
  // that drew the picture.
  const look = (moments, part = [0, 0, 1, 1]) => page.evaluate(([moments, [left, top, right, bottom]]) => {
    const copy = document.createElement('canvas'), scene = document.getElementById('scene');
    const w = copy.width = 1280, h = copy.height = 720, context = copy.getContext('2d', {willReadFrequently: true});
    const [a, ...rest] = moments.map(({time, ...values}) => {
      stationWallpaper.configure(values);
      stationWallpaper.seek(time);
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
  const clock = await page.evaluate(() => { const d = new Date(); return [stationWallpaper.getStats().hour, d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600]; });
  assert.ok(Math.abs(clock[0] - clock[1]) < 3 / 3600, 'The clock of the computer: ' + clock);
  await lively({paused: true, wind: 150, light: 120, clouds: 3, animals: 1, fireflies: 90, quality: 0, timeMode: 1, hours: 21, minutes: 30, fps: 24});
  now = await stats();
  assert.deepEqual(now.settings, {wind: 1.5, light: 1.2, clouds: 'many', animals: 'few', fireflies: 90, quality: 'eco', fps: 24, timeMode: 'manual', hour: 21.5});
  assert.deepEqual([now.hour, now.paused], [21.5, true]);
  await lively({hours: 13});
  assert.equal((await stats()).hour, 13.5);
  await lively({minutes: 7});
  assert.equal((await stats()).hour, (13 * 60 + 7) / 60);
  await lively({minutes: 30, hours: 21});
  await lively({quality: 99, animals: -1, clouds: 1.5, hours: null, minutes: null, unknown: 10, toString: 1});
  await configure({wind: -1, light: 9, fireflies: 1000, fps: 0, quality: 'invalid', clouds: 5, animals: 'x', hour: 'x'});
  now = await stats();
  assert.deepEqual([now.settings, now.hour],
    [{wind: 0, light: 1.5, clouds: 'many', animals: 'few', fireflies: 160, quality: 'eco', fps: 8, timeMode: 'manual', hour: 21.5}, 21.5], 'Limits and wrong values');
  // "cycle" was the only short day of older versions.
  for (const [timeMode, minutes, name = timeMode] of [['day5', 5], ['day10', 10], ['day30', 30], ['cycle', 5, 'day5']]) {
    await configure({timeMode, hour: 17});
    await page.evaluate(time => stationWallpaper.seek(time), minutes * 60 * 7 / 24);
    now = await stats();
    assert.deepEqual([now.settings.timeMode, now.hour], [name, 0], `A day in ${minutes} minutes`);
  }
  done.push('Lively menu, limits, computer clock');

  // Light by the hour: day, warm evening, dusk, blue night.
  const light = {};
  for (const hour of [0, 6.4, 12, 17.5, 22]) light[hour] = await look({...at, hour});
  const text = 'Light by the hour: ' + JSON.stringify(light);
  expect(light[12].mean > 90 && light[12].mean < 190 && light[0].mean > 12 && light[12].mean > light[0].mean * 2, text);
  for (const hour of [0, 22]) expect(light[hour].blue > light[hour].red * 1.4 && light[hour].blue > light[hour].green * 1.03, 'Blue night. ' + text);
  expect(light[17.5].red > light[17.5].blue * 1.25 && light[12].red < light[12].blue * 1.15, 'Warm evening. ' + text);
  expect(light[6.4].red > light[6.4].blue, 'Warm morning. ' + text);
  // Nobody may see a jump, also when the sun gives way to the moon and back, and at midnight.
  for (const hour of [0, 5.39, 6, 9, 12, 16.8, 17.5, 18.1, 18.74, 20, 23.99]) {
    const {change} = await look([{...at, hour}, {hour: (hour + .02) % 24, time: 8}]);
    expect(change < 1.6, `Light jumps at ${hour}: ${change}`);
  }
  done.push('light by time');

  // The more clouds, the whiter the sky at noon.
  const cover = [], sky = [.15, .02, .42, .42];
  for (const clouds of choices.clouds) cover.push((await look({...at, hour: 12, clouds}, sky)).red);
  expect(cover.at(-1) > cover[0] + 12 && cover.every((white, k) => !k || white > cover[k - 1]), 'Amount of clouds: ' + cover);
  done.push('clouds');

  // The wind moves crowns, ivy and grass. Without it the same moment is the same picture, and
  // nothing stirs from one moment to the next.
  const quiet = {...at, hour: 12, animals: 'none', fireflies: 0, clouds: 'none'};
  for (const [name, part] of Object.entries({crowns: [.6, .02, 1, .3], grass: [.08, .75, .22, .99], ivy: [.65, .78, .75, .92]})) {
    const [windy, calm] = [await look([{...quiet, wind: 1}, {time: 8.7}], part), await look([{...quiet, wind: 0}, {time: 8.7}], part)];
    expect(windy.change > 1 && calm.change < windy.change / 4, `Wind, ${name}: ${[windy.change, calm.change]}`);
  }
  // Compare the same gust with still air. The conifers behind the left branch
  // bend at the tips, with much less motion where they meet the lower wood.
  const gust = [{...quiet, hour: 14, time: .45, wind: 0}, {time: .45, wind: 2}];
  const motion = async (x, y, w, h) => (await look(gust, [x/1280, y/720, (x+w)/1280, (y+h)/720])).change;
  const branch = await motion(183, 225, 28, 30), tip = await motion(209, 248, 17, 20), base = await motion(211, 287, 26, 10);
  expect(tip > 1 && tip < branch * .45 && base < tip * .35, `Conifers in a gust: ${[branch, tip, base]}`);
  // Another moment in between leaves nothing behind.
  for (const still of [{...at, hour: 12, wind: 0}, {...at, hour: 22, wind: 0}, {...at, hour: 15, wind: 1.3}]) {
    const {change} = await look([still, {time: 71}, still]);
    expect(change === 0, `The same moment must be the same picture, at ${still.hour}, wind ${still.wind}: ${change}`);
  }
  done.push('wind and still air');

  // Animals are small and come one by one: some of these moments must show them. Fireflies fly at night only.
  const seen = [];
  for (const [hour, time] of [[9, 12], [12, 40], [15, 75], [17, 110], [21.5, 30]]) {
    seen.push((await look([{...at, hour, time, wind: 0, fireflies: 0, animals: 'none'}, {animals: 'many', time}])).clear);
  }
  expect(seen.filter(pixels => pixels > 40).length >= 3, 'Pixels of animals: ' + seen);
  const flies = async hour => (await look([{...at, hour, wind: 0, animals: 'none', fireflies: 0}, {fireflies: 160, time: 8}])).clear;
  const [byNight, byDay] = [await flies(22), await flies(12)];
  expect(byNight > 150 && byDay === 0, 'Pixels of fireflies by night and by day: ' + [byNight, byDay]);
  done.push('animals and fireflies');

  // Two pauses, of the user and of the host. The chosen frame rate is an upper limit.
  // Even at the lowest one the time must not run slower.
  await configure({...defaults, timeMode: 'manual', quality: 'eco', fps: 8});
  await page.evaluate(() => { stationWallpaper.pause(false); wallpaperPropertyListener.setPaused(true); });
  assert.equal((await stats()).paused, true);
  await page.evaluate(() => livelyWallpaperPlaybackChanged('{"IsPaused":false}'));
  const start = await stats();
  await page.waitForTimeout(3000);
  await page.evaluate(() => stationWallpaper.pause(true));
  const end = await stats();
  const [drawn, passed] = [end.frames - start.frames, end.time - start.time];
  assert.ok(drawn > 5 && drawn < 30 && passed > 2 && passed < 4, `${drawn} frames in 3 s, ${passed.toFixed(2)} s on the clock of the scene`);
  await page.waitForTimeout(300);
  assert.deepEqual([(await stats()).time, (await stats()).frames], [end.time, end.frames], 'Paused scene must not be drawn');
  done.push(`frame rate (${drawn} frames in 3 s at 8), pauses`);

  // Every quality shows the same picture, with fewer pixels, leaves and blades.
  await page.setViewportSize({width: 1920, height: 1080});
  await page.waitForFunction(() => stationWallpaper.getStats().resolution[0] === 1600);
  const sizes = [], means = [];
  for (const quality of choices.quality) {
    means.push((await look({...at, quality})).mean);
    sizes.push((await stats()).resolution.join('x'));
  }
  assert.deepEqual(sizes, ['1600x900', '1920x1080', '1920x1080'], 'Resolution by quality');
  assert.ok(means.every(mean => Math.abs(mean / means[2] - 1) < .04), 'Light by quality: ' + means);
  await page.setViewportSize({width: 3840, height: 2160});
  await page.waitForFunction(() => String(stationWallpaper.getStats().resolution) === '3840,2160');
  assert.ok((await look(at)).mean > 60, 'Black at 4K');
  done.push('quality');

  for (const [width, height] of [[1080, 1920], [2560, 1080], [1280, 720]]) {
    await page.setViewportSize({width, height});
    await page.waitForFunction(size => String(stationWallpaper.getStats().resolution) === size, width + ',' + height);
    assert.ok((await look(at)).mean > 60, 'Black at ' + width + 'x' + height);
    await page.screenshot({path: path.join(out, width + 'x' + height + '.jpg'), animations: 'disabled'});
  }
  for (const hour of [6.4, 17.5, 22]) {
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
  await page.waitForFunction(() => !stationWallpaper.getStats().ready);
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
  await page.evaluate(() => stationWallpaper.destroy());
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
  const picture = await old.evaluate(() => ({ready: stationWallpaper.getStats().ready, width: document.getElementById('still').naturalWidth,
    scene: getComputedStyle(document.getElementById('scene')).opacity}));
  assert.ok(!picture.ready && picture.width > 0 && picture.scene === '0', 'Without WebGL 2 the still picture stays: ' + JSON.stringify(picture));
  done.push('still picture without WebGL 2');

  assert.deepEqual(errors, []);
  assert.deepEqual(faults, [], 'The picture');
  console.log('PASS station: ' + done.join(', '));
}
module.exports = {id, pictures, saved, check};
