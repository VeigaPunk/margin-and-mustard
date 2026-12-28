package com.veigapunk.marginmustard;

import android.app.Activity;
import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.webkit.JavascriptInterface;

/** The whole surface the page can reach: window.AndroidBridge. Called on a WebView worker thread. */
final class Bridge {
    private final Activity activity;
    private final Vibrator vibrator;

    Bridge(Activity activity) {
        this.activity = activity;
        this.vibrator = findVibrator(activity);
    }

    @SuppressWarnings("deprecation")
    private static Vibrator findVibrator(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager manager = context.getSystemService(VibratorManager.class);
            return manager == null ? null : manager.getDefaultVibrator();
        }
        return (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
    }

    @JavascriptInterface
    public void haptic(String kind) {
        if (vibrator == null || !vibrator.hasVibrator()) return;
        String k = kind == null ? "tap" : kind;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                int effect;
                switch (k) {
                    case "heavy":
                        effect = VibrationEffect.EFFECT_HEAVY_CLICK;
                        break;
                    case "error":
                    case "success":
                        effect = VibrationEffect.EFFECT_DOUBLE_CLICK;
                        break;
                    case "confirm":
                        effect = VibrationEffect.EFFECT_CLICK;
                        break;
                    default:
                        effect = VibrationEffect.EFFECT_TICK;
                }
                vibrator.vibrate(VibrationEffect.createPredefined(effect));
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createOneShot(millis(k), VibrationEffect.DEFAULT_AMPLITUDE));
            } else {
                legacyVibrate(millis(k));
            }
        } catch (RuntimeException ignored) {
            // Some vendors throw for unsupported effects. A missing buzz is not worth a crash.
        }
    }

    private static long millis(String kind) {
        switch (kind) {
            case "heavy":
                return 45;
            case "error":
            case "success":
                return 30;
            case "confirm":
                return 18;
            default:
                return 10;
        }
    }

    @SuppressWarnings("deprecation")
    private void legacyVibrate(long ms) {
        vibrator.vibrate(ms);
    }

    @JavascriptInterface
    public void exitApp() {
        activity.runOnUiThread(activity::finishAndRemoveTask);
    }

    @JavascriptInterface
    public String getAppVersion() {
        return BuildConfig.VERSION_NAME;
    }
}
