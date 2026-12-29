'use strict';
// Checks of the beach for build/verify.cjs. In Chromium: Lively menu, limits, both versions of the
// scene (light by time, the path of sun and moon on the water, weather, wind, surf and still air, frame
// rate, pauses, resize, a lost video card), the switch between them and a computer without WebGL 2.
const assert = require('node:assert/strict');
const path = require('node:path');
const {defaults, choices, moons} = require('../src/modules/settings.js');
const {heavens} = require('../src/modules/heavens.js');
const {climate, kinds, chance, lightning} = require('../src/modules/weather.js');
const {view, crop, bed, picturePalm} = require('../src/modules/layout.js');
const {cloudMotion, cloudWind} = require('../src/modules/cloud-motion.js');

const id = 'org.xp9k.beach', pictures = ['thumbnail.jpg', 'preview.gif'];
const saved = ['wind Double 1', 'waves Double 1', 'light Double 1', 'quality String ultra', 'fps Double 30',
  'timeMode String auto', 'hour Double 17', 'mode String 3d', 'load String free', 'resolution String full',
  'edges String smooth', 'water String full', 'sunrise Double 175', 'moon String half', 'weather String random', 'clouds String some',
  'paused Bool false', 'autoPause Bool true'];
// Where a body stands in the picture, in shares of its size.
const place = ([x, y, z]) => [.5 - x / z * view.focal / view.width, (view.horizon + y / z * view.focal) / view.height];

// The bark meets the photographed roots at (2513, 1200), even when a narrow
// frame brings the palm farther into view. The mound must meet it there too.
function checkPalm() {
  for (const [width, height] of [[16, 9], [4, 3], [9, 16], [21, 9]]) {
    const {shift, foot: [x, y, z]} = picturePalm(crop(width, height));
    const [u, v] = place([x, y - view.eye[1], z]);
    assert.ok(Math.abs(u * view.width - shift - 2513) < .01 && Math.abs(v * view.height - 1200) < .01
      && Math.abs(y - bed(x, z, x, z)) < .00001, `Palm on the sand at ${width}:${height}`);
  }
}

// The sun goes round on one circle and never turns back. It rises where the user wants it and sets on
// the opposite side: at first over the sea in the picture, on a screen of any shape. The moon goes the
// same way behind it, by its phase, and nothing else in the sky depends on the direction.
function checkSky() {
  const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
  const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
  const [x, y] = place(heavens(18).sun.to);
  for (const [width, height] of [[16, 9], [9, 16], [32, 9]]) {
    const frame = crop(width, height);
    assert.ok(x > frame.left + .02 && x < frame.left + frame.width - .02 && Math.abs(y - view.horizon / view.height) < .01, `Sunset on ${width}:${height}`);
  }
  for (let sunrise = 0; sunrise <= 360; sunrise += 40) {
    const at = (hour, moon = 'half') => heavens(hour, {sunrise, moon}), rise = at(6).sun.to, turn = sunrise * Math.PI / 180;
    const axis = cross(at(12).sun.to, at(18).sun.to), text = 'Sunrise at ' + sunrise;
    assert.ok(dot(rise, [Math.sin(turn), 0, -Math.cos(turn)]) > .9999 && dot(rise, at(18).sun.to) < -.9999, text);
    for (let hour = 0; hour < 24; hour += .25) {
      const {sun, stars, lamp, moon} = at(hour), next = at((hour + .25) % 24).sun;
      assert.ok(Math.abs(dot(sun.to, axis)) < 1e-6 && dot(cross(sun.to, next.to), axis) > 0 && dot(sun.to, next.to) > Math.cos(5 * Math.PI / 180), `${text}, ${hour}`);
      assert.ok(Math.abs(dot(stars[0], stars[1])) < 1e-6 && Math.abs(dot(stars[2], axis) - 1) < 1e-6 && Math.abs(sun.height - heavens(hour).sun.height) < 1e-9, `${text}, ${hour}: stars`);
      assert.ok(lamp === sun || sun.power === 0 && (sun.height < -7 || moon.power < 1), `${text}, ${hour}: lamp`);
      for (const [phase, behind] of Object.entries(moons)) {
        const {moon} = at(hour, phase);
        assert.ok(dot(moon.to, at((hour + 24 - behind) % 24).sun.to) > .999999 && Math.abs(dot(moon.to, moon.lit) - Math.cos(behind * Math.PI / 12)) < 1e-6
          && (moon.height > -.4 && behind || !moon.seen) && moon.power <= moon.seen + 1e-9, `${text}, ${hour}, ${phase} moon`);
      }
    }
  }
}

