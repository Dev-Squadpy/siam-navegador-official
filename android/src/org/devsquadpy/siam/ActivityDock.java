package org.devsquadpy.siam;

import android.animation.LayoutTransition;
import android.app.DownloadManager;
import android.database.Cursor;
import android.graphics.ImageDecoder;
import android.graphics.drawable.AnimatedImageDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.LayerDrawable;
import java.nio.ByteBuffer;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import java.util.Locale;

final class ActivityDock extends LinearLayout {
    static volatile String artwork;
    private static final ExecutorService worker = Executors.newSingleThreadExecutor();
    private AnimatedImageDrawable animation;
    private DownloadManager downloads;
    private long downloadId;
    private String transfer;
    private boolean querying;
    private final Button status;
    private LinearLayout actions, bar;
    private boolean side;
    void sideMode() { side = true; resize(false); }
    private void resize(boolean expanded) {
        if (!side) return;
        bar.setOrientation(expanded ? HORIZONTAL : VERTICAL);
        bar.getLayoutParams().width = dp(expanded ? 270 : 52);
        status.setLayoutParams(new LayoutParams(expanded ? 0 : dp(52),dp(44),expanded ? 2 : 0));
        renderStatus();
        requestLayout();
    }
    boolean collapse() {
        if (actions.getVisibility()!=VISIBLE) return false;
        actions.setVisibility(GONE);
        resize(false);
        statusState(false);
        return true;
    }
    private final Typeface face;
    private final long deadline;
    private final Runnable refresh = this::refreshStatus;
    private boolean foreground;
    private int progress = 100;

