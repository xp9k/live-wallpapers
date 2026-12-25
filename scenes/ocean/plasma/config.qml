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
    property string cfg_moon: Settings.schema.moon.default
    property string cfg_clouds: Settings.schema.clouds.default
    property string cfg_depth: Settings.schema.depth.default
    property string cfg_clarity: Settings.schema.clarity.default
    property int cfg_waves: Settings.schema.waves.default
    property int cfg_current: Settings.schema.current.default
    property int cfg_rays: Settings.schema.rays.default
    property string cfg_fish: Settings.schema.fish.default
    property int cfg_plankton: Settings.schema.plankton.default
    property string cfg_bubbles: Settings.schema.bubbles.default
    property string cfg_glow: Settings.schema.glow.default
    property int cfg_light: Settings.schema.light.default
    property string cfg_sway: Settings.schema.sway.default
    property string cfg_quality: Settings.schema.quality.default
    property string cfg_load: Settings.schema.load.default
    property string cfg_resolution: Settings.schema.resolution.default
    property string cfg_edges: Settings.schema.edges.default
    property string cfg_water: Settings.schema.water.default
    property string cfg_haze: Settings.schema.haze.default
    property string cfg_shadows: Settings.schema.shadows.default
    property string cfg_corals: Settings.schema.corals.default
    property int cfg_fps: Settings.schema.fps.default
    property bool cfg_paused: false
    property bool cfg_autoPause: true

    // Every row is made from the name of its setting. The hour brings its minutes along.
    readonly property var groups: [
        { name: "Свет и небо", keys: ["timeMode", "hour", "moon", "clouds", "light"] },
        { name: "Море и рыбы", keys: ["depth", "clarity", "waves", "current", "rays", "fish", "plankton", "bubbles", "glow", "sway"] },
        { name: "Отрисовка", keys: ["quality", "load", "resolution", "edges", "water", "haze", "shadows", "corals", "fps", "paused", "autoPause"] }
    ]
    readonly property var special: ({
        hour: { label: "Точное время" },
        autoPause: { label: "Автопауза", note: "Когда экран закрыт развёрнутым окном" }
    })
    function title(key) {
        // The value stands beside its slider: no need for the notes in brackets.
        return (special[key] || Settings.schema[key]).label.replace(/ \(.*\)$/, "");
    }
    function get(key) { return config["cfg_" + key]; }
    function set(key, value) { config["cfg_" + key] = value; }
    function twoDigits(value) { return String(value).padStart(2, "0"); }
    // One width for the names of all groups: nothing jumps when another one is opened.
    readonly property real names: {
        let most = 0;
        for (const group of groups) for (const key of group.keys) most = Math.max(most, letters.advanceWidth(title(key)));
        return Math.ceil(most) + 4;
    }
    FontMetrics { id: letters }

    RowLayout {
        spacing: 12
        Label { text: config.title("mode"); Layout.preferredWidth: config.names }
        ComboBox {
            readonly property var values: Object.keys(Settings.schema.mode.options)
            Layout.fillWidth: true
            Layout.maximumWidth: 420
            model: values.map(name => Settings.schema.mode.options[name])
            currentIndex: values.indexOf(config.cfg_mode)
            onActivated: config.cfg_mode = values[currentIndex]
        }
    }
    TabBar {
        id: tabs
        Layout.fillWidth: true
        Repeater {
            model: config.groups
            TabButton { text: modelData.name }
        }
    }
    ScrollView {
        id: scroll
        Layout.fillWidth: true
        Layout.fillHeight: true
        Layout.minimumHeight: 160
        contentWidth: availableWidth
        clip: true

        ColumnLayout {
            width: scroll.availableWidth
            Repeater {
                model: config.groups[tabs.currentIndex].keys
                RowLayout {
                    id: row
                    readonly property string key: modelData
                    readonly property var item: Settings.schema[key] || ({})
                    readonly property bool list: item.options !== undefined
                    readonly property bool clock: key === "hour"
                    readonly property bool number: !clock && item.max !== undefined
                    readonly property bool flag: !clock && !list && !number
                    spacing: 12
                    // Some settings work in the 3D version only.
                    visible: !item.only || item.only === config.cfg_mode
                    enabled: !clock || config.cfg_timeMode !== "auto"

                    Label { text: config.title(row.key); Layout.preferredWidth: config.names }
                    ComboBox {
                        readonly property var values: row.list ? Object.keys(row.item.options) : []
                        visible: row.list
                        Layout.fillWidth: true
                        Layout.maximumWidth: 420
                        model: values.map(name => row.item.options[name])
                        currentIndex: row.list ? values.indexOf(config.get(row.key)) : -1
                        onActivated: config.set(row.key, values[currentIndex])
                    }
                    SpinBox {
                        visible: row.clock
                        from: Settings.schema.hour.min; to: Settings.schema.hour.max
                        editable: true; wrap: true
                        value: config.cfg_hour
                        textFromValue: config.twoDigits
                        onValueModified: config.cfg_hour = value
                    }
                    Label { visible: row.clock; text: ":" }
                    SpinBox {
                        visible: row.clock
                        from: Settings.schema.minute.min; to: Settings.schema.minute.max
                        editable: true; wrap: true
                        value: config.cfg_minute
                        textFromValue: config.twoDigits
                        onValueModified: config.cfg_minute = value
                    }
                    Slider {
                        visible: row.number
                        Layout.fillWidth: true
                        Layout.maximumWidth: 420
                        from: row.number ? row.item.min : 0; to: row.number ? row.item.max : 1
                        stepSize: 5
                        snapMode: Slider.SnapAlways
                        value: row.number ? config.get(row.key) : 0
                        onMoved: config.set(row.key, Math.round(value))
                    }
                    Label {
                        visible: row.number
                        text: !row.number ? "" : config.get(row.key) + (row.key === "fps" ? " кадров в секунду" : "%")
                    }
                    CheckBox {
                        visible: row.flag
                        text: (config.special[row.key] || {}).note || ""
                        checked: row.flag && config.get(row.key)
                        onToggled: config.set(row.key, checked)
                    }
                    Item { Layout.fillWidth: !row.list && !row.number }
                }
            }
        }
    }
}
