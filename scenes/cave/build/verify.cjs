'use strict';
// Checks of the cave for build/verify.cjs. In Chromium: Lively menu, both versions of the scene
// (start, fireflies only at night, light by time, frame rate, pause, quality, resize, lost video
// card), the switch between them, still picture without WebGL 2.
const assert = require('node:assert/strict');
const path = require('node:path');
const {defaults} = require('../src/modules/settings.js');

const id = 'org.xp9k.cave', pictures = ['thumbnail.jpg', 'preview.gif'];
const saved = ['light Double 1', 'dust Double 1', 'quality String ultra', 'fps Double 30', 'timeMode String auto',
  'hour Double 13', 'fireflies Double 130', 'mode String 3d', 'load String free', 'resolution String full',
  'edges String smooth', 'haze String full', 'shadows String full', 'refresh String full',
  'paused Bool false', 'autoPause Bool true'];

async function check({browser, url, out, json}) {
  const menu = json('LivelyProperties.json');
  assert.deepEqual(Object.keys(menu), ['mode', 'timeMode', 'hours', 'minutes', 'fireflies', 'light', 'dust', 'quality',
    'load', 'resolution', 'edges', 'haze', 'shadows', 'refresh', 'fps', 'paused']);
  const errors = [], requests = [], done = [];
  try {
    const page = await browser.newPage({viewport: {width: 1920, height: 1080}});
    page.on('request', r => requests.push(path.posix.basename(new URL(r.url()).pathname)));
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 600)); });
    const ready = () => page.waitForFunction(() => window.caveWallpaper?.getStats().ready, null, {timeout: 120000});
    const stats = () => page.evaluate(() => caveWallpaper.getStats());
    const configure = values => page.evaluate(v => caveWallpaper.configure(v), values);
    // Lively sends every saved value after the page has loaded.
    const lively = values => page.evaluate(v => { for (const [name, value] of Object.entries(v)) livelyPropertyListener(name, value); }, values);
    // Mean colour 0..255 and the number of firefly pixels, read in the task that drew the picture.
    // The soft light needs some frames after a change of the hour.
    const look = (values = {}) => page.evaluate(values => {
      caveWallpaper.configure(values);
      for (let i = 0; i < 13; i++) caveWallpaper.seek(19);
      const scene = document.getElementById('scene'), c = document.createElement('canvas'); c.width = scene.width; c.height = scene.height;
      const g = c.getContext('2d'); g.drawImage(scene, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data, mean = [0, 0, 0]; let flies = 0;
      for (let k = 0; k < d.length; k += 4) {
        for (let j = 0; j < 3; j++) mean[j] += d[k + j];
        if (d[k + 1] > 130 && d[k + 1] > d[k + 2] * 1.6 && d[k + 1] > d[k] * 1.03) flies++;
      }
      return {mean: mean.map(v => +(v * 4 / d.length).toFixed(2)), flies};
    }, values);
    const sum = c => c[0] + c[1] + c[2];
    const normal = {...defaults, timeMode: 'manual', hour: 13};

    // What both versions of the scene must do.
    async function checkScene(mode) {
      const own = {...normal, mode}, name = mode.toUpperCase();
      await configure(own);
      await page.evaluate(() => caveWallpaper.pause(false));
      await page.waitForTimeout(6000);
      const a = await stats(); await page.waitForTimeout(4000); const b = await stats();
      console.log(name + ', frames per second:', (b.frames - a.frames) / 4, b.resolution, 'scale', b.scale);
      await page.evaluate(() => caveWallpaper.pause(true));

      // Fireflies must change the picture at night and leave it alone by day. Dust would hide that.
      const seen = {};
      for (const [hour, fireflies] of [[1, 0], [1, 130], [13, 0], [13, 130]]) seen[hour + '/' + fireflies] = await look({dust: 0, hour, fireflies});
      console.log(name + ', fireflies', JSON.stringify(seen));
      assert.ok(seen['1/130'].flies > seen['1/0'].flies + 150, name + ': fireflies at night');
      assert.ok(Math.abs(seen['13/130'].flies - seen['13/0'].flies) < 60
        && seen['13/130'].mean.every((v, i) => Math.abs(v - seen['13/0'].mean[i]) < .1), name + ': no fireflies by day');
      done.push(name + ' fireflies only at night');

      await configure(own);
      const light = {};
      for (const hour of [0, 3, 5.5, 6.5, 8, 10, 12, 14, 16, 17.5, 18.5, 21]) light[hour] = (await look({hour})).mean;
      console.log(name + ', mean colour by hour', JSON.stringify(light));
      assert.ok(sum(light[12]) > sum(light[0]) * 1.5, name + ': day is brighter than night');
      assert.ok(light[0][2] > light[0][0] && light[0][2] / light[0][0] > light[12][2] / light[12][0] * 1.2, name + ': moonlight is blue');
      done.push(name + ' light by time');

      // Two pauses, of the user and of the host. The chosen frame rate is an upper limit.
      await configure({quality: 'eco', fps: 15});
      await page.evaluate(() => { caveWallpaper.pause(false); wallpaperPropertyListener.setPaused(true); });
      assert.equal((await stats()).paused, true);
      await page.evaluate(() => wallpaperPropertyListener.setPaused(false));
      const from = await stats(); await page.waitForTimeout(3000);
      await page.evaluate(() => caveWallpaper.pause(true));
      const to = await stats();
      assert.ok(to.time > from.time && to.frames > from.frames + 5 && to.frames < from.frames + 50, name + ', frames in 3 s: ' + (to.frames - from.frames));
      await page.waitForTimeout(500);
      assert.deepEqual([(await stats()).time, (await stats()).frames], [to.time, to.frames], name + ': a paused scene is not drawn');
      done.push(name + ' frame rate and pause');

      await configure(own);
      for (const quality of ['eco', 'high', 'ultra']) {
        const {mean} = await look({quality});
        assert.ok((await stats()).ready, name + ' ' + quality); assert.ok(sum(mean) > 20, name + ' ' + quality + ' is not black');
      }
      done.push(name + ' quality');

      // The cheaper picture shows the same cave. Air without dust and back leaves nothing behind.
      const usual = sum((await look({hour: 12})).mean);
      for (const cheap of [{edges: 'plain'}, {haze: 'simple'}, {shadows: 'simple'}, {refresh: 'simple'}, {resolution: 'low'}, {dust: 0}, {...own, hour: 12}]) {
        const now = sum((await look(cheap)).mean);
        // Without dust the glow of the haze is gone.
        const same = cheap.dust === 0 ? now > usual * .6 && now < usual : Math.abs(now / usual - 1) < .03;
        assert.ok(same, name + ', ' + JSON.stringify(cheap) + ': ' + [usual, now]);
      }
      // The resolution follows its setting. The 2.5D version leaves all of this alone.
      await page.setViewportSize({width: 1920, height: 1080});
      const size = async values => { await configure({...own, ...values}); return (await stats()).resolution.join('x'); };
      assert.deepEqual([await size({resolution: 'medium'}), await size({resolution: 'low'}), await size({resolution: 'low', load: 'least'}), await size()],
        mode === '3d' ? ['1440x810', '1280x720', '1280x720', '1920x1080'] : Array(4).fill('1920x1080'), name + ': resolution');
      done.push(name + ' resolution');
      // A limit of the load lowers the resolution, never below 720 lines, and the rate.
      if (mode === '3d') {
        await configure({...own, load: 'least', fps: 60});
        await page.evaluate(() => caveWallpaper.pause(false));
        await page.waitForTimeout(9000);
        const c = await stats(); await page.waitForTimeout(3000); const e = await stats();
        await page.evaluate(() => caveWallpaper.pause(true));
        console.log(name + ', least load:', e.resolution, 'frames per second:', (e.frames - c.frames) / 3);
        assert.ok(Math.min(...e.resolution) >= 719 && e.frames - c.frames < 100, name + ', least load: ' + JSON.stringify(e));
        await configure(own);
        assert.deepEqual((await stats()).resolution, [1920, 1080], name + ': the full picture comes back without a limit');
        done.push(name + ' limited load');
      }
      for (const [width, height] of [[1080, 1920], [2560, 1080], [1280, 720]]) {
        await page.setViewportSize({width, height});
        await page.waitForFunction(ratio => { const [w, h] = caveWallpaper.getStats().resolution; return Math.abs(w / h / ratio - 1) < .01; }, width / height);
        assert.ok(sum((await look()).mean) > 20, name + ': black at ' + width);
        await page.screenshot({path: path.join(out, (mode === '3d' ? '' : mode + '-') + width + 'x' + height + '.png'), animations: 'disabled'});
      }
      done.push(name + ' resize');

      // The video card takes everything away and comes back.
      const before = (await look({hour: 12})).mean;
      await page.evaluate(() => { window.card = document.getElementById('scene').getContext('webgl2').getExtension('WEBGL_lose_context'); card.loseContext(); });
      await page.waitForFunction(() => !caveWallpaper.getStats().ready);
      await page.evaluate(() => card.restoreContext()); await ready();
      const after = (await look()).mean;
      assert.ok(Math.abs(sum(after) / sum(before) - 1) < .05, name + ', restored picture ' + [before, after]);
      done.push(name + ' lost video card');
      await page.setViewportSize({width: 1920, height: 1080});
    }

    let t0 = Date.now();
    await page.goto(url + '?hour=13&wind=2');
    await ready();
    console.log('3D, start, s:', (Date.now() - t0) / 1000);
    await lively(Object.fromEntries(Object.entries(menu).map(([name, item]) => [name, item.value])));
    assert.deepEqual((await stats()).settings, {...defaults}, 'The Lively menu starts with the defaults of the scene');
    const saved = {timeMode: 1, hours: 21, minutes: 30, fireflies: 40, light: 125, dust: 50, quality: 0, load: 2, resolution: 1,
      edges: 1, haze: 1, shadows: 1, refresh: 1, fps: 24};
    const wanted = {light: 1.25, dust: .5, quality: 'eco', fps: 24, timeMode: 'manual', hour: 21.5, fireflies: 40,
      load: 'low', resolution: 'medium', edges: 'plain', haze: 'simple', shadows: 'simple', refresh: 'simple'};
    // The wind of an older version is ignored.
    await lively({...saved, wind: 75});
    assert.deepEqual((await stats()).settings, {...wanted, mode: '3d'});
    done.push('Lively menu without wind');
    await checkScene('3d');
    assert.ok(requests.includes('room.js') && !requests.includes('picture.js'), '3D loads only its own version: ' + requests);
    await page.evaluate(() => caveWallpaper.destroy());
    assert.equal((await stats()).ready, false);

    // The 2.5D version opens quickly and without the three-dimensional cave.
    requests.length = 0;
    t0 = Date.now();
    await page.goto(url + '?mode=2.5d&paused=1&time=19&hour=13');
    await ready();
    const quick = (Date.now() - t0) / 1000;
    console.log('2.5D, start, s:', quick);
    assert.ok(quick < 2, '2.5D is ready quickly, s: ' + quick);
    let now = await stats();
    assert.deepEqual([now.paused, now.settings.mode, now.hour, now.time.toFixed(3)], [true, '2.5d', 13, '19.000']);
    await checkScene('2.5d');
    assert.ok(requests.includes('picture.js') && !requests.includes('room.js'), '2.5D loads only its own version: ' + requests);

    // The other version takes over at the same moment with the same settings.
    await configure({...normal, ...wanted, mode: '2.5d'});
    for (const mode of ['3d', '2.5d']) {
      await page.evaluate(() => caveWallpaper.seek(33));
      assert.equal(await page.evaluate(mode => { caveWallpaper.configure({mode}); return caveWallpaper.getStats().ready; }, mode), false, 'The other version has to load: ' + mode);
      await ready();
      now = await stats();
      assert.deepEqual([now.settings, now.paused, now.time.toFixed(3)], [{...wanted, mode}, true, '33.000']);
      assert.ok(sum((await look({hour: 13})).mean) > 20, 'Black after the switch to ' + mode);
      await configure({hour: wanted.hour});
    }
    await page.goto(url);
    await ready();
    await lively({mode: 1, ...saved});
    await ready();
    assert.deepEqual((await stats()).settings, {...wanted, mode: '2.5d'});
    done.push('switch of the version');
    await page.evaluate(() => caveWallpaper.destroy()); await page.close();
    const old = await browser.newPage({viewport: {width: 1280, height: 720}});
    await old.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
    await old.goto(url); await old.waitForTimeout(500);
    const still = await old.evaluate(() => ({ready: caveWallpaper.getStats().ready, width: document.getElementById('still').naturalWidth}));
    assert.ok(!still.ready && still.width > 0, 'Still picture without WebGL 2 ' + JSON.stringify(still)); done.push('no WebGL 2');
    assert.deepEqual(errors, []);
    console.log('PASS cave:', done.join(', '));
  } finally { console.log('done:', done.join(', '), 'errors:', errors.slice(0, 4)); }
}
module.exports = {id, pictures, saved, check};
