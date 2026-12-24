'use strict';
// Still pictures of the finished scenes: src/still.jpg is shown while a scene is being built and
// where WebGL 2 is not available, docs/screenshot.jpg is the picture in the wallpaper library.
// node build/still.cjs [scene...]
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium, options} = require('./browser.cjs');
const {bundle} = require('./page.cjs');
const {plan} = require('./scenes.cjs');

(async () => {
  const {scenes} = plan(process.argv.slice(2));
  const browser = await chromium.launch(options);
  try {
    for (const {key, home, page: {api}, still, ...scene} of scenes) {
      bundle({key, home, ...scene});
      const sizes = still.sizes ?? [[2560, 1440, 90], [3840, 2160, 90]];
      for (const [i, file] of ['src/still.jpg', 'docs/screenshot.jpg'].entries()) {
        const [width, height, quality] = sizes[i];
        const page = await browser.newPage({viewport: {width, height}});
        await page.goto(pathToFileURL(path.join(home, 'src/index.html')).href + '?' + still.query);
        await page.waitForFunction(([api, frames]) => {
          const page = window[api], stats = page && (page.getStats ?? page.stats)();
          return stats?.ready && stats.frames >= frames;
        }, [api, still.frames ?? 0], {timeout: 120000});
        await page.waitForTimeout(still.settle ?? 0);
        // Without animations the picture does not wait for the end of the fade-in.
        await page.screenshot({path: path.join(home, file), quality, animations: 'disabled'});
        await page.close();
        console.log(key + '/' + file);
      }
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
