import QtQuick
import QtWebEngine
import "SceneConfig.js" as Settings

// Common to all scenes: the same page as on Windows, shown by Qt WebEngine.
Item {
    id: scene
    clip: true
    // Saved settings of the wallpaper. Settings.page.keys names those the page receives.
    property var configuration
    property bool paused: false
    property bool loaded: false

    // Empty for a scene with a single version.
    readonly property string mode: configuration.mode || ""
    readonly property string values: {
        const chosen = {};
        for (const key of Settings.page.keys) chosen[key] = configuration[key];
        return JSON.stringify(chosen);
    }
    function apply() {
        const page = Settings.page.api;
        if (loaded) loader.item.runJavaScript(page + ".configure(" + values + ");" + page + ".pause(" + paused + ")");
    }
    onValuesChanged: apply()
    onPausedChanged: apply()
    onLoadedChanged: apply()

    Rectangle { anchors.fill: parent; color: Settings.page.colour }

    // Shown after a crash of the page and on the software renderer of Plasma. Qt WebEngine
    // is not started there: without OpenGL its GPU process would end plasmashell.
    // Pages without a loading screen of their own also start over this picture.
    Image {
        visible: Settings.page.stillFirst || !loader.active || restart.running
        readonly property real aspect: sourceSize.height > 0 ? sourceSize.width / sourceSize.height : 16 / 9
        source: "../web/still.jpg"
        asynchronous: true
        // The page cuts the picture in the same place on narrow screens.
        width: Math.max(scene.width, scene.height * aspect)
        height: width / aspect
        x: (scene.width - width) * Settings.page.focus
        y: (scene.height - height) * 0.5
    }

    Loader {
        id: loader
        anchors.fill: parent
        // The mouse belongs to the desktop: Qt WebEngine 5 would open its own menu after a reload.
        enabled: false
        active: GraphicsInfo.api !== GraphicsInfo.Unknown && GraphicsInfo.api !== GraphicsInfo.Software
        sourceComponent: WebEngineView {
            // The version is known at once, so the other one is never loaded in vain.
            url: Qt.resolvedUrl("../web/index.html") + (scene.mode ? "?mode=" + scene.mode : "")
            backgroundColor: Settings.page.stillFirst || restart.running ? "transparent" : Settings.page.colour
            settings.focusOnNavigationEnabled: false
            settings.showScrollBars: false
            onLoadingChanged: scene.loaded = !loading
            // A lost web process (a driver reset, for example) must not stop the wallpaper for good.
            onRenderProcessTerminated: { scene.loaded = false; restart.start(); }
        }
    }
    Timer { id: restart; interval: 5000; onTriggered: loader.item.reload() }
}
