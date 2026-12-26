import QtQuick
import QtQuick.Controls
import QtQuick.Layouts
import "SceneConfig.js" as Settings

// Common to all scenes: the version of the scene above, the other settings on tabs. What stands on
// them is described in build/menus.cjs. The saved settings are properties of config.qml, which the
// build makes for every scene.
ColumnLayout {
    id: config
    // Set by the Plasma wallpaper configuration dialog.
    property var configDialog
    property var wallpaperConfiguration

    function get(key) { return config["cfg_" + key]; }
    function set(key, value) { config["cfg_" + key] = value; }
    // The number that the user sees: some scenes save 100% as 1.
    function number(key) { return Math.round(get(key) * (Settings.rows[key].scale || 1)); }
    function setNumber(key, value) { set(key, Math.round(value) / (Settings.rows[key].scale || 1)); }
    readonly property var sides: ["впереди", "впереди справа", "справа", "сзади справа", "сзади", "сзади слева", "слева", "впереди слева"]
    function numberText(key) {
        const value = number(key);
        if (key === "sunrise") return value + "°, " + sides[Math.round(value / 45) % 8];
        if (key === "fps") return value + " в секунду";
        return value + (Settings.rows[key].percent ? "%" : "");
    }

    // The time of day in minutes. Some scenes save the minutes apart, others as a fraction of the hour.
    readonly property bool apart: Settings.rows.hour.apart
    readonly property int time: Math.round((get("hour") + (apart ? get("minute") / 60 : 0)) * 60) % 1440
    function setTime(hour, minute) {
        set("hour", apart ? hour : hour + minute / 60);
        if (apart) set("minute", minute);
    }
    function twoDigits(value) { return String(value).padStart(2, "0"); }

    // One width for the names on all tabs: nothing jumps when another one is opened.
    readonly property real names: {
        let most = 0;
        for (const key in Settings.rows) most = Math.max(most, letters.advanceWidth(Settings.rows[key].label));
        return Math.ceil(most) + 4;
    }
    FontMetrics { id: letters }
    // Plasma 6 leaves the margins of the page to the wallpaper, build/plasma5.cjs takes them away.
    readonly property int margin: 8

    RowLayout {
        id: version
        Layout.leftMargin: config.margin
        Layout.rightMargin: config.margin
        readonly property var item: Settings.rows.mode || ({ label: "", options: {} })
        // Not every scene has two versions.
        visible: Settings.rows.mode !== undefined
        spacing: 12
        Label { text: version.item.label; Layout.preferredWidth: config.names }
        ComboBox {
            readonly property var values: Object.keys(version.item.options)
            Layout.fillWidth: true
            Layout.maximumWidth: 420
            model: values.map(name => version.item.options[name])
            currentIndex: values.indexOf(config.get("mode"))
            onActivated: config.set("mode", values[currentIndex])
        }
    }
    TabBar {
        id: tabs
        Layout.fillWidth: true
        Repeater {
            model: Settings.tabs
            TabButton { text: modelData.name }
        }
    }
    ScrollView {
        id: scroll
        Layout.leftMargin: config.margin
        Layout.rightMargin: config.margin
        Layout.fillWidth: true
        // Plasma gives the page all the height that it asks for, also below the edge of the window. With a
        // small one the rows scroll here, and the version and the tabs stay in sight.
        Layout.fillHeight: true
        Layout.minimumHeight: 160
        Layout.preferredHeight: 160
        contentWidth: availableWidth
        clip: true

        ColumnLayout {
            width: scroll.availableWidth
            Repeater {
                model: Settings.tabs[tabs.currentIndex].keys
                RowLayout {
                    id: row
                    readonly property string key: modelData
                    readonly property var item: Settings.rows[key]
                    readonly property bool list: item.options !== undefined
                    readonly property bool clock: key === "hour"
                    readonly property bool number: item.max !== undefined
                    readonly property bool flag: !clock && !list && !number
                    spacing: 12
                    // Some settings work in the 3D version only.
                    visible: !item.only || item.only === config.get("mode")
                    enabled: !clock || config.get("timeMode") !== "auto"

                    Label { text: row.item.label; Layout.preferredWidth: config.names }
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
                        from: 0; to: 23
                        editable: true; wrap: true
                        value: Math.floor(config.time / 60)
                        textFromValue: config.twoDigits
                        onValueModified: config.setTime(value, config.time % 60)
                    }
                    Label { visible: row.clock; text: ":" }
                    SpinBox {
                        visible: row.clock
                        from: 0; to: 59
                        editable: true; wrap: true
                        value: config.time % 60
                        textFromValue: config.twoDigits
                        onValueModified: config.setTime(Math.floor(config.time / 60), value)
                    }
                    Slider {
                        visible: row.number
                        Layout.fillWidth: true
                        Layout.maximumWidth: 420
                        from: row.number ? row.item.min : 0; to: row.number ? row.item.max : 1
                        // Fireflies are counted one by one, and a range such as 8 to 60 has no steps of five.
                        stepSize: row.key === "fireflies" || row.number && row.item.min % 5 ? 1 : 5
                        snapMode: Slider.SnapAlways
                        value: row.number ? config.number(row.key) : 0
                        onMoved: config.setNumber(row.key, value)
                    }
                    Label { visible: row.number; text: row.number ? config.numberText(row.key) : "" }
                    CheckBox {
                        visible: row.flag
                        text: row.item.note || ""
                        checked: row.flag && config.get(row.key)
                        onToggled: config.set(row.key, checked)
                    }
                    Item { Layout.fillWidth: !row.list && !row.number }
                }
            }
        }
    }
}
