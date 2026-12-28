'use strict';
// Checks of the reef for build/verify.cjs. In Chromium: menus of Lively and Wallpaper Engine, limits and
// wrong values, exact time by the computer clock and by hand, no controls on the page. Both versions of the
// scene: every setting, light by the hour, motion and still water, frame rate, load, pauses, resize, a lost
// video card. Then the switch between them and a computer without WebGL 2.
const assert = require('node:assert/strict');
const path = require('node:path');
const schema = require('../src/settings.json');
const {heavens, moons} = require('../src/modules/heavens.js');

const id = 'org.xp9k.oceanparadise', pictures = ['preview.jpg', 'preview.gif'], extra = ['project.json', 'LICENSE.txt'];
const keys = Object.keys(schema), defaults = Object.fromEntries(keys.map(key => [key, schema[key].default]));
// Names, types and defaults that have been released stay as they are: only new ones may be added.
const saved = ['mode String 3d', 'timeMode String auto', 'hour Int 9', 'minute Int 30', 'moon String full',
  'clouds String few', 'depth String usual', 'clarity String clear', 'waves Int 100', 'current Int 100', 'rays Int 100',
  'fish String some', 'plankton Int 100', 'bubbles String few', 'glow String some', 'light Int 100', 'sway String slight',
  'quality String auto', 'load String free', 'resolution String full', 'edges String smooth', 'water String full',
  'haze String full', 'shadows String full', 'corals String full', 'fps Int 30', 'paused Bool false', 'autoPause Bool true'];
// Settings that make the picture lighter for the video card, not another one.
const lighter = ['resolution', 'edges', 'water', 'haze', 'shadows', 'corals'];

// The sun goes round on one circle: up on the right, down on the opposite side. The moon goes the
// same way behind it, by its phase. The water of every phase is lit by one of the two, never by none in the day.
function checkSky() {
  const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
  for (const [moon, behind] of Object.entries(moons)) {
    const at = hour => heavens(hour, {moon}), text = moon + ' moon';
    assert.ok(at(6).sun.to[0] > .9 && at(12).sun.to[2] < -.5 && dot(at(6).sun.to, at(18).sun.to) < -.999, text);
    for (let hour = 0; hour < 24; hour += .25) {
      const {sun, moon: other, lamp} = at(hour), next = at((hour + .25) % 24).sun;
      assert.ok(dot(sun.to, next.to) > Math.cos(6 * Math.PI / 180), `${text}, ${hour}: the sun jumps`);
      assert.ok(dot(other.to, at((hour + 24 - behind) % 24).sun.to) > .99999, `${text}, ${hour}: way of the moon`);
      assert.ok(lamp === (hour > 5.6 && hour < 18.4 ? sun : hour < 5.4 || hour > 18.6 ? other : lamp), `${text}, ${hour}: lamp`);
      assert.ok(sun.power >= 0 && sun.power <= 1 && other.power >= 0 && other.power <= 1 && !(sun.power && other.power), `${text}, ${hour}: power`);
    }
  }
}