// The weather passes from one state into another without a jump, also when it goes by itself, and never
// brings less wind or waves than the user wants. Lightning depends on nothing but the time and has at
// most two strokes in any second.
function checkWeather() {
  // Wind is a fraction of the slider. Six times the former drift at 20%
  // gives 24 m/s across the view. Turning the clock never rewinds the sky.
  const air = {wind: .2, timeMode: 'cycle'};
  const motion = cloudMotion(air, air);
  motion.step(120);
  assert.ok(Math.abs(motion.way * cloudWind[0] - 2880) < .001);
  const firstAge = motion.age;
  assert.ok(firstAge > 360 && motion.deck === motion.way);
  for (let day = 2; day <= 7; day++) {
    motion.step(120);
    assert.ok(Math.abs(motion.age - day * firstAge) < .001);
  }
  const distance = motion.way, age = motion.age;
  air.wind = 0;
  motion.step(5);
  assert.deepEqual([motion.way, motion.age], [distance, age]);
  air.wind = .2;
  for (const mode of ['manual', 'auto', 'cycle']) {
    const before = [motion.way, motion.deck, motion.age];
    air.timeMode = mode;
    assert.deepEqual([motion.way, motion.deck, motion.age], before);
    motion.step(120);
    const travel = mode === 'cycle' ? 144 : 24;
    assert.ok(Math.abs(motion.way - before[0] - travel) < .001);
    assert.ok(Math.abs(motion.deck - before[1] - travel) < .001);
    assert.ok(Math.abs(motion.age - before[2] - (mode === 'cycle' ? firstAge : 48)) < .001);
  }
  for (const [wind, waves] of [[1, 1], [0, 0], [.4, 1.7], [2, 2]]) {
    const own = {...defaults, weather: 'sunny', wind, waves}, {now, leap, step} = climate(own);
    let before;
    const follow = text => {
      for (const name of ['level', 'cover', 'thick', 'rain', 'wind', 'waves', 'storm', 'wet']) {
        assert.ok(!before || Math.abs(now[name] - before[name]) < .05, `${text}: ${name} jumps from ${before?.[name]} to ${now[name]}`);
      }
      assert.ok(now.wind >= wind && now.waves >= waves, `${text}: less wind or waves than ${[wind, waves]}: ${[now.wind, now.waves]}`);
      before = {...now};
    };
    leap(0);
    assert.deepEqual([now.wind, now.waves, now.rain], [wind, waves, 0], 'Sunshine leaves wind and waves alone');
    let time = 0;
    for (const weather of ['storm', 'sunny', 'rain', 'changes', 'shower', 'overcast', 'storm']) {
      own.weather = weather;
      for (let i = 0; i < 1800; i++) { step(time += 1 / 30, 1 / 30); follow('To ' + weather); }
      if (weather !== 'changes') assert.equal(now.level, kinds[weather], 'One minute is enough: ' + weather);
    }
    assert.ok(wind !== 1 || now.wind > 1.2 && now.waves > 1.2, 'A storm has more wind and waves: ' + [now.wind, now.waves]);
    own.weather = 'changes';
    before = null;
    const met = new Set();
    for (let second = 0; second < 7200; second++) { leap(second); follow('Second ' + second); met.add(now.level); }
    assert.ok(Object.values(kinds).every(level => met.has(level)), 'The weather that changes by itself shows every state');
  }
  // Random weather: every state in some weeks, sunshine most, a storm least, and no way between two states is
  // shorter than two minutes. The same moment always has the same weather.
  const begin = 1.8e9, days = 60, step = 5, spent = {};
  let last = chance(begin);
  for (let second = 0; second < days * 86400; second += step) {
    const level = chance(begin + second);
    assert.ok(Math.abs(level - last) <= step / 110, 'Random weather changes suddenly at ' + second);
    if (Number.isInteger(level)) spent[level] = (spent[level] ?? 0) + step / days / 86400;
    last = level;
  }
  assert.ok(spent[0] > .3 && spent[0] < .55 && spent[4] > .03 && spent[4] < .14 && [1, 2, 3].every(level => spent[level] > .05), 'Shares of the random weather: ' + JSON.stringify(spent));
  assert.equal(chance(begin + 7777), chance(begin + 7777));
  // From sunshine to a storm and back: at once at the start, slowly after a pause of any length, quickly only
  // when the user chooses.
  const find = wanted => { let at = begin; while (chance(at) !== wanted) at += 60; return at; };
  const own = {...defaults}, clock = {at: find(kinds.storm)}, sky = climate(own, () => clock.at);
  assert.equal(own.weather, 'random', 'The weather is random by default');
  const run = seconds => { const from = sky.now.level; for (let i = 0; i < seconds * 30; i++) sky.step(0, 1 / 30); return Math.abs(sky.now.level - from); };
  sky.leap(0);
  assert.equal(sky.now.level, kinds.storm, 'The start shows the weather of the clock');
  clock.at = find(kinds.sunny);
  assert.ok(run(10) < .15, 'After a pause the storm must not end suddenly');
  clock.at = find(kinds.storm);
  sky.leap(0);
  own.weather = 'sunny';
  run(8);
  assert.equal(sky.now.level, kinds.sunny, 'The choice of the user comes quickly');
  own.weather = 'random';
  run(8);
  assert.equal(sky.now.level, kinds.storm, 'Random weather that was chosen comes quickly');
  clock.at = find(kinds.sunny);
  assert.ok(run(10) < .15, 'Then it changes slowly again');
  const rate = 50, power = Array.from({length: 6 * 3600 * rate}, (_, i) => lightning(i / rate).power), strokes = [];
  for (let i = 1; i < power.length - 1; i++) if (power[i] > .1 && power[i] > power[i - 1] && power[i] >= power[i + 1]) strokes.push(i / rate);
  assert.ok(strokes.length > 100 && strokes.every((at, k) => k < 2 || at - strokes[k - 2] > 1), 'Lightning: more than two strokes in a second');
  for (let i = power.length - 1; i > 0; i -= 997) assert.equal(lightning(i / rate).power, power[i], 'Lightning is not the same again at ' + i / rate);
}

