package com.game11.hub;

import android.app.Activity;
import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.PermissionRequest;
import android.webkit.JavascriptInterface;
import android.content.pm.ActivityInfo;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.InputStream;

public class MainActivity extends Activity {
    private WebView web;
    private Integer beforeBilliards;
    private PermissionRequest pendingMicrophone;
    private ValueCallback<Uri[]> photoCallback;
    private ResourceInstaller resources;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (android.os.Build.VERSION.SDK_INT >= 26) {
            android.app.NotificationManager manager = getSystemService(android.app.NotificationManager.class);
            android.app.NotificationChannel channel = new android.app.NotificationChannel("game11-chat-v2", "Lama · لمة مغربية", android.app.NotificationManager.IMPORTANCE_DEFAULT);
            channel.setSound(android.provider.Settings.System.DEFAULT_NOTIFICATION_URI, new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION).build());
            channel.enableVibration(true);
            manager.createNotificationChannel(channel);
        }
        if (android.os.Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        resources = new ResourceInstaller(this, this::openGame);
        resources.start();
    }
    private void openGame() {
        web = new WebView(this);
        web.setBackgroundColor(0xFF031C1B);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface public String serverUrl() { return resources.server(); }
            @JavascriptInterface public String notificationStatus() {
                if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return "denied";
                android.app.NotificationManager manager = getSystemService(android.app.NotificationManager.class);
                if (!manager.areNotificationsEnabled()) return "denied";
                if (android.os.Build.VERSION.SDK_INT >= 26) {
                    android.app.NotificationChannel channel = manager.getNotificationChannel("game11-chat-v2");
                    if (channel != null && channel.getImportance() == android.app.NotificationManager.IMPORTANCE_NONE) return "denied";
                }
                return "granted";
            }
            @JavascriptInterface public void requestNotifications() {
                runOnUiThread(() -> {
                    if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 102);
                });
            }
            @JavascriptInterface public void notifyMessage() {
                notifyContent("Lama · لمة مغربية", "عندك رسالة جديدة فاللمة");
            }
            @JavascriptInterface public void notifyContent(String title, String message) {
                runOnUiThread(() -> {
                    if (web == null || !"app.game11.local".equals(Uri.parse(web.getUrl()).getHost())) return;
                    if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
                    Intent intent = new Intent(MainActivity.this, MainActivity.class);
                    intent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                    android.app.PendingIntent tap = android.app.PendingIntent.getActivity(MainActivity.this, 0, intent, android.app.PendingIntent.FLAG_UPDATE_CURRENT | android.app.PendingIntent.FLAG_IMMUTABLE);
                    android.app.Notification.Builder notice = android.os.Build.VERSION.SDK_INT >= 26
                        ? new android.app.Notification.Builder(MainActivity.this, "game11-chat-v2") : new android.app.Notification.Builder(MainActivity.this);
                    String safeTitle = title == null ? "Lama · لمة مغربية" : title.substring(0, Math.min(title.length(), 60));
                    String safeMessage = message == null ? "" : message.substring(0, Math.min(message.length(), 180));
                    notice.setSmallIcon(R.drawable.ic_launcher_foreground).setContentTitle(safeTitle)
                        .setContentText(safeMessage).setStyle(new android.app.Notification.BigTextStyle().bigText(safeMessage)).setContentIntent(tap).setAutoCancel(true)
                        .setDefaults(android.app.Notification.DEFAULT_SOUND | android.app.Notification.DEFAULT_VIBRATE)
                        .setVisibility(android.app.Notification.VISIBILITY_PRIVATE);
                    getSystemService(android.app.NotificationManager.class).notify(11, notice.build());
                });
            }
            @JavascriptInterface public void setBilliards(boolean enabled) {
                runOnUiThread(() -> {
                    if (web == null || web.getUrl() == null || !"app.game11.local".equals(Uri.parse(web.getUrl()).getHost())) return;
                    if (enabled && beforeBilliards == null) {
                        beforeBilliards = getRequestedOrientation();
                        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE);
                    } else if (!enabled && beforeBilliards != null) {
                        setRequestedOrientation(beforeBilliards);
                        beforeBilliards = null;
                    }
                });
            }
            @JavascriptInterface public void setLandscape(boolean enabled) {
                runOnUiThread(() -> {
                    if (beforeBilliards == null && web != null && web.getUrl() != null && "app.game11.local".equals(Uri.parse(web.getUrl()).getHost()))
                        setRequestedOrientation(enabled ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
                });
            }
            @JavascriptInterface public void setImmersive(boolean enabled) {
                runOnUiThread(() -> {
                    if (web == null || !"app.game11.local".equals(Uri.parse(web.getUrl()).getHost())) return;
                    if (android.os.Build.VERSION.SDK_INT >= 30) {
                        android.view.WindowInsetsController controller = getWindow().getInsetsController();
                        if (controller != null) {
                            controller.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                            if (enabled) controller.hide(android.view.WindowInsets.Type.systemBars());
                            else controller.show(android.view.WindowInsets.Type.systemBars());
                        }
                    } else getWindow().getDecorView().setSystemUiVisibility(enabled ? 5894 : 0);
                });
            }
        }, "Game11Native");
        web.getSettings().setUserAgentString(web.getSettings().getUserAgentString() + " Game11/" + BuildConfig.VERSION_NAME + "/" + BuildConfig.VERSION_CODE);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(true);
        web.getSettings().setMixedContentMode(BuildConfig.DEBUG
            ? android.webkit.WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            : android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!request.isForMainFrame() && "https".equals(uri.getScheme()) && "game11-downloads.game11.workers.dev".equals(uri.getHost()) && uri.getPath().startsWith("/games/")) return false;
                if (request.isForMainFrame() && "https".equals(uri.getScheme())
                    && request.hasGesture()
                    && "/downloads/game11.apk".equals(uri.getPath())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (android.content.ActivityNotFoundException error) {
                        android.widget.Toast.makeText(MainActivity.this, "خاصك متصفح باش تحمل التحديث", android.widget.Toast.LENGTH_LONG).show();
                    }
                    return true;
                }
                return !"app.game11.local".equals(request.getUrl().getHost());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if ("game11-downloads.game11.workers.dev".equals(request.getUrl().getHost()) && request.getUrl().getPath().startsWith("/games/")) {
                    String gamePath = request.getUrl().getPath();
                    if (gamePath.startsWith("/games/moroccan-rail-runner/unity-sale/")) {
                        return resources.unityResponse(gamePath.substring(1));
                    }
                    try {
                        String type = gamePath.endsWith(".html") ? "text/html" : gamePath.endsWith(".js") ? "text/javascript" : gamePath.endsWith(".css") ? "text/css" : gamePath.endsWith(".json") ? "application/json" : gamePath.endsWith(".wasm.code.unityweb") ? "application/wasm" : "application/octet-stream";
                        return new WebResourceResponse(type, type.startsWith("text/") ? "UTF-8" : null, resources.open(gamePath.substring(1)));
                    } catch (Exception missingCache) { return null; }
                }
                if (!"app.game11.local".equals(request.getUrl().getHost())) return null;
                String path = request.getUrl().getPath();
                if (path == null || path.equals("/")) path = "/index.html";
                if (path.contains("..")) return missing();
                try {
                    String relative = path.substring(1);
                    InputStream input = relative.matches("^(audio|cards|images|models)/.*")
                        ? resources.open(relative) : getAssets().open(relative);
                    String mime = path.endsWith(".webm") ? "video/webm" : path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css"
                        : path.endsWith(".svg") ? "image/svg+xml" : path.endsWith(".glb") ? "model/gltf-binary" : path.endsWith(".wav") ? "audio/wav" : path.endsWith(".mp3") ? "audio/mpeg" : path.endsWith(".ogg") ? "audio/ogg" : path.endsWith(".json") ? "application/json" : path.endsWith(".gif") ? "image/gif" : path.endsWith(".png") ? "image/png" : path.endsWith(".webp") ? "image/webp" : path.endsWith(".txt") ? "text/plain" : "text/html";
                    return new WebResourceResponse(mime, mime.equals("video/webm") ? null : "UTF-8", input);
                } catch (Exception error) { return missing(); }
            }
            private WebResourceResponse missing() {
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    Uri origin = request.getOrigin();
                    if (!"https".equals(origin.getScheme()) || !"app.game11.local".equals(origin.getHost()) || origin.getPort() != -1) { request.deny(); return; }
                    java.util.ArrayList<String> permissions = new java.util.ArrayList<>();
                    for (String resource : request.getResources()) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) permissions.add(Manifest.permission.RECORD_AUDIO);
                        else if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) permissions.add(Manifest.permission.CAMERA);
                        else { request.deny(); return; }
                    }
                    if (permissions.isEmpty()) { request.deny(); return; }
                    boolean granted = true;
                    for (String permission : permissions) if (checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED) granted = false;
                    if (granted) request.grant(request.getResources());
                    else {
                        if (pendingMicrophone != null) pendingMicrophone.deny();
                        pendingMicrophone = request;
                        requestPermissions(permissions.toArray(new String[0]), 100);
                    }
                });
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest request) {
                if (pendingMicrophone == request) pendingMicrophone = null;
            }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (photoCallback != null) photoCallback.onReceiveValue(null);
                photoCallback = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("image/*");
                try { startActivityForResult(intent, 101); }
                catch (android.content.ActivityNotFoundException error) { callback.onReceiveValue(null); photoCallback = null; }
                return true;
            }
        });
        setContentView(web);
        web.setOnApplyWindowInsetsListener((view, insets) -> {
            int left=insets.getSystemWindowInsetLeft(), right=insets.getSystemWindowInsetRight();
            int top=insets.getSystemWindowInsetTop(), bottom=insets.getSystemWindowInsetBottom();
            if (android.os.Build.VERSION.SDK_INT >= 28 && insets.getDisplayCutout() != null) {
                android.view.DisplayCutout cutout = insets.getDisplayCutout();
                left = Math.max(left, cutout.getSafeInsetLeft());
                right = Math.max(right, cutout.getSafeInsetRight());
                top = Math.max(top, cutout.getSafeInsetTop());
                bottom = Math.max(bottom, cutout.getSafeInsetBottom());
            }
            view.setPadding(left, top, right, bottom);
            return insets;
        });
        web.loadUrl("https://app.game11.local/index.html");
    }
    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == 100 && pendingMicrophone != null) {
            boolean granted = results.length > 0;
            for (int result : results) if (result != PackageManager.PERMISSION_GRANTED) granted = false;
            if (granted)
                pendingMicrophone.grant(pendingMicrophone.getResources());
            else pendingMicrophone.deny();
            pendingMicrophone = null;
        }
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == 101 && photoCallback != null) {
            photoCallback.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[]{data.getData()} : null);
            photoCallback = null;
        }
    }
    @Override public void onBackPressed() {
        handleBack();
    }
    private void handleBack() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("Boolean(window.game11Back && window.game11Back())", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }
    @Override protected void onPause() {
        if (web != null) { web.evaluateJavascript("window.dispatchEvent(new Event('game11-native-pause'))", null); web.onPause(); }
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if (web != null) {
            web.onResume();
            web.evaluateJavascript("window.dispatchEvent(new Event('game11-native-resume'))", null);
        }
    }
    @Override protected void onDestroy() {
        if (resources != null) resources.stop();
        if (pendingMicrophone != null) { pendingMicrophone.deny(); pendingMicrophone = null; }
        if (photoCallback != null) { photoCallback.onReceiveValue(null); photoCallback = null; }
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
