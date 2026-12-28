# The page calls these by name through window.AndroidBridge.
-keepattributes *Annotation*,JavascriptInterface
-keepclassmembers class com.veigapunk.marginmustard.Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