async function check({browser, url, out, json}) {
  checkSky();
  checkPalm();
  checkWeather();
  const menu = json('LivelyProperties.json');
  assert.deepEqual(Object.keys(menu), ['mode', 'timeMode', 'hours', 'minutes', 'sunrise', 'moon', 'weather', 'clouds', 'wind', 'waves', 'light', 'quality',
    'load', 'resolution', 'edges', 'water', 'fps', 'paused']);
  const page = await browser.newPage({viewport: {width: 1280, height: 720}});
  const errors = [], requests = [];
  page.on('request', request => requests.push(path.posix.basename(new URL(request.url()).pathname)));
  const watch = target => {
    target.on('pageerror', error => errors.push(error.message));
    target.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  };
  watch(page);
  const stats = () => page.evaluate(() => beachWallpaper.getStats());
  const ready = () => page.waitForFunction(() => window.beachWallpaper?.getStats().ready, null, {timeout: 120000});
  const configure = values => page.evaluate(v => beachWallpaper.configure(v), values);
  const seek = time => page.evaluate(t => beachWallpaper.seek(t), time);
  // Lively sends every saved value after the page has loaded.
  const lively = values => page.evaluate(v => { for (const [name, value] of Object.entries(v)) livelyPropertyListener(name, value); }, values);
  // Mean brightness 0..255 of parts [x, y, width, height] of a moment, or how much they differ
  // from another moment. from: a moment before it, so that the scene begins anew. Without a time nothing is
  // moved. weights of red, green and blue: [-1, 0, 1] gives how far from grey the parts are.
  // With a fifth coordinate, compare the change in each row with its reflection about
  // that horizon. Remove the mean of each row so a change in ambient light cannot pass.
  const look = (parts, one, other, weights = [1 / 3, 1 / 3, 1 / 3]) => page.evaluate(([parts, moments, [red, green, blue]]) => {
    const copy = document.createElement('canvas'), scene = document.getElementById('scene');
    const w = copy.width = 640, h = copy.height = 360, context = copy.getContext('2d', {willReadFrequently: true});
    const [a, b] = moments.map(({from, time, ...values}) => {
      beachWallpaper.configure(values);
      beachWallpaper.seek(from);
      beachWallpaper.seek(time);
      context.drawImage(scene, 0, 0, w, h);
      const {data} = context.getImageData(0, 0, w, h);
      return Float32Array.from({length: w * h}, (_, i) => red * data[4 * i] + green * data[4 * i + 1] + blue * data[4 * i + 2]);
    });
    const change = i => Math.abs(a[i] - (b ? b[i] : 0));
    return parts.map(([x, y, width, height, horizon]) => {
      let sum = 0, count = 0, sky = 0, water = 0, both = 0;
      for (let j = Math.floor(y * h); j < (y + height) * h; j++) {
        let top = 0, bottom = 0, n = 0;
        const reflected = Math.round(2 * horizon * h - 1 - j);
        for (let i = Math.floor(x * w); i < (x + width) * w; i++) {
          const value = change(j * w + i);
          sum += value;
          count++;
          if (!horizon) continue;
          const mirror = change(reflected * w + i);
          top += value;
          bottom += mirror;
          sky += value * value;
          water += mirror * mirror;
          both += value * mirror;
          n++;
        }
        if (horizon) {
          sky -= top * top / n;
          water -= bottom * bottom / n;
          both -= top * bottom / n;
        }
      }
      return horizon ? both / Math.sqrt(sky * water) : sum / count;
    });
  }, [parts, other ? [one, other] : [one], weights]);
  const whole = [0, 0, 1, 1], normal = {...defaults, timeMode: 'manual', quality: 'high', weather: 'sunny'};

  // What both versions of the scene must do.
  async function checkScene(mode, screenshot) {
    const at = {...normal, mode, time: 9};
    const hours = {};
    for (const hour of [0, 7, 12, 17, 22]) [hours[hour]] = await look([whole], {...at, hour});
    const text = mode + ' ' + JSON.stringify(hours);
    assert.ok(hours[12] > 80 && hours[12] < 190 && hours[0] > 4 && hours[0] < hours[12] * .45, 'Light by the hour: ' + text);
    // At 07:30 the shadow crosses dry sand before reaching the sea. Use
    // still water so a crest cannot change the contrast of the shadow.
    const morning = {...at, time: 0, hour: 7.5, sunrise: 175, clouds: 'none', wind: 0, waves: 0};
    const patchAt = (x, y, w, h) => [x / 640, y / 360, w / 640, h / 360];
    if (mode === '3d') {
      const across = (x, y) => [-14, 0, 14].map(dx => patchAt(x + dx, y, 10, 4));
      const [a, sand, b, c, water, d] = await look([...across(503, 250), ...across(449, 226)], morning);
      const land = (a + b) / 2 - sand, sea = (c + d) / 2 - water;
      assert.ok(land > 12 && sea > 1 && sea < land, `Palm shadow from sand to sea: ${land}, ${sea}`);
    } else {
      const [above, base] = await look([patchAt(551, 265, 17, 5), patchAt(551, 277, 17, 5)], morning);
      assert.ok(above > base + 15, `Shadow at the photographed roots: ${above}, ${base}`);
    }
    // The lamp changes from the sun to the moon while both are down: nobody may see it.
    for (const [before, after] of [[5.39, 5.415], [18.585, 18.61]]) {
      const [change] = await look([whole], {...at, hour: before}, {...at, hour: after});
      assert.ok(change < 1.5, `${mode}: light jumps between sun and moon at ${after}: ${change}`);
    }

    // At 18:20 the solar disc has set. A bright bank can still reflect
    // in the same column for 30 seconds. Average across two minutes of
    // cloud motion at a fixed hour and also isolate the disc in clear air.
    const shine = async (hour, clouds = 'some') => {
      const [middle] = place(heavens(hour).sun.to);
      const moments = Array.from({length: clouds === 'none' ? 6 : 24}, (_, i) => 9 + 5 * i);
      let sum = 0;
      for (const time of moments) {
        const [under, left, right] = await look([0, -.05, .05].map(way => [middle + way - .005, .35, .01, .2]), {...at, hour, time, clouds});
        sum += under - (left + right) / 2;
      }
      return sum / moments.length;
    };
    const shines = [await shine(17.5), await shine(18.333), await shine(18.333, 'none')];
    assert.ok(shines[0] > 8 && shines[1] < 4 && shines[2] < 4, `${mode}: the sun on the water before and after it has set: ${shines}`);

    // The disc and its path on the water stand in one line, brighter than their surroundings.
    for (const [hour, sky_] of [[17], [22.5], [20, {moon: 'full', sunrise: 0}], [6.8, {sunrise: 0}]]) {
      const chosen = {...normal, clouds: 'none', ...sky_}, [x, y] = place(heavens(hour, chosen).lamp.to);
      const parts = [[y - .008, .016], [.36, .16]].flatMap(([top, height]) => [[x - .008, top, .016, height], [x - .17, top, .016, height]]);
      const [disc, sky, path_, sea] = await look(parts, {...at, ...chosen, mode, hour});
      assert.ok(disc > sky + 25 && path_ > sea + 8, `${mode}, sun or moon at ${hour}: ${[disc, sky, path_, sea]}`);
    }

    // The more clouds, the whiter the sky at noon.
    const cover = [];
    for (const clouds of choices.clouds) cover.push((await look([[0, 0, .6, .33]], {...at, hour: 12, clouds}))[0]);
    assert.ok(cover.every((white, k) => !k || white > cover[k - 1] + 1), `${mode}, amount of clouds: ${cover}`);

    // At rest a cloud has a twin below the horizon.
    const cloud = {...at, hour: 12, wind: 0, waves: 0, clouds: 'some', from: 60};
    const [match, reflected] = await look([[.02, .07, .56, .21, view.horizon / view.height], [.02, .40, .56, .20]],
      cloud, {...cloud, clouds: 'none'});
    assert.ok(match > .3 && reflected > 1, `${mode}, cloud reflections: ${[match, reflected]}`);
    // A few seconds at ordinary speed must show motion with a fixed sun and
    // camera. At equal wind travel only the development of the clouds remains.
    const patch = [[.02, .01, .56, .28]], windy = {...cloud, clouds: 'many', wind: 1, time: 10};
    const fast = {...windy, wind: 2};
    const [moves] = await look(patch, windy, {...windy, time: 6});
    const [wind] = await look(patch, windy, fast);
    const [grows] = await look(patch, {...windy, time: 20}, fast);
    assert.ok(moves > 1 && wind > 1 && grows > 1, `${mode}, motion, wind and growth: ${[moves, wind, grows]}`);

    // Sample the same solar hour on successive accelerated days, including
    // a week later. A moving sun alone must not count as changing clouds.
    const cycle = {...at, timeMode: 'cycle', hour: 11, wind: .2, time: 5, from: 60};
    for (const days of [1, 7]) {
      const [different] = await look(patch, cycle, {...cycle, time: cycle.time + 120 * days});
      assert.ok(different > 3, `${mode}, repeated clouds after ${days} days: ${different}`);
    }

    // Every weather is drawn. A storm has a darker sky, nearly without blue. No lightning at this moment.
    const palm = [.72, .03, .27, .3], surf = [.05, .55, .6, .17], sand = [.03, .9, .3, .09];
    const above = [0, 0, .6, .33], sky = {};
    assert.equal(lightning(at.time).power, 0, 'The checks need a moment without lightning');
    for (const weather of choices.weather.filter(name => name !== 'random')) {
      const moment = {...at, hour: 12, weather};
      sky[weather] = [...await look([above], moment), ...await look([above], moment, null, [-1, 0, 1])];
      assert.deepEqual([errors, (await stats()).ready], [[], true], `${mode}, ${weather}`);
    }
    const {sunny, overcast, storm} = sky;
    assert.ok(storm[0] > 20 && storm[0] < sunny[0] * .9 && storm[0] < overcast[0] * .85 && storm[1] < sunny[1] / 3, `${mode}, light and blue of the sky: ${JSON.stringify(sky)}`);

    // A paused scene shows a new weather at once, without another call. Rain falls the same every time.
    // The surf of the 3D version is left out: about one time in twenty it is not the same, in sunshine too.
    const still = [above, palm, sand, ...mode === '3d' ? [] : [surf]];
    for (const [weather, next] of [['sunny', 'storm'], ['storm', 'sunny']]) {
      await look([whole], {...at, hour: 12, weather, from: 60});
      const late = await look(still, {weather: next}, {weather: next, from: 60, time: at.time});
      assert.ok(Math.max(...late) < .1, `${mode}, paused, from ${weather} to ${next}: ${late}`);
    }
    const wet = await look(still, {...at, hour: 12, weather: 'rain', from: 60}, {from: 90, time: at.time});
    assert.ok(Math.max(...wet) < .1, `${mode}, rain is not the same again: ${wet}`);

    // Wind moves the palm, waves the shore. Without both everything stands still.
    const [crown, shore, ground] = await look([palm, surf, sand], {...at, hour: 17}, {hour: 17, time: 10.3});
    assert.ok(crown > 1 && shore > 3 && ground < shore / 6, `${mode}, motion: ${[crown, shore, ground]}`);
    const [calm] = await look([whole], {...at, hour: 12, wind: 0, waves: 0}, {time: 12});
    assert.ok(calm < .15, `${mode}: moves without wind and waves: ${calm}`);

    // Two pauses, of the user and of the host. The chosen frame rate is an upper limit.
    await configure({...normal, mode, quality: 'eco', hour: 11, clouds: 'many', fps: 15});
    await lively({timeMode: choices.timeMode.indexOf('cycle'), wind: 20});
    await seek(3.5);
    await page.evaluate(() => { beachWallpaper.pause(false); wallpaperPropertyListener.setPaused(true); });
    assert.equal((await stats()).paused, true);
    await page.evaluate(() => wallpaperPropertyListener.setPaused(false));
    const start = await stats();
    assert.deepEqual([start.settings.wind, start.settings.timeMode], [.2, 'cycle']);
    await page.waitForTimeout(3000);
    await page.evaluate(() => beachWallpaper.pause(true));
    const end = await stats();
    assert.ok(end.time > start.time && end.frames > start.frames + 5 && end.frames < start.frames + 50, `${mode}: ${end.frames - start.frames} frames in 3 s`);
    await page.waitForTimeout(300);
    assert.deepEqual([(await stats()).time, (await stats()).frames], [end.time, end.frames], mode + ': paused scene must not be drawn');
    // Capture the last live frame before seeking back. Still renders at two
    // different timestamps alone cannot detect a stalled animation loop.
    const [live] = await look(patch, {}, {time: start.time});
    assert.ok(live > 1, `${mode}, 20% wind during accelerated playback: ${live}`);

    // The cheaper picture shows the same shore.
    const [usual] = await look([whole], {...at, hour: 12});
    for (const cheap of [{edges: 'plain'}, {water: 'simple'}, {resolution: 'low'}]) {
      const [now] = await look([whole], {...at, hour: 12, ...cheap});
      assert.ok(Math.abs(now / usual - 1) < .04, `${mode}, ${JSON.stringify(cheap)}: ${[usual, now]}`);
    }
    // The resolution follows its setting. The 2.5D version leaves all of this alone.
    await page.setViewportSize({width: 1920, height: 1080});
    const size = async values => { await configure({...normal, mode, ...values}); return (await stats()).resolution.join('x'); };
    assert.deepEqual([await size({resolution: 'medium'}), await size({resolution: 'low'}), await size({resolution: 'low', load: 'least'}), await size()],
      mode === '3d' ? ['1440x810', '1280x720', '1280x720', '1920x1080'] : Array(4).fill('1920x1080'), mode + ': resolution');
    // A limit of the load keeps the resolution above 720 lines and the rate below 30.
    if (mode === '3d') {
      await configure({...normal, mode, load: 'least', fps: 60});
      await page.evaluate(() => beachWallpaper.pause(false));
      await page.waitForTimeout(8000);
      const begun = await stats();
      await page.waitForTimeout(3000);
      await page.evaluate(() => beachWallpaper.pause(true));
      const limited = await stats();
      assert.ok(Math.min(...limited.resolution) >= 719 && limited.frames - begun.frames < 100, `${mode}, least load: ${JSON.stringify(limited)}`);
    }
    await page.setViewportSize({width: 1280, height: 720});

    await configure({...normal, mode, quality: 'ultra'});
    await seek(9);
    await page.setViewportSize({width: 540, height: 960});
    await page.waitForFunction(() => String(beachWallpaper.getStats().resolution) === '540,960');
    await page.screenshot({path: path.join(out, 'portrait-' + screenshot), animations: 'disabled'});
    await page.setViewportSize({width: 1280, height: 720});
    await page.waitForFunction(() => String(beachWallpaper.getStats().resolution) === '1280,720');
    await page.screenshot({path: path.join(out, screenshot), animations: 'disabled'});

    // The video card takes everything away and comes back.
    const [before] = await look([whole], {...at, hour: 17});
    await page.evaluate(() => {
      window.card = document.getElementById('scene').getContext('webgl2').getExtension('WEBGL_lose_context');
      card.loseContext();
    });
    await page.waitForFunction(() => !beachWallpaper.getStats().ready);
    await page.evaluate(() => card.restoreContext());
    // Once more, in the middle of the building.
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      document.getElementById('scene').addEventListener('webglcontextlost', () => setTimeout(() => card.restoreContext()), {once: true});
      card.loseContext();
    });
    await page.waitForTimeout(100);
    await ready();
    assert.deepEqual((await stats()).resolution, [1280, 720], mode + ': size after two losses');
    const [after] = await look([whole], {...at, hour: 17});
    assert.ok(Math.abs(after / before - 1) < .01, `${mode}, restored picture: ${[before, after]}`);
  }

  // The surf is alive in the first picture, the same as when the scene returns to that moment.
  for (const mode of ['3d', '2.5d']) {
    await page.goto(url + '?hour=12&quality=high&weather=sunny&paused=1&mode=' + mode);
    await ready();
    const moment = {...normal, mode, hour: 12, time: 0}, shore = [[.05, .55, .6, .17]];
    const [first] = await look(shore, moment);
    await seek(60);
    const [again] = await look(shore, moment);
    assert.ok(Math.abs(first - again) < .5, `${mode}, surf at the start: ${[first, again]}`);
  }

  requests.length = 0;
  await page.goto(url + '?hour=17&time=4.1&paused=1');
  await ready();
  let now = await stats();
  assert.deepEqual([now.paused, now.settings.timeMode, now.time, now.hour, now.settings.weather], [true, 'manual', 4.1, 17, 'random']);
  await lively(Object.fromEntries(Object.entries(menu).map(([name, item]) => [name, item.value])));
  now = await stats();
  assert.deepEqual(now.settings, defaults, 'The Lively menu starts with the defaults of the scene');
  assert.equal(now.paused, false);
  for (const [index, weather] of choices.weather.entries()) {
    await lively({weather: index});
    assert.equal((await stats()).settings.weather, weather, 'Lively sends the index of the weather');
  }
  await lively({paused: true, wind: 55, waves: 170, light: 90, quality: 0, load: 2, resolution: 1, edges: 1, water: 1, sunrise: 90, moon: 4, weather: 4, clouds: 3, timeMode: 1, hours: 18, minutes: 30, fps: 24});
  now = await stats();
  assert.deepEqual(now.settings, {wind: .55, waves: 1.7, light: .9, quality: 'eco', timeMode: 'manual', hour: 18.5, fps: 24, mode: '3d',
    load: 'low', resolution: 'medium', edges: 'plain', water: 'simple', sunrise: 90, moon: 'full', weather: 'storm', clouds: 'many'});
  assert.deepEqual([now.hour, now.paused], [18.5, true]);
  await lively({quality: 99, weather: 7, hours: null, minutes: null, hour: null, unknown: 10, toString: 1});
  await configure({waves: -1, wind: 3, fps: 0, light: 'x', quality: 'invalid', sunrise: 400, moon: 'x', weather: 'x', clouds: 9});
  now = await stats();
  assert.deepEqual([now.settings.waves, now.settings.wind, now.settings.fps, now.settings.light, now.settings.quality, now.settings.sunrise, now.settings.moon,
    now.settings.weather, now.settings.clouds, now.hour], [0, 2, 15, .9, 'eco', 360, 'full', 'storm', 'many', 18.5], 'Limits and wrong values');
  await configure({timeMode: 'cycle', hour: 17});
  await seek(35);
  assert.equal((await stats()).hour, 0, 'A day in two minutes');

  await checkScene('3d', '3d.jpg');
  assert.ok(requests.includes('scene.js') && !requests.includes('picture.js'), '3D must load only its own version: ' + requests);
  await page.evaluate(() => beachWallpaper.destroy());
  assert.equal((await stats()).ready, false);

  requests.length = 0;
  await page.goto(url + '?mode=2.5d&hour=17&time=4.1&paused=1');
  await ready();
  now = await stats();
  assert.deepEqual([now.paused, now.settings.mode, now.time, now.hour], [true, '2.5d', 4.1, 17]);
  await checkScene('2.5d', '2.5d.jpg');
  assert.ok(requests.includes('picture.js') && !requests.includes('scene.js'), '2.5D must load only its own version: ' + requests);

  // The other version takes over at the same moment with the same settings.
  await configure({quality: 'eco', wind: .75, fps: 24});
  for (const mode of ['3d', '2.5d']) {
    await seek(33);
    const kept = await stats();
    assert.equal(await page.evaluate(mode => {
      beachWallpaper.configure({mode});
      return beachWallpaper.getStats().ready;
    }, mode), false, 'The other version has to load: ' + mode);
    await ready();
    now = await stats();
    assert.deepEqual([now.settings, now.paused, now.time], [{...kept.settings, mode}, true, 33]);
    assert.ok((await look([whole], {hour: 12, time: 33}))[0] > 40, 'Empty picture after the switch to ' + mode);
  }
  await page.evaluate(() => beachWallpaper.destroy());

  const old = await browser.newPage({viewport: {width: 1280, height: 720}});
  watch(old);
  await old.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await old.goto(url);
  const still = await old.evaluate(() => ({ready: beachWallpaper.getStats().ready, width: document.getElementById('still').naturalWidth,
    scene: getComputedStyle(document.getElementById('scene')).opacity}));
  assert.ok(!still.ready && still.width > 0 && still.scene === '0', 'Without WebGL 2 the still picture stays: ' + JSON.stringify(still));

  assert.deepEqual(errors, []);
  console.log('PASS beach: Lively menu, limits, 3D and 2.5D (light by time, sun and moon with their path, weather from sunshine to a storm, wind, surf, still air, frame rate, pauses, resize, restored video card), switch of the version, still picture without WebGL 2');
}
module.exports = {id, pictures, saved, check};
