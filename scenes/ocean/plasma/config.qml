import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import "SceneConfig.js" as Settings

ColumnLayout {
    id: config
    // Set by the Plasma wallpaper configuration dialog.
    property var configDialog
    property var wallpaperConfiguration
    property string cfg_mode: Settings.schema.mode.default
    property string cfg_timeMode: Settings.schema.timeMode.default
    property int cfg_hour: Settings.schema.hour.default
    property int cfg_minute: Settings.schema.minute.default
    property string cfg_quality: Settings.schema.quality.default
    property string cfg_resolution: Settings.schema.resolution.default
    property string cfg_edges: Settings.schema.edges.default
    property string cfg_water: Settings.schema.water.default
    property int cfg_fps: Settings.schema.fps.default
    property bool cfg_autoPause: true

    // Some settings work in the 3D version only.
    readonly property bool solid: cfg_mode === "3d"
    readonly property var modes: Object.keys(Settings.schema.mode.options)
    readonly property var timeModes: Object.keys(Settings.schema.timeMode.options)
    readonly property var qualities: Object.keys(Settings.schema.quality.options)
    function twoDigits(value) { return String(value).padStart(2, "0"); }

    GridLayout {
        columns: 2
        columnSpacing: 12
        Label { text: Settings.schema.mode.label }
        ComboBox {
            Layout.minimumWidth: modeMetrics.width + 70
            TextMetrics { id: modeMetrics; text: Settings.schema.mode.options["2.5d"] }
            model: config.modes.map(name => Settings.schema.mode.options[name])
            currentIndex: config.modes.indexOf(config.cfg_mode)
            onActivated: config.cfg_mode = config.modes[currentIndex]
        }
        Label { text: Settings.schema.timeMode.label }
        ComboBox {
            Layout.minimumWidth: metrics.width + 70
            TextMetrics { id: metrics; text: Settings.schema.timeMode.options.auto }
            model: config.timeModes.map(name => Settings.schema.timeMode.options[name])
            currentIndex: config.timeModes.indexOf(config.cfg_timeMode)
            onActivated: config.cfg_timeMode = config.timeModes[currentIndex]
        }
        Label { text: "Точное время"; enabled: clock.enabled }
        RowLayout {
            id: clock
            enabled: config.cfg_timeMode === "manual"
            SpinBox {
                from: Settings.schema.hour.min; to: Settings.schema.hour.max
                editable: true; wrap: true
                value: config.cfg_hour
                textFromValue: config.twoDigits
                onValueModified: config.cfg_hour = value
            }
            Label { text: ":" }
            SpinBox {
                from: Settings.schema.minute.min; to: Settings.schema.minute.max
                editable: true; wrap: true
                value: config.cfg_minute
                textFromValue: config.twoDigits
                onValueModified: config.cfg_minute = value
            }
        }
        Label { text: Settings.schema.quality.label }
        ComboBox {
            model: config.qualities.map(name => Settings.schema.quality.options[name])
            currentIndex: config.qualities.indexOf(config.cfg_quality)
            onActivated: config.cfg_quality = config.qualities[currentIndex]
        }
        Label { text: Settings.schema.resolution.label; visible: config.solid }
        ComboBox {
            Layout.fillWidth: true
            visible: config.solid
            readonly property var names: Object.keys(Settings.schema.resolution.options)
            model: names.map(name => Settings.schema.resolution.options[name])
            currentIndex: names.indexOf(config.cfg_resolution)
            onActivated: config.cfg_resolution = names[currentIndex]
        }
        Label { text: Settings.schema.edges.label; visible: config.solid }
        ComboBox {
            Layout.fillWidth: true
            visible: config.solid
            readonly property var names: Object.keys(Settings.schema.edges.options)
            model: names.map(name => Settings.schema.edges.options[name])
            currentIndex: names.indexOf(config.cfg_edges)
            onActivated: config.cfg_edges = names[currentIndex]
        }
        Label { text: Settings.schema.water.label; visible: config.solid }
        ComboBox {
            Layout.fillWidth: true
            visible: config.solid
            readonly property var names: Object.keys(Settings.schema.water.options)
            model: names.map(name => Settings.schema.water.options[name])
            currentIndex: names.indexOf(config.cfg_water)
            onActivated: config.cfg_water = names[currentIndex]
        }
        Label { text: Settings.schema.fps.label }
        SpinBox {
            from: Settings.schema.fps.min; to: Settings.schema.fps.max
            stepSize: 5
            editable: true
            value: config.cfg_fps
            onValueModified: config.cfg_fps = value
        }
        Label { text: "Автопауза" }
        CheckBox {
            text: "Когда экран закрыт развёрнутым окном"
            checked: config.cfg_autoPause
            onToggled: config.cfg_autoPause = checked
        }
    }
    Item { Layout.fillHeight: true }
}
