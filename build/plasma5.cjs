'use strict';
// MOS 12 / Plasma 5.27 / Qt 5.15 variant of the Plasma 6 package: versioned
// imports and the Plasma 5 wallpaper root.
const fs = require('node:fs');
const path = require('node:path');

const versions = {'QtQuick': '2.15', 'QtQuick.Window': '2.15', 'QtQuick.Controls': '2.15',
  'QtQuick.Layouts': '1.15', 'QtWebEngine': '1.10'};

function toPlasma5(plugin) {
  const ui = path.join(plugin, 'contents/ui');
  for (const name of ['main.qml', 'Scene.qml', 'SettingsDialog.qml', 'config.qml']) {
    const file = path.join(ui, name);
    let qml = fs.readFileSync(file, 'utf8')
      .replace(/^import (Qt[\w.]+)$/gm, (line, module) => {
        if (!versions[module]) throw new Error('No Qt 5 version for ' + module);
        return `${line} ${versions[module]}`;
      });
    if (name === 'main.qml') {
      // Plasma 5 provides the "wallpaper" object itself; the root is a plain Item.
      qml = qml.replace('import org.kde.plasma.plasmoid\n', '')
        .replace('import org.kde.taskmanager as TaskManager', 'import org.kde.taskmanager 0.1 as TaskManager')
        .replace('WallpaperItem {\n    id: wallpaper', 'Item {\n    id: root')
        .replace(/\bwallpaper\.(?!configuration\b)/g, 'root.');
    }
    // The settings page of Plasma 5 has margins of its own.
    if (name === 'SettingsDialog.qml') qml = qml.replace('property int margin: 8', 'property int margin: 0');
    fs.writeFileSync(file, qml);
  }
  const metadataPath = path.join(plugin, 'metadata.json');
  const metadata = JSON.parse(fs.readFileSync(metadataPath));
  metadata['X-Plasma-API-Minimum-Version'] = '5.27';
  metadata['X-Plasma-API'] = 'declarativeappletscript';
  metadata['X-Plasma-MainScript'] = 'ui/main.qml';
  metadata.KPlugin.ServiceTypes = ['Plasma/Wallpaper'];
  fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2) + '\n');
}
module.exports = {toPlasma5};
