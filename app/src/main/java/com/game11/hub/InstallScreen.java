package com.game11.hub;

import android.app.Activity;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.ClipDrawable;
import android.graphics.drawable.GradientDrawable;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.widget.*;
import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;

/** Native first-launch screen, available before WebView or the network starts. */
final class InstallScreen {
    private final Activity activity;
    private final TextView status, percent, details;
    private final ProgressBar meter;
    private final EditText server;
    private final Button retry;

    InstallScreen(Activity activity, String base, Runnable onRetry) {
        this.activity = activity;
        FrameLayout root = new FrameLayout(activity);
        root.setBackgroundColor(0xff031914);
        ImageView art = new ImageView(activity);
        art.setScaleType(ImageView.ScaleType.CENTER_CROP);
        try (InputStream image = activity.getAssets().open("startup/medina-cover-v1.webp")) {
            art.setImageBitmap(BitmapFactory.decodeStream(image));
        } catch (IOException error) {
            android.util.Log.w("Game11Resources", "Loading artwork unavailable", error);
        }
        root.addView(art, -1, -1);
        View shade = new View(activity);
        shade.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{0xe0021118, 0x33000c1b, 0x00000000, 0x29001211, 0xdc001910, 0xff001912}));
        root.addView(shade, -1, -1);

        LinearLayout title = column();
        TextView brand = label("GAME11", 16, 0xffffd877);
        brand.setLetterSpacing(0.25f);
        title.addView(brand);
        title.addView(label("لمة مغربية", 34, 0xfffff2c2));
        FrameLayout.LayoutParams top = new FrameLayout.LayoutParams(-1, -2, Gravity.TOP);
        top.topMargin = dp(54);
        root.addView(title, top);

        ScrollView scroll = new ScrollView(activity);
        scroll.setFillViewport(true);
        LinearLayout panel = column();
        panel.setGravity(Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        panel.setPadding(dp(24), dp(36), dp(24), dp(52));
        scroll.addView(panel);
        root.addView(scroll, -1, -1);
        status = label("", 18, Color.WHITE);
        percent = label("", 24, 0xffffdf80);
        percent.setTextDirection(View.TEXT_DIRECTION_LTR);
        panel.addView(status);
        panel.addView(percent);
        FrameLayout rim = new FrameLayout(activity);
        rim.setBackground(rounded(0xffffef9a, 0xffb16916));
        rim.setPadding(dp(2), dp(2), dp(2), dp(2));
        meter = new ProgressBar(activity, null, android.R.attr.progressBarStyleHorizontal);
        meter.setMax(1000);
        meter.setBackground(rounded(0xff04100d, 0xff174637));
        meter.setProgressDrawable(new ClipDrawable(rounded(0xfffff9b5, 0xffff9e08),
                Gravity.LEFT, ClipDrawable.HORIZONTAL));
        meter.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        rim.addView(meter, -1, -1);
        LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(-1, dp(19));
        size.setMargins(0, dp(6), 0, dp(8));
        panel.addView(rim, size);
        details = label("", 14, 0xffdbf4df);
        details.setTextDirection(View.TEXT_DIRECTION_LTR);
        panel.addView(details);
        server = new EditText(activity);
        server.setSingleLine(true);
        server.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        server.setContentDescription("عنوان تحميل الموارد");
        server.setTextColor(Color.WHITE);
        server.setText(base);
        panel.addView(server, -1, -2);
        retry = new Button(activity);
        retry.setText("نعاود التحميل");
        retry.setTextColor(0xff08241a);
        retry.setBackground(rounded(0xfffff4a9, 0xfff2a82c));
        retry.setOnClickListener(view -> onRetry.run());
        panel.addView(retry, -1, dp(48));
        activity.setContentView(root);
    }

    private LinearLayout column() {
        LinearLayout layout = new LinearLayout(activity);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setGravity(Gravity.CENTER_HORIZONTAL);
        return layout;
    }

    private int dp(int value) {
        return Math.round(value * activity.getResources().getDisplayMetrics().density);
    }

    private GradientDrawable rounded(int top, int bottom) {
        GradientDrawable shape = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{top, bottom});
        shape.setCornerRadius(dp(12));
        return shape;
    }

    private TextView label(String text, int size, int color) {
        TextView label = new TextView(activity);
        label.setGravity(Gravity.CENTER);
        label.setTextSize(size);
        label.setTypeface(Typeface.DEFAULT_BOLD);
        label.setShadowLayer(dp(5), 0, dp(2), Color.BLACK);
        label.setTextColor(color);
        label.setText(text);
        return label;
    }

    String address() { return server.getText().toString().trim().replaceAll("/+$", ""); }

    void begin() {
        server.setVisibility(View.GONE);
        retry.setVisibility(View.GONE);
        status.setText("كنوجّدو الألعاب…");
    }

    void update(long done, long total, boolean downloading) {
        meter.setProgress((int)(1000 * done / total));
        percent.setText((100 * done / total) + "%");
        details.setText(String.format(Locale.US, "%.1f / %.1f MiB", done / 1048576.0, total / 1048576.0));
        status.setText(downloading ? "كنحمّلو ملفات الألعاب…" : "كنتأكدو من الملفات…");
    }

    void fail() {
        status.setText("التحميل ما كملش. تأكد من النت والمساحة. الملفات اللي كملو محفوظين.");
        server.setVisibility(View.VISIBLE);
        retry.setVisibility(View.VISIBLE);
    }
}
