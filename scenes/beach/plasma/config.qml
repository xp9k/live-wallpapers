import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import "SceneConfig.js" as Settings

ColumnLayout {
    id: config
    // Set by the Plasma wallpaper configuration dialog.
    property var configDialog
    property var wallpaperConfiguration
    property real cfg_wind: Settings.defaults.wind
    property real cfg_light: Settings.defaults.light
    property real cfg_waves: Settings.defaults.waves
    property string cfg_quality: Settings.defaults.quality
    property real cfg_fps: Settings.defaults.fps
    property bool cfg_paused: false
    property bool cfg_autoPause: true
    property string cfg_timeMode: Settings.defaults.timeMode
    property real cfg_hour: Settings.defaults.hour
    property string cfg_mode: Settings.defaults.mode
    property string cfg_load: Settings.defaults.load
    property string cfg_resolution: Settings.defaults.resolution
    property string cfg_edges: Settings.defaults.edges
    property string cfg_water: Settings.defaults.water
    property real cfg_sunrise: Settings.defaults.sunrise
    property string cfg_moon: Settings.defaults.moon
    property string cfg_clouds: Settings.defaults.clouds
    // Some settings work in the 3D version only.
    readonly property bool solid: cfg_mode === "3d"

    GridLayout {
        columns: 3
        Label { text: "Версия сцены" }
        ComboBox {
            Layout.columnSpan: 2
            Layout.fillWidth: true
            textRole: "text"
            valueRole: "value"
            model: [
                { text: "3D (трёхмерный берег)", value: "3d" },
                { text: "2.5D (лёгкая, меньше нагрузка)", value: "2.5d" }
            ]
            currentIndex: config.cfg_mode === "2.5d" ? 1 : 0
            onActivated: config.cfg_mode = currentValue
        }
        Label { text: "Время суток" }
        ComboBox {
            Layout.columnSpan: 2
            textRole: "text"
            valueRole: "value"
            model: [
                { text: "По часам компьютера", value: "auto" },
                { text: "Вручную", value: "manual" },
                { text: "Сутки за 2 минуты", value: "cycle" }
            ]
            currentIndex: config.cfg_timeMode === "cycle" ? 2 : config.cfg_timeMode === "manual" ? 1 : 0
            onActivated: config.cfg_timeMode = currentValue
        }
        Label { text: "Час" }
        Slider {
            id: hourSlider
            Layout.fillWidth: true
            enabled: config.cfg_timeMode !== "auto"
            from: Settings.ranges.hour[0]; to: Settings.ranges.hour[1]; stepSize: 0.25
            value: config.cfg_hour
            onMoved: config.cfg_hour = value
        }
        Label {
            enabled: hourSlider.enabled
            readonly property int minutes: Math.round(hourSlider.value * 60) % 1440
            text: Math.floor(minutes / 60) + ":" + String(minutes % 60).padStart(2, "0")
            Layout.minimumWidth: hourMetrics.width
            TextMetrics { id: hourMetrics; text: "00:00" }
        }
        Label { text: "Где восходит солнце" }
        Slider {
            Layout.fillWidth: true
            from: Settings.ranges.sunrise[0]; to: Settings.ranges.sunrise[1]; stepSize: 5
            value: config.cfg_sunrise
            onMoved: config.cfg_sunrise = value
        }
        Label {
            readonly property var sides: ["впереди", "впереди справа", "справа", "сзади справа", "сзади", "сзади слева", "слева", "впереди слева"]
            text: Math.round(config.cfg_sunrise) + "°, " + sides[Math.round(config.cfg_sunrise / 45) % 8]
            Layout.minimumWidth: sideMetrics.width
            TextMetrics { id: sideMetrics; text: "000°, впереди справа" }
        }
        Label { text: Settings.lists.moon.text }
        ComboBox {
            Layout.columnSpan: 2
            Layout.fillWidth: true
            model: Settings.lists.moon.items
            currentIndex: Settings.lists.moon.values.indexOf(config.cfg_moon)
            onActivated: config.cfg_moon = Settings.lists.moon.values[currentIndex]
        }
        Label { text: Settings.lists.clouds.text }
        ComboBox {
            Layout.columnSpan: 2
            Layout.fillWidth: true
            model: Settings.lists.clouds.items
            currentIndex: Settings.lists.clouds.values.indexOf(config.cfg_clouds)
            onActivated: config.cfg_clouds = Settings.lists.clouds.values[currentIndex]
        }
        Label { text: "Ветер" }
        Slider {
            Layout.fillWidth: true
            from: Settings.ranges.wind[0]; to: Settings.ranges.wind[1]
            value: config.cfg_wind
            onMoved: config.cfg_wind = value
        }
        Label { text: Math.round(config.cfg_wind * 100) + "%" }
        Label { text: "Свет" }
        Slider {
            Layout.fillWidth: true
            from: Settings.ranges.light[0]; to: Settings.ranges.light[1]
            value: config.cfg_light
            onMoved: config.cfg_light = value
        }
        Label { text: Math.round(config.cfg_light * 100) + "%" }
        Label { text: "Волны" }
        Slider {
            Layout.fillWidth: true
            from: Settings.ranges.waves[0]; to: Settings.ranges.waves[1]
            value: config.cfg_waves
            onMoved: config.cfg_waves = value
        }
        Label { text: Math.round(config.cfg_waves * 100) + "%" }
        Label { text: "Качество" }
        ComboBox {
            Layout.columnSpan: 2
            model: ["eco", "high", "ultra"]
            currentIndex: Math.max(0, model.indexOf(config.cfg_quality))
            onActivated: config.cfg_quality = currentText
        }
        Label { text: Settings.only3d.load.text; visible: config.solid }
        ComboBox {
            Layout.columnSpan: 2
            Layout.fillWidth: true
            visible: config.solid
            model: Settings.only3d.load.items
            currentIndex: Settings.only3d.load.values.indexOf(config.cfg_load)
            onActivated: config.cfg_load = Settings.only3d.load.values[currentIndex]
        }
        Label { text: Settings.only3d.resolution.text; visible: config.solid }
        ComboBox {
            Layout.columnSpan: 2
            Layout.fillWidth: true
            visible: config.solid
            model: Settings.only3d.resolution.items
            currentIndex: Settings.only3d.resolution.values.indexOf(config.cfg_resolution)
            onActivated: config.cfg_resolution = Settings.only3d.resolution.values[currentIndex]
        }
        Label { text: Settings.only3d.edges.text; visible: config.solid }
        ComboBox {
            Layout.columnSpan: 2
            Layout.fillWidth: true
            visible: config.solid
            model: Settings.only3d.edges.items
            currentIndex: Settings.only3d.edges.values.indexOf(config.cfg_edges)
            onActivated: config.cfg_edges = Settings.only3d.edges.values[currentIndex]
        }
        Label { text: Settings.only3d.water.text; visible: config.solid }
        ComboBox {
            Layout.columnSpan: 2
            Layout.fillWidth: true
            visible: config.solid
            model: Settings.only3d.water.items
            currentIndex: Settings.only3d.water.values.indexOf(config.cfg_water)
            onActivated: config.cfg_water = Settings.only3d.water.values[currentIndex]
        }
        Label { text: "Частота кадров" }
        SpinBox { Layout.columnSpan: 2; from: Settings.ranges.fps[0]; to: Settings.ranges.fps[1]; value: config.cfg_fps; onValueModified: config.cfg_fps = value }
        Label { text: "Пауза" }
        CheckBox { Layout.columnSpan: 2; checked: config.cfg_paused; onToggled: config.cfg_paused = checked }
        Label { text: "Автопауза" }
        CheckBox {
            Layout.columnSpan: 2
            text: "Когда экран закрыт развёрнутым окном"
            checked: config.cfg_autoPause
            onToggled: config.cfg_autoPause = checked
        }
    }
    Item { Layout.fillHeight: true }
}
