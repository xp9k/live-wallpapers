'use strict';
// Playwright Chromium for the checks and pictures (npm run setup:browser). The video card is used
// when there is one, otherwise software WebGL.
const {chromium} = require('playwright');
const options = {
  channel: 'chromium',
  ...process.env.CHROMIUM_EXECUTABLE && {channel: undefined, executablePath: process.env.CHROMIUM_EXECUTABLE},
  args: [...process.platform === 'win32' ? ['--use-angle=d3d11'] : [], '--ignore-gpu-blocklist', '--enable-gpu', '--enable-unsafe-swiftshader']
};
module.exports = {chromium, options};
