package com.veigapunk.marginmustard;

import android.annotation.SuppressLint;
import android.annotation.TargetApi;
import android.app.Activity;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

/** A single full-screen WebView running the bundled game, with the system's edges handled natively. */
public final class MainActivity extends Activity {
    private static final String BACK_JS = "!!(window.MarginMustard&&window.MarginMustard.back())";
    private static final String PAUSE_JS = "window.MarginMustard&&window.MarginMustard.pause()";
    private static final String RESUME_JS = "window.MarginMustard&&window.MarginMustard.resume()";

    private FrameLayout root;
    private WebView web;
    private OnBackInvokedCallback backCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        goEdgeToEdge();
        setVolumeControlStream(AudioManager.STREAM_MUSIC); // the volume keys always mean the game

        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.ink)); // shows behind the bars and the cutout
        root.setOnApplyWindowInsetsListener((view, insets) -> applyInsets(view, insets));
        setContentView(root, new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        openOffice();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            backCallback = this::handleBack;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCallback);
        }
    }

    // ---- Window -----------------------------------------------------------------------------

    @SuppressWarnings("deprecation")
    private void goEdgeToEdge() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setNavigationBarContrastEnforced(false);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false);
        } else {
            window.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    /** The page background under both bars is ink, so the system icons must be light. */
    private void useLightIcons() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController c = getWindow().getInsetsController();
            int dark = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (c != null) c.setSystemBarsAppearance(0, dark);
        }
    }

    @SuppressWarnings("deprecation")
    private WindowInsets applyInsets(View view, WindowInsets insets) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            view.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsets.CONSUMED;
        }
        // On API 28 and 29 the system window insets already include a cutout that sits under a bar.
        int left = insets.getSystemWindowInsetLeft();
        int top = insets.getSystemWindowInsetTop();
        int right = insets.getSystemWindowInsetRight();
        int bottom = insets.getSystemWindowInsetBottom();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && insets.getDisplayCutout() != null) {
            left = Math.max(left, insets.getDisplayCutout().getSafeInsetLeft());
            top = Math.max(top, insets.getDisplayCutout().getSafeInsetTop());
            right = Math.max(right, insets.getDisplayCutout().getSafeInsetRight());
            bottom = Math.max(bottom, insets.getDisplayCutout().getSafeInsetBottom());
        }
        view.setPadding(left, top, right, bottom);
        return insets.consumeSystemWindowInsets();
    }

    // ---- WebView ----------------------------------------------------------------------------

    private void openOffice() {
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        try {
            web = new WebView(this);
        } catch (RuntimeException e) { // no WebView provider installed, or it is being updated
            TextView sorry = new TextView(this);
            sorry.setText(R.string.no_webview);
            sorry.setTextColor(getColor(R.color.cream));
            sorry.setGravity(Gravity.CENTER);
            sorry.setTextSize(18);
            int pad = Math.round(28 * getResources().getDisplayMetrics().density);
            sorry.setPadding(pad, pad, pad, pad);
            root.addView(sorry);
            return;
        }
        configure(web);
        root.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.loadUrl(AssetServer.START_URL);
    }

    @SuppressLint("SetJavaScriptEnabled") // only bundled pages can ever load; see AssetServer
    private void configure(WebView w) {
        w.setBackgroundColor(Color.TRANSPARENT); // the ink root shows until the first paint
        w.setOverScrollMode(View.OVER_SCROLL_NEVER);
        w.setVerticalScrollBarEnabled(false);
        w.setHorizontalScrollBarEnabled(false);
        w.setHapticFeedbackEnabled(false);
        w.setLongClickable(false);
        w.setOnLongClickListener(v -> true); // no selection handles or context menus

        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setGeolocationEnabled(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        applyFontScale(s, getResources().getConfiguration());
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            s.setAlgorithmicDarkeningAllowed(false);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            neverForceDark(s);
        }

        w.addJavascriptInterface(new Bridge(this), "AndroidBridge");
        w.setWebViewClient(new Client(new AssetServer(getAssets())));
    }

    @SuppressLint("UseRequiresApi") // @RequiresApi lives in AndroidX, which this project does not use
    @TargetApi(Build.VERSION_CODES.Q)
    @SuppressWarnings("deprecation")
    private static void neverForceDark(WebSettings s) {
        s.setForceDark(WebSettings.FORCE_DARK_OFF);
    }

    /** Follows the system font size within the range the layout is tested for. */
    private static void applyFontScale(WebSettings s, Configuration c) {
        s.setTextZoom(Math.round(100 * Math.max(0.85f, Math.min(1.3f, c.fontScale))));
    }

    private final class Client extends WebViewClient {
        private final AssetServer server;

        Client(AssetServer server) {
            this.server = server;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            return server.serve(request.getUrl(), request.getMethod());
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !AssetServer.isOurs(request.getUrl()); // swallow anything that tries to leave
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // The page autosaves, so a fresh WebView picks up a few seconds back.
            if (view == web) {
                root.removeView(web);
                web.destroy();
                web = null;
                if (!isFinishing() && !isDestroyed()) openOffice();
            }
            return true;
        }
    }

    private void js(String code) {
        if (web != null) web.evaluateJavascript(code, null);
    }

    // ---- Lifecycle --------------------------------------------------------------------------

    @Override
    protected void onResume() {
        super.onResume();
        useLightIcons();
        if (web != null) {
            web.onResume();
            js(RESUME_JS);
        }
    }

    @Override
    protected void onPause() {
        // The page saves and falls silent here; onPause() then also flips document.hidden, which does the same.
        if (web != null) {
            js(PAUSE_JS);
            web.onPause();
        }
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        super.onPause();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        if (web != null) applyFontScale(web.getSettings(), newConfig);
        if (root != null) root.requestApplyInsets();
        useLightIcons();
    }

    @Override
    protected void onDestroy() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && backCallback != null) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backCallback);
        }
        if (web != null) {
            root.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    // ---- Back -------------------------------------------------------------------------------

    private void handleBack() {
        if (web == null) {
            finish();
            return;
        }
        web.evaluateJavascript(BACK_JS, handled -> {
            if (!"true".equals(handled)) finish(); // page not ready: behave like any other app
        });
    }

    @SuppressLint("GestureBackNavigation") // API 33+ uses the dispatcher registered in onCreate
    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        handleBack();
    }
}
