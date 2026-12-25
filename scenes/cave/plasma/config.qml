import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import "SceneConfig.js" as Settings

ColumnLayout {
    id: config
    // Set by the Plasma wallpaper configuration dialog.
    property var configDialog
    property var wallpaperConfiguration
    property real cfg_light: Settings.defaults.light
    property real cfg_dust: Settings.defaults.dust
    property string cfg_quality: Settings.defaults.quality
    property real cfg_fps: Settings.defaults.fps
    property bool cfg_paused: false
    property bool cfg_autoPause: true
    property string cfg_timeMode: Settings.defaults.timeMode
    property real cfg_hour: Settings.defaults.hour
    property real cfg_fireflies: Settings.defaults.fireflies
    property string cfg_mode: Settings.defaults.mode
    property string cfg_load: Settings.defaults.load
    property string cfg_resolution: Settings.defaults.resolution
    property string cfg_edges: Settings.defaults.edges
    property string cfg_haze: Settings.defaults.haze
    property string cfg_shadows: Settings.defaults.shadows
    property string cfg_refresh: Settings.defaults.refresh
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
                { text: "3D (трёхмерная пещера)", value: "3d" },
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
                { text: "Вручную", value: "manual" }
            ]
            currentIndex: config.cfg_timeMode === "manual" ? 1 : 0
            onActivated: config.cfg_timeMode = currentValue
        }
        Label { text: "Час" }
        Slider {
            id: hourSlider
            Layout.fillWidth: true
            enabled: config.cfg_timeMode === "manual"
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
        Label { text: "Светлячки ночью" }
        Slider {
            id: firefliesSlider
            Layout.fillWidth: true
            from: Settings.ranges.fireflies[0]; to: Settings.ranges.fireflies[1]; stepSize: 1
            snapMode: Slider.SnapAlways
            value: config.cfg_fireflies
            onMoved: config.cfg_fireflies = Math.round(value)
        }
        Label { text: Math.round(firefliesSlider.value) }
        Label { text: "Свет" }
        Slider {
            Layout.fillWidth: true
            from: Settings.ranges.light[0]; to: Settings.ranges.light[1]
            value: config.cfg_light
            onMoved: config.cfg_light = value
        }
        Label { text: Math.round(config.cfg_light * 100) + "%" }
        Label { text: "Пыль" }
        Slider {
            Layout.fillWidth: true
            from: Settings.ranges.dust[0]; to: Settings.ranges.dust[1]
            value: config.cfg_dust
            onMoved: config.cfg_dust = value
        }
        Label { text: Math.round(config.cfg_dust * 100) + "%" }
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
        Label { text: Settings.only3d.haze.text; visible: config.solid }
        ComboBox {
            Layout.columnSpan: 2
            Layout.fillWidth: true
            visible: config.solid
            model: Settings.only3d.haze.items
            currentIndex: Settings.only3d.haze.values.indexOf(config.cfg_haze)
            onActivated: config.cfg_haze = Settings.only3d.haze.values[currentIndex]
        }
        Label { text: Settings.only3d.shadows.text; visible: config.solid }
        ComboBox {
            Layout.columnSpan: 2
            Layout.fillWidth: true
            visible: config.solid
            model: Settings.only3d.shadows.items
            currentIndex: Settings.only3d.shadows.values.indexOf(config.cfg_shadows)
            onActivated: config.cfg_shadows = Settings.only3d.shadows.values[currentIndex]
        }
        Label { text: Settings.only3d.refresh.text; visible: config.solid }
        ComboBox {
            Layout.columnSpan: 2
            Layout.fillWidth: true
            visible: config.solid
            model: Settings.only3d.refresh.items
            currentIndex: Settings.only3d.refresh.values.indexOf(config.cfg_refresh)
            onActivated: config.cfg_refresh = Settings.only3d.refresh.values[currentIndex]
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
