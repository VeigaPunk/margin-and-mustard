import UIKit

/// What is particular to Margin & Mustard; the rest of the shell is the same for every bundled web game.
enum Game {
    /// The game's folder in the bundle, copied from the Android app's assets.
    static let folder = "www"
    /// Behind the page until it paints, and around it.
    static let background = UIColor(red: 0x29 / 255.0, green: 0x2D / 255.0, blue: 0x25 / 255.0, alpha: 1)
    /// The page stays inside the safe area, as it stays between the system bars on Android.
    static let fullBleed = false
    static let pause = "window.MarginMustard && MarginMustard.pause()"
    static let resume = "window.MarginMustard && MarginMustard.resume()"
    /// The methods of Bridge.java. There is no exitApp(): iOS apps are left with the home gesture.
    static let bridge = """
    window.AndroidBridge = {
      haptic: kind => post('haptic', kind),
      saveRecord: save, loadRecord: load, clearRecord: clear,
      keepAwake: on => post('awake', on),
      otherAudioPlaying: () => app.otherAudio,
      getAppVersion: () => app.version,
    };
    """
}
