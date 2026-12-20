package com.game11.hub;

import android.app.Activity;
import android.webkit.WebResourceResponse;
import java.util.HashMap;
import android.view.View;
import android.widget.*;
import java.io.*;
import java.net.*;
import java.util.Locale;
import org.json.*;

final class ResourceInstaller {
    private final Activity activity;
    private final Runnable ready;
    private Thread worker;
    private InstallScreen screen;
    private final HashMap<String, String[]> binaries = new HashMap<>();
    private File directory;
    private long lastProgress;
    ResourceInstaller(Activity activity, Runnable ready) { this.activity = activity; this.ready = ready; }
    String server() { return activity.getPreferences(0).getString("resource-server", BuildConfig.RESOURCE_SERVER); }
    InputStream open(String path) throws Exception { return new FileInputStream(ResourceFiles.resolve(directory, path)); }

    WebResourceResponse unityResponse(String path) {
        try {
            if (path.contains("..") || path.contains("\\")) throw new IOException("Invalid path");
            String[] parts = binaries.get(path);
            String mime = path.endsWith(".wasm") ? "application/wasm" :
                    path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" :
                    path.endsWith(".html") ? "text/html" : path.endsWith(".png") ? "image/png" :
                    path.endsWith(".ico") ? "image/x-icon" : "application/octet-stream";
            InputStream stream;
            long length = 0;
            if (parts != null) {
                for (String part : parts) length += ResourceFiles.resolve(directory, part).length();
                stream = ResourceFiles.openParts(directory, parts);
            } else {
                stream = activity.getAssets().open(path);
                length = stream.available();
            }
            HashMap<String,String> headers = new HashMap<>();
            headers.put("Content-Length", Long.toString(length));
            headers.put("Cache-Control", "no-store");
            return new WebResourceResponse(mime, mime.startsWith("text/") ? "UTF-8" : null,
                    200, "OK", headers, stream);
        } catch (IOException error) {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null,
                    new ByteArrayInputStream(new byte[0]));
        }
    }

    void start() {
        screen = new InstallScreen(activity, server(), this::download);
        download();
    }

    private void download() {
        screen.begin();
        final String base = screen.address();
        worker = new Thread(() -> {
            try {
                URI uri = new URI(base);
                if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null || uri.getQuery() != null || uri.getFragment() != null || !uri.getPath().isEmpty()) throw new IOException("HTTPS origin required");
                StringBuilder text = new StringBuilder();
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(activity.getAssets().open("assets-manifest.json"), "UTF-8"))) {
                    String line; while ((line = reader.readLine()) != null) text.append(line);
                }
                JSONObject manifest = new JSONObject(text.toString());
                String version = manifest.getString("version");
                if (manifest.getInt("schema") != 1 || !version.matches("[a-f0-9]{64}")) throw new IOException("Invalid resource manifest");
                directory = new File(activity.getFilesDir(), "resources/" + version);
                if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException("Cannot create resource cache");
                JSONObject unity = manifest.getJSONObject("unity");
                java.util.Iterator<String> keys = unity.keys();
                while (keys.hasNext()) {
                    String name = keys.next();
                    JSONArray parts = unity.getJSONArray(name);
                    String[] paths = new String[parts.length()];
                    for (int i = 0; i < paths.length; i++) paths[i] = parts.getString(i);
                    binaries.put(name, paths);
                }
                JSONArray files = manifest.getJSONArray("files");
                long total = manifest.getLong("totalBytes"), complete = 0;
                for (int i = 0; i < files.length(); i++) {
                    if (Thread.currentThread().isInterrupted()) return;
                    JSONObject entry = files.getJSONObject(i);
                    String path = entry.getString("path"), sha = entry.getString("sha256");
                    long size = entry.getLong("size");
                    File file = ResourceFiles.resolve(directory, path);
                    if (!ResourceFiles.valid(file, size, sha) && !ResourceFiles.reuse(directory,path,size,sha)) {
                        if (directory.getUsableSpace() < ResourceFiles.pendingBytes(file, size) + 8L * 1024 * 1024) throw new IOException("Insufficient storage");
                        final long before = complete;
                        URI source = path.startsWith("games/") ? new URI("https://game11-downloads.game11.workers.dev") : uri;
                        URL url = new URI(source.getScheme(), null, source.getHost(), source.getPort(), "/" + path, null, null).toURL();
                        for (int attempt = 0; ; attempt++) {
                            try {
                                ResourceFiles.download(url, file, size, sha,
                                        bytes -> update(before + Math.min(bytes, size - 1), total, true));
                                break;
                            } catch (IOException failure) {
                                if (attempt >= 2 || Thread.currentThread().isInterrupted()) throw failure;
                                Thread.sleep(1000L << attempt);
                            }
                        }
                    }
                    complete += size; update(complete, total, false);
                }
                activity.getPreferences(0).edit().putString("resource-server", base).apply();
                activity.runOnUiThread(() -> { if (!activity.isDestroyed()) ready.run(); });
            } catch (Exception error) {
                if (Thread.currentThread().isInterrupted()) return;
                android.util.Log.w("Game11Resources", "Resource installation failed", error);
                activity.runOnUiThread(() -> {
                    if (activity.isDestroyed()) return;
                    screen.fail();
                });
            }
        }, "game11-resources");
        worker.start();
    }
    private void update(long done, long total, boolean downloading) {
        long now = System.currentTimeMillis();
        if (now - lastProgress < 120 && done != total) return;
        lastProgress = now;
        activity.runOnUiThread(() -> {
            if (activity.isDestroyed()) return;
            screen.update(done, total, downloading);
        });
    }
    void stop() { if (worker != null) worker.interrupt(); }
}