    ActivityDock(Context context, String finish, String typeface, long focusDeadline, boolean animate,
                 Runnable ask, Runnable home, Runnable tabs, Runnable focus, Runnable reload) {
        super(context);
        long now = System.currentTimeMillis();
        deadline = focusDeadline > now && focusDeadline - now <= 86400000L ? focusDeadline : 0;
        setOrientation(VERTICAL);
        setPadding(dp(5), 0, dp(5), 0);
        GradientDrawable surface = new GradientDrawable();
        boolean paper = "paper".equals(finish);
        int ink = paper ? 0xff212333 : 0xfffafaff;
        face = Typeface.create("mono".equals(typeface) ? "monospace" :
            "serif".equals(typeface) ? "serif" :
            "rounded".equals(typeface) ? "sans-serif-rounded" : "sans-serif-medium", Typeface.NORMAL);
        surface.setOrientation(GradientDrawable.Orientation.TL_BR);
        surface.setColors(paper ? new int[]{0xfffffdf9, 0xffe9e8f1} :
            "aurora".equals(finish) ? new int[]{0xff382657, 0xff19172e, 0xff103845} :
            new int[]{0xff1a1a20, 0xff060609});
        surface.setStroke(dp(1), (ink & 0x00ffffff) | 0x54000000);
        surface.setCornerRadius(dp(22));
        setBackground(surface);
        setClipToOutline(true);
        loadArtwork(artwork, surface, animate, paper);

        bar = new LinearLayout(context);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        actions = new LinearLayout(context);
        actions.setGravity(Gravity.CENTER);
        actions.setVisibility(GONE);

        status = button("Actividad", ink, () -> {
            boolean expanded = actions.getVisibility() != VISIBLE;
            actions.setVisibility(expanded ? VISIBLE : GONE);resize(expanded);
            if (Build.VERSION.SDK_INT >= 30)
                statusState(expanded);
        });
        addAction(bar, status, 2);
        Button ai = button("✦ IA", 0xffffffff, ask);
        GradientDrawable highlight = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            new int[]{0xff7555ce, 0xff403d9d});
        highlight.setCornerRadius(dp(20));
        ai.setBackground(new android.graphics.drawable.InsetDrawable(highlight, 0, dp(5), 0, dp(5)));
        ai.setContentDescription("Pedir ayuda a la IA");
        bar.addView(ai, new LayoutParams(dp(52), dp(44)));
        addView(bar, new LayoutParams(dp(270), LayoutParams.WRAP_CONTENT));
        addAction(actions, button("Inicio", ink, home), 1);
        addAction(actions, button("Pestañas", ink, tabs), 1);
        addAction(actions, button("Enfoque", ink, focus), 1);
        addAction(actions, button("Recargar", ink, reload), 1);
        addView(actions, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT));
        if (animate && ValueAnimator.areAnimatorsEnabled()) {
            LayoutTransition transition = new LayoutTransition();
            transition.setDuration(210);
            setLayoutTransition(transition);
        }
    }

    private void loadArtwork(String data, GradientDrawable surface, boolean motion, boolean paper) {
        if (data == null || data.isEmpty()) return;
        worker.execute(() -> {
            try {
                int comma = data.indexOf(',');
                if (comma < 0 || comma > 32 || !data.substring(0, comma).matches("data:image/(gif|png|jpeg|webp);base64")) return;
                byte[] bytes = android.util.Base64.decode(data.substring(comma + 1), android.util.Base64.NO_WRAP);
                if (bytes.length > 8000000) return;
                ImageDecoder.Source source = ImageDecoder.createSource(ByteBuffer.wrap(bytes));
                ImageDecoder.OnHeaderDecodedListener bounds = (decoder, info, src) -> {
                    int w = info.getSize().getWidth(), h = info.getSize().getHeight();
                    if (w > 8192 || h > 8192 || (long)w*h > 32000000) throw new IllegalArgumentException();
                    double scale = Math.min(1, Math.min(1080.0/w, 480.0/h));
                    decoder.setTargetSize(Math.max(1,(int)(scale*w)), Math.max(1,(int)(scale*h)));
                };
                Drawable image = motion && ValueAnimator.areAnimatorsEnabled()
                    ? ImageDecoder.decodeDrawable(source, bounds)
                    : new android.graphics.drawable.BitmapDrawable(getResources(), ImageDecoder.decodeBitmap(source, bounds));
                new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> {
                    if (!isAttachedToWindow() || data != artwork) return;
                    GradientDrawable shade = new GradientDrawable();
                    shade.setColor(paper ? 0xbafffdf9 : 0xa6090a0d);
                    shade.setCornerRadius(dp(22));
                    shade.setStroke(dp(1), 0x45ffffff);
                    LayerDrawable layers = new LayerDrawable(new Drawable[]{surface, image, shade});
                    layers.setPaddingMode(LayerDrawable.PADDING_MODE_STACK);
                    layers.setLayerGravity(1, Gravity.FILL);
                    setBackground(layers);
                    setPadding(dp(5), 0, dp(5), 0);
                    if (image instanceof AnimatedImageDrawable) {
                        animation = (AnimatedImageDrawable)image;
                        animation.setRepeatCount(AnimatedImageDrawable.REPEAT_INFINITE);
                        if (foreground) animation.start();
                    }
                });
            } catch (Exception invalidImage) { /* Keep the selected finish. */ }
        });
    }

    void track(DownloadManager manager, long id) {
        downloads = manager;
        downloadId = id;
        transfer = "↓ Descargando";
        refreshStatus();
    }

    private void pollTransfer() {
        if (querying || downloads == null || !foreground) return;
        querying = true;
        long id = downloadId;
        worker.execute(() -> {
            String value = null;
            boolean done = true;
            try (Cursor c = downloads.query(new DownloadManager.Query().setFilterById(id))) {
                if (c != null && c.moveToFirst()) {
                    int state = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                    long total = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                    long got = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                    done = state == DownloadManager.STATUS_SUCCESSFUL || state == DownloadManager.STATUS_FAILED;
                    if (done) value = state == DownloadManager.STATUS_SUCCESSFUL ? "✓ Descarga lista" : "Descarga fallida";
                    else value = state == DownloadManager.STATUS_PAUSED ? "Descarga en pausa" :
                        total > 0 ? "↓ Descarga " + Math.min(100, got * 100 / total) + "%" : "↓ Descargando";
                }
            } catch (RuntimeException ignored) { /* A removed download is no longer tracked. */ }
            String text = value;
            boolean finished = done;
            post(() -> {
                querying = false;
                if (id != downloadId) return;
                transfer = text;
                if (finished) {
                    downloads = null;
                    postDelayed(() -> { if (id == downloadId) { transfer = null; refreshStatus(); } }, 3500);
                }
                renderStatus();
            });
        });
    }

    private void statusState(boolean expanded) {
        if (Build.VERSION.SDK_INT >= 30)
            status.setStateDescription(expanded ? "Acciones abiertas" : "Acciones cerradas");
    }

    private Button button(String text, int ink, Runnable callback) {
        Button button = new Button(getContext());
        button.setText(text);
        button.setTextColor(ink);
        button.setTextSize(12);
        button.setTypeface(face);
        button.setAllCaps(false);
        button.setSingleLine(true);
        button.setMinimumWidth(0);
        button.setMinWidth(0);
        button.setPadding(dp(2), 0, dp(2), 0);
        android.util.TypedValue feedback = new android.util.TypedValue();
        if (getContext().getTheme().resolveAttribute(android.R.attr.selectableItemBackground, feedback, true))
            button.setBackgroundResource(feedback.resourceId);
        button.setOnClickListener(view -> callback.run());
        return button;
    }

    private void addAction(LinearLayout row, Button item, int weight) {
        row.addView(item, new LayoutParams(0, dp(44), weight));
    }

    void setPageProgress(int value) {
        progress = value;
        refreshStatus();
    }

    void setForeground(boolean shown) {
        foreground = shown;
        if (animation != null) { if (shown) animation.start(); else animation.stop(); }
        refreshStatus();
    }

    private void refreshStatus() {
        removeCallbacks(refresh);
        pollTransfer();
        renderStatus();
        if (foreground) postDelayed(refresh, downloads != null || deadline > System.currentTimeMillis()
            ? 1000 : 60000 - System.currentTimeMillis() % 60000);
    }

    private void renderStatus() {
        if(side && actions.getVisibility()!=VISIBLE){
            status.setText(transfer!=null?"↓":deadline>System.currentTimeMillis()?"◷":progress<100?progress+"%":android.text.format.DateFormat.format("HH:mm",System.currentTimeMillis()));
            status.setContentDescription("Abrir actividades");
            return;
        }
        status.setContentDescription(null);
        long remaining = Math.max(0, deadline - System.currentTimeMillis());
        if (transfer != null && (remaining == 0 || (System.currentTimeMillis()/5000)%2 == 0)) {
            status.setText(transfer);
            return;
        }
        if (remaining > 0) {
            long seconds = (remaining + 999) / 1000;
            status.setText(String.format(Locale.ROOT, "Enfoque %d:%02d", seconds / 60, seconds % 60));
        } else {
            status.setText(progress < 100 ? "Cargando " + progress + "%" : android.text.format.DateFormat.format("EEE d  ·  HH:mm", System.currentTimeMillis()) + "  ⌄");
        }

    }

    @Override protected void onDetachedFromWindow() {
        removeCallbacks(refresh);
        if (animation != null) animation.stop();
        super.onDetachedFromWindow();
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}

