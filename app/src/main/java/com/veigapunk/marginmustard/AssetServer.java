package com.veigapunk.marginmustard;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Serves assets/www from a stable https origin. The origin never reaches the network: every request the
 * WebView makes is answered here, and anything that is not a bundled file is refused.
 */
final class AssetServer {
    static final String HOST = "appassets.androidplatform.net";
    static final String START_URL = "https://" + HOST + "/index.html";
    private static final String ROOT = "www/";

    private final AssetManager assets;

    AssetServer(AssetManager assets) {
        this.assets = assets;
    }

    static boolean isOurs(Uri uri) {
        return uri != null && "https".equals(uri.getScheme()) && HOST.equals(uri.getHost()) && uri.getPort() == -1;
    }

    WebResourceResponse serve(Uri uri, String method) {
        if (!isOurs(uri) || !"GET".equals(method)) return refuse(403, "Forbidden");
        String path = safePath(uri.getPath()); // getPath() has already decoded percent escapes
        if (path == null) return refuse(403, "Forbidden");
        String type = mimeType(path);
        if (type == null) return refuse(404, "Not Found");
        try {
            InputStream in = assets.open(ROOT + path, AssetManager.ACCESS_STREAMING);
            boolean text = type.startsWith("text/") || type.equals("image/svg+xml");
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-cache");
            headers.put("X-Content-Type-Options", "nosniff");
            // Fonts and modules are fetched in CORS mode; same-origin, but older WebViews want to be told.
            headers.put("Access-Control-Allow-Origin", "https://" + HOST);
            return new WebResourceResponse(type, text ? "utf-8" : null, 200, "OK", headers, in);
        } catch (IOException e) {
            return refuse(404, "Not Found");
        }
    }

    /** Normalises a request path, or returns null if it tries to leave the www folder. */
    static String safePath(String raw) {
        if (raw == null) return null;
        String path = raw;
        while (path.startsWith("/")) path = path.substring(1);
        if (path.isEmpty()) return "index.html";
        if (path.indexOf('\\') >= 0 || path.indexOf('\0') >= 0 || path.indexOf('%') >= 0) return null;
        for (String part : path.split("/", -1)) {
            if (part.isEmpty() || part.equals(".") || part.equals("..")) return null;
        }
        return path;
    }

    static String mimeType(String path) {
        String p = path.toLowerCase(Locale.ROOT);
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".txt")) return "text/plain";
        if (p.endsWith(".json")) return "application/json";
        return null;
    }

    private static WebResourceResponse refuse(int code, String reason) {
        return new WebResourceResponse("text/plain", "utf-8", code, reason,
                new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
    }
}
