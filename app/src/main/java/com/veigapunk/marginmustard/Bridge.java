package com.veigapunk.marginmustard;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.media.AudioManager;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;

/** The whole surface the page can reach: window.AndroidBridge. Called on a WebView worker thread. */
final class Bridge {
    /** The page's records are mirrored here so they outlive a cleared or damaged WebView profile. */
    private static final String FILES = "filing-cabinet";
    private static final int MAX_KEY = 64;
    private static final int MAX_VALUE = 512 * 1024;

    private final Activity activity;
    private final Vibrator vibrator;
    private final SharedPreferences cabinet;
    private final AudioManager audio;

    Bridge(Activity activity) {
        this.activity = activity;
        this.vibrator = findVibrator(activity);
        this.cabinet = activity.getSharedPreferences(FILES, Context.MODE_PRIVATE);
        this.audio = (AudioManager) activity.getSystemService(Context.AUDIO_SERVICE);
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

    // ---- Records ----------------------------------------------------------------------------
    // apply() writes in the background and Android flushes it when the activity stops, so a save made as the
    // app is swiped away still reaches the disk. WebView's own storage gives no such promise.

    private static boolean goodKey(String key) {
        return key != null && !key.isEmpty() && key.length() <= MAX_KEY;
    }

    @JavascriptInterface
    public boolean saveRecord(String key, String value) {
        if (!goodKey(key) || value == null || value.length() > MAX_VALUE) return false;
        cabinet.edit().putString(key, value).apply();
        return true;
    }

    @JavascriptInterface
    public String loadRecord(String key) {
        if (!goodKey(key)) return "";
        try {
            String value = cabinet.getString(key, "");
            return value == null ? "" : value;
        } catch (ClassCastException e) { // not ours
            return "";
        }
    }

    @JavascriptInterface
    public void clearRecord(String key) {
        if (goodKey(key)) cabinet.edit().remove(key).apply();
    }

    // ---- Manners ----------------------------------------------------------------------------

    /** Keeps the screen on while the company is trading; a paused or closed office may sleep. */
    @JavascriptInterface
    public void keepAwake(final boolean on) {
        activity.runOnUiThread(() -> {
            if (on) activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }

    /** True when another app is already playing music or a podcast, so the page can leave its own score off. */
    @JavascriptInterface
    public boolean otherAudioPlaying() {
        try {
            return audio != null && audio.isMusicActive();
        } catch (RuntimeException e) {
            return false;
        }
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