async function check({browser, url, out, json}) {
  checkSky();
  const lively = json('LivelyProperties.json'), engine = json('project.json').general.properties;
  assert.deepEqual(Object.keys(lively), keys);
  assert.deepEqual(Object.keys(engine), keys);
  // What works in 3D only is marked in Lively and hidden in Wallpaper Engine.
  for (const key of keys) assert.deepEqual([/только 3D/.test(lively[key].text), engine[key].condition], schema[key].only ? [true, 'mode.value != 1'] : [false, undefined], 'Mark of ' + key);

  const page = await browser.newPage({viewport: {width: 960, height: 540}});
  const errors = [], requests = [];
  page.on('request', request => requests.push(path.posix.basename(new URL(request.url()).pathname)));
  const watch = target => {
    target.on('pageerror', error => errors.push(error.message));
    // The browser itself remarks that reading the picture back is slow: the checks do that on purpose.
    target.on('console', message => { if (['error', 'warning'].includes(message.type()) && !/ReadPixels|willReadFrequently|CONTEXT_LOST/.test(message.text())) errors.push(message.text()); });
  };
  watch(page);
  const stats = () => page.evaluate(() => oceanParadise.getStats());
  const ready = async () => {
    for (const end = Date.now() + 120000; !await page.evaluate(() => window.oceanParadise?.getStats().ready); await page.waitForTimeout(100)) {
      assert.ok(!errors.length && Date.now() < end, 'The scene does not start: ' + errors);
    }
  };
  const open = async query => { await page.goto(url + query); await ready(); return stats(); };
  const configure = values => page.evaluate(v => oceanParadise.configure(v), values);
  const seek = time => page.evaluate(t => oceanParadise.seek(t), time);
  const frame = async () => {
    const {frames} = await stats();
    await page.waitForFunction(n => oceanParadise.getStats().frames > n + 1, frames, {timeout: 60000});
    return stats();
  };
  // Mean red, green, blue and brightness 0..255 of parts [x, y, width, height] of a moment, or how much they
  // differ from another moment. Read in the task that drew the picture. Every moment is reached anew: the
  // parts of the reef begin with the new settings.
  const look = (parts, one, other) => page.evaluate(([parts, moments]) => {
    const copy = document.createElement('canvas'), scene = document.getElementById('scene');
    const w = copy.width = 480, h = copy.height = 270, context = copy.getContext('2d', {willReadFrequently: true});
    const [a, b] = moments.map(({time, ...values}) => {
      oceanParadise.configure(values);
      oceanParadise.seek(time + 10);
      oceanParadise.seek(time);
      context.drawImage(scene, 0, 0, w, h);
      return context.getImageData(0, 0, w, h).data;
    });
    return parts.map(([x, y, width, height]) => {
      const sum = [0, 0, 0];
      let count = 0;
      for (let j = Math.floor(y * h); j < (y + height) * h; j++) for (let i = Math.floor(x * w); i < (x + width) * w; i++, count++) {
        for (let k = 0; k < 3; k++) sum[k] += Math.abs(a[4 * (j * w + i) + k] - (b ? b[4 * (j * w + i) + k] : 0));
      }
      const [red, green, blue] = sum.map(v => v / count);
      return {red, green, blue, all: (red + green + blue) / 3};
    });
  }, [parts, other ? [one, other] : [one]]);
  const whole = [[0, 0, 1, 1]];
  const light = async values => (await look(whole, values))[0].all;
  const change = async (one, other) => (await look(whole, one, other))[0].all;
  const normal = {...defaults, timeMode: 'manual', hour: 11, minute: 0, quality: 'high', parallax: false, paused: true};

  // The clock of the computer, to the second.
  let now = await open('');
  const clock = await page.evaluate(() => {
    const d = new Date();
    return {drawn: oceanParadise.stats().time, hour: d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600};
  });
  assert.equal(now.settings.timeMode, 'auto');
  assert.ok(Math.abs(clock.hour - clock.drawn) < 3 / 3600, `Clock: ${JSON.stringify(clock)}`);
  await page.clock.setFixedTime(new Date(2026, 11, 22, 17, 42, 30));
  assert.ok(Math.abs((await frame()).hour - (17 + 42.5 / 60)) < 1e-6, 'Exact time, no shift');
  assert.ok(requests.includes('scene.js') && !requests.includes('picture.js'), '3D loads only its own version: ' + requests);

  // Nothing on the page reacts to double click or keys.
  const before = await page.evaluate(() => document.body.innerHTML);
  await page.mouse.dblclick(480, 270);
  for (const key of ['t', 'Escape', 'ArrowLeft', 'ArrowRight', ' ']) await page.keyboard.press(key);
  assert.equal(await page.evaluate(() => document.body.innerHTML), before);
  assert.equal(await page.locator('button,input,select,section').count(), 0);
  assert.deepEqual((await frame()).settings, defaults);

  // Lively sends every saved value on load, then changes one by one.
  await page.evaluate(p => { for (const [n, v] of Object.entries(p)) livelyPropertyListener(n, v.value); }, lively);
  assert.deepEqual((await frame()).settings, defaults, 'The Lively menu starts with the defaults');
  // Another value for every setting, as Lively sends it: the number of the item in a list.
  const others = Object.fromEntries(keys.filter(key => key !== 'mode').map(key => {
    const {options, min} = schema[key], value = schema[key].default;
    if (!options) return [key, [typeof value === 'boolean' ? !value : min, typeof value === 'boolean' ? !value : min]];
    const names = Object.keys(options), next = key === 'timeMode' ? 1 : (names.indexOf(value) + 1) % names.length;
    return [key, [next, names[next]]];
  }));
  await page.evaluate(v => { for (const [key, [sent]] of Object.entries(v)) livelyPropertyListener(key, sent); }, others);
  now = await stats();
  assert.deepEqual(now.settings, {mode: '3d', ...Object.fromEntries(Object.entries(others).map(([key, [, value]]) => [key, value]))});
  assert.deepEqual([now.paused, now.hour], [true, 0]);
  // Wrong payloads are ignored, numbers are kept within their limits.
  const kept = now.settings;
  await page.evaluate(() => {
    for (const [key, value] of [['quality', 99], ['minute', null], ['toString', 1], ['unknown', 1], ['moon', 'x'], ['clouds', -1], ['light', '90'], ['paused', 1], ['fish', null], ['rays', NaN]]) livelyPropertyListener(key, value);
    oceanParadise.configure(null);
    oceanParadise.configure();
  });
  assert.deepEqual((await stats()).settings, kept, 'Wrong values');
  for (const side of ['min', 'max']) {
    const numbers = keys.filter(key => schema[key].max !== undefined);
    await configure(Object.fromEntries(numbers.map(key => [key, side === 'min' ? -1000 : 1000])));
    const {settings} = await stats();
    for (const key of numbers) assert.equal(settings[key], schema[key][side], 'Limit of ' + key);
  }
  // Wallpaper Engine sends the same values in one object.
  await page.evaluate(p => wallpaperPropertyListener.applyUserProperties(p), engine);
  assert.deepEqual((await stats()).settings, defaults, 'The menu of Wallpaper Engine starts with the defaults');

  // The address takes every setting by its name.
  now = await open('?time=17:20&quality=high&fps=60&parallax=0&clouds=many&waves=40&moon=old&paused=1&moment=7&unknown=1&fish=x');
  assert.deepEqual(now.settings, {...defaults, timeMode: 'manual', hour: 17, minute: 20, quality: 'high', fps: 60, parallax: false, clouds: 'many', waves: 40, moon: 'old', paused: true});
  assert.deepEqual([now.paused, now.time, now.level, now.hour], [true, 7, 'high', 17 + 20 / 60]);
  now = await open('?hour=5.75&paused=1');
  assert.deepEqual([now.settings.timeMode, now.settings.hour, now.settings.minute], ['manual', 5, 45]);
  now = await open('?timeMode=cycle&time=23:30&moment=10&paused=1');
  assert.deepEqual([now.settings.timeMode, now.hour], ['cycle', 1.5], 'A day in two minutes');

  // What both versions of the scene must do.
  async function checkScene(mode) {
    const solid = mode === '3d', at = {...normal, mode, time: 20};
    const wrong = [];
    const expect = (right, text) => { if (!right) wrong.push(text); };

    // The same moment is the same picture, whatever was shown before.
    const again = await change(at, {hour: 22, time: 45}) && await change(at, at);
    expect(again < .3, 'the same moment differs: ' + again);

    // Light by the hour: dark and blue at night, never black, no jump between sun and moon.
    const hours = {};
    for (const hour of [0, 6, 12, 18, 22]) [hours[hour]] = await look(whole, {...at, hour});
    const [noon, night] = [hours[12], hours[0]], text = JSON.stringify(Object.fromEntries(Object.entries(hours).map(([hour, v]) => [hour, Math.round(v.all)])));
    expect(noon.all > 55 && noon.all < 190 && night.all > 3 && night.all < noon.all * .5 && night.blue > night.red * 1.2, 'light by the hour: ' + text);
    expect(hours[6].all > night.all * .8 && hours[6].all < noon.all && hours[18].all < noon.all, 'light of dawn and dusk: ' + text);
    for (const [hour, minute] of solid ? [[5, 28], [18, 30]] : [[4, 56], [19, 2]]) {
      const jump = await change({...at, hour, minute}, {minute: minute + 2});
      expect(jump < 2.5, `light jumps between sun and moon at ${hour}:${minute}: ${jump}`);
    }

    // Every value of every setting is seen in the picture, or leaves it alone where it only works in 3D.
    for (const key of keys) {
      const {options, only, min, max} = schema[key];
      if (['mode', 'timeMode', 'hour', 'minute', 'fps', 'paused', 'parallax', 'quality', 'load'].includes(key)) continue;
      // Moon and glowing water belong to the night, the strength of current and waves to a moment of motion.
      const base = {...at, ...['moon', 'glow'].includes(key) && {hour: 23}};
      const values = options ? Object.keys(options) : [min, max], usual = await light(base);
      for (const value of values.filter(value => value !== schema[key].default)) {
        let difference = await change(base, {...base, [key]: value});
        // Now and then the video card rounds a few pixels in another way. What a setting really does is there every time.
        for (let again = 0; !solid && only && difference && again < 4; again++) difference = await change(base, {...base, [key]: value});
        const label = `${key} ${value}: ${difference.toFixed(3)}`;
        if (!solid && only) expect(difference === 0, 'belongs to 3D: ' + label);
        else if (lighter.includes(key)) {
          const now = await light({...base, [key]: value});
          expect(Math.abs(now / usual - 1) < .08, `${label}, another brightness: ${[usual, now]}`);
        } else expect(difference > .002, 'not seen: ' + label);
      }
    }
    // More light is brighter, murky water hides more, deep water is darker.
    const order = async (list, text) => {
      const seen = [];
      for (const values of list) seen.push(await light({...at, ...values}));
      expect(seen.every((v, k) => !k || v > seen[k - 1] + .5), text + ': ' + seen.map(v => v.toFixed(1)));
    };
    await order([{light: 50}, {light: 100}, {light: 150}], 'brightness');
    await order(['new', 'full'].map(moon => ({hour: 0, moon})), 'light of the moon at midnight');
    if (solid) await order(['deep', 'usual', 'shallow'].map(depth => ({depth})), 'light by depth');

    // Everything moves. Without current, waves, animals and a swaying eye the reef stands still.
    const moved = await change(at, {time: 21.5});
    expect(moved > .8, 'no motion: ' + moved);
    if (solid) {
      const calm = {...at, current: 0, waves: 0, fish: 'none', bubbles: 'none', plankton: 0, sway: 'none', clouds: 'none'};
      const still = (await look([[0, .45, 1, .55]], calm, {time: 23}))[0].all;
      expect(still < .4, 'moves in still water: ' + still);
    } else {
      const coral = [[.72, .62, .28, .38]], push = async current => (await look(coral, {...at, fish: 'none', sway: 'none', current}, {time: 22}))[0].all;
      const [none, strong] = [await push(0), await push(200)];
      expect(strong > none * 1.3, 'the current does not move the corals: ' + [none, strong]);
    }
    assert.deepEqual(wrong, [], mode);

    // Two pauses, of the user and of the host. A paused picture is not drawn.
    await configure({...normal, mode, quality: 'low', fps: 60, paused: false});
    await page.evaluate(() => wallpaperPropertyListener.setPaused(true));
    assert.equal((await stats()).paused, true);
    await configure({paused: true});
    await page.evaluate(() => livelyWallpaperPlaybackChanged('{"IsPaused":false}'));
    const held = await stats();
    await page.waitForTimeout(400);
    assert.deepEqual([(await stats()).paused, (await stats()).time, (await stats()).frames], [true, held.time, held.frames], mode + ': the pause of the user holds');
    await configure({paused: false});
    assert.ok((await frame()).time > held.time, mode + ': the scene goes on');

    // The frame rate is a limit: a display that refreshes faster must not cost more.
    const rate = async values => {
      await configure(values);
      await frame();
      return page.evaluate(async () => {
        const from = oceanParadise.getStats().frames, start = performance.now();
        await new Promise(done => setTimeout(done, 3000));
        return (oceanParadise.getStats().frames - from) / (performance.now() - start) * 1000;
      });
    };
    const slow = await rate({fps: 15}), usual = await rate({fps: 30});
    assert.ok(slow > 8 && slow < 16.5 && usual > slow * 1.3 && usual < 32, `${mode}, frame rate: ${[slow, usual]}`);
    if (solid) {
      // A limited load draws at most 30 frames and keeps 720 lines.
      await page.setViewportSize({width: 1920, height: 1080});
      await configure({quality: 'high', load: 'least', fps: 60});
      await page.waitForTimeout(6000);
      const least = await rate({}), {resolution} = await stats();
      assert.ok(least < 32 && Math.min(...resolution) >= 719, `${mode}, least load: ${[least, resolution]}`);
    }
    // Quality "auto" settles on one of the four levels and goes on drawing.
    await page.setViewportSize({width: 960, height: 540});
    await configure({quality: 'auto', load: 'free', fps: 30});
    await page.waitForTimeout(6000);
    now = await frame();
    assert.ok(Object.keys(schema.quality.options).indexOf(now.level) > 0 && now.settings.quality === 'auto', `${mode}, auto: ${now.level}`);

    // The resolution follows its setting. The 2.5D version leaves this alone.
    await page.setViewportSize({width: 1920, height: 1080});
    const size = async values => { await configure({...normal, mode, quality: 'ultra', ...values}); return (await stats()).resolution.join('x'); };
    assert.deepEqual([await size({resolution: 'medium'}), await size({resolution: 'low'}), await size({resolution: 'low', load: 'least'}), await size()],
      solid ? ['1440x810', '1280x720', '1280x720', '1920x1080'] : Array(4).fill('1920x1080'), mode + ': resolution');
    // Every level shows the reef, on screens of any shape.
    const shapes = {wide: [1720, 720], portrait: [540, 960], usual: [1280, 720]};
    for (const [shape, [width, height]] of Object.entries(shapes)) {
      await page.setViewportSize({width, height});
      await page.waitForFunction(([w, h]) => String(oceanParadise.getStats().resolution) === w + ',' + h, [width, height]);
      for (const quality of ['low', 'medium', 'high', 'ultra']) {
        const [seen] = await look([[.1, .1, .8, .8]], {...at, quality});
        assert.ok(seen.all > 40 && seen.all < 210, `${mode}, ${shape}, ${quality}: ${seen.all}`);
      }
      await page.screenshot({path: path.join(out, `${mode}-${shape}.png`), animations: 'disabled'});
      assert.equal(await page.evaluate(() => document.getElementById('scene').getContext('webgl2').getError()), 0, `${mode}, ${shape}: WebGL error`);
    }

    // The video card takes everything away and comes back.
    const bright = await light(at);
    await page.evaluate(() => {
      window.card = document.getElementById('scene').getContext('webgl2').getExtension('WEBGL_lose_context');
      card.loseContext();
    });
    await page.waitForFunction(() => !oceanParadise.getStats().ready);
    await page.evaluate(() => card.restoreContext());
    // Once more, in the middle of the building.
    await page.waitForTimeout(150);
    await page.evaluate(() => {
      document.getElementById('scene').addEventListener('webglcontextlost', () => setTimeout(() => card.restoreContext()), {once: true});
      card.loseContext();
    });
    await page.waitForTimeout(100);
    await ready();
    now = await stats();
    assert.deepEqual([now.resolution, now.time], [[1280, 720], 20], mode + ': after two losses');
    const restored = await light(at);
    assert.ok(Math.abs(restored / bright - 1) < .01, `${mode}, restored picture: ${[bright, restored]}`);
    await page.setViewportSize({width: 960, height: 540});
  }
  await open('?paused=1');
  await checkScene('3d');
  await page.evaluate(() => oceanParadise.destroy());
  assert.equal((await stats()).ready, false);

  // The 2.5D version starts without the three-dimensional reef.
  requests.length = 0;
  now = await open('?mode=2.5d&paused=1');
  assert.equal(now.settings.mode, '2.5d');
  await checkScene('2.5d');
  assert.ok(requests.includes('picture.js') && !requests.includes('scene.js'), '2.5D loads only its own version: ' + requests);

  // Lively and Wallpaper Engine switch the version while the page runs. The moment and the settings stay.
  await configure({...normal, quality: 'low', mode: '3d'});
  const taken = async mode => {
    await page.waitForFunction(mode => oceanParadise.getStats().ready && oceanParadise.getStats().settings.mode === mode, mode, {timeout: 120000});
    now = await stats();
    assert.deepEqual([now.settings.quality, now.settings.mode, now.time], ['low', mode, 33]);
    assert.equal(await page.locator('canvas').count(), 1);
    assert.ok(await light({hour: 12, time: 33}) > 40, 'Empty picture after the switch to ' + mode);
  };
  await page.waitForFunction(() => oceanParadise.getStats().ready, null, {timeout: 120000});
  await seek(33);
  await page.evaluate(() => livelyPropertyListener('mode', 1));
  await taken('2.5d');
  // The page starts with the version that was chosen last.
  assert.equal((await open('?paused=1&quality=low&moment=33')).settings.mode, '2.5d');
  await page.evaluate(() => wallpaperPropertyListener.applyUserProperties({mode: {value: 0}, quality: {value: 1}}));
  await taken('3d');
  // A quick change of mind while the other version is being loaded.
  await page.evaluate(() => { for (const mode of ['2.5d', '3d', '2.5d']) oceanParadise.configure({mode}); });
  await taken('2.5d');
  await configure({mode: '3d'});
  await taken('3d');
  await page.evaluate(() => oceanParadise.destroy());

  // Without WebGL 2 the still picture stays, with the brightness of the hour.
  const old = await browser.newPage({viewport: {width: 960, height: 540}});
  watch(old);
  await old.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  const stills = [];
  for (const time of ['12:00', '00:00']) {
    await old.goto(url + '?time=' + time);
    await old.waitForFunction(() => !document.documentElement.classList.contains('loading'));
    stills.push(await old.evaluate(() => ({ready: oceanParadise.getStats().ready, width: document.getElementById('still').naturalWidth,
      scene: getComputedStyle(document.getElementById('scene')).opacity, light: Number(document.getElementById('still').style.getPropertyValue('--light'))})));
  }
  assert.ok(stills.every(still => !still.ready && still.width > 0 && still.scene === '0') && stills[0].light === 1 && stills[1].light < .4,
    'Without WebGL 2 the still picture stays: ' + JSON.stringify(stills));

  assert.deepEqual(errors, []);
  console.log('PASS ocean: Lively and Wallpaper Engine menus, limits, exact clock, manual time, no controls on the page, 3D and 2.5D (every setting, light by the hour, motion, still water, frame rate, load, pauses, resize, restored video card), switch of the version, still picture without WebGL 2');
}
module.exports = {id, pictures, extra, saved, check};
