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
    private boolean mini, wide, motion, paper;
    private String content="live";
    private final java.util.List<String> cards=new java.util.ArrayList<>();
    private java.util.List<String> enabled=java.util.Collections.emptyList();
    private int current;
    private float downX;
    private LinearLayout deck;
    private Button ai, detail;
    private Runnable onOpen=()->{};
    private GradientDrawable base;
    private boolean opened(){return actions.getVisibility()==VISIBLE;}
    void configure(android.content.Intent i,boolean lateral,boolean lower,Runnable opening){
        side=lateral;
        onOpen=opening;
        mini="mini".equals(i.getStringExtra("notchSize"));
        wide="wide".equals(i.getStringExtra("notchSize"));
        content=i.getStringExtra("notchContent");
        String list=i.getStringExtra("notchWidgets");
        enabled=java.util.Arrays.asList((list==null?"media,focus,network,power,download,ai":list).split(","));
        cards.add("clock");
        for(String id:new String[]{"power","network","media","focus","download"})if(enabled.contains(id))cards.add(id);
        if(lower && "both".equals(i.getStringExtra("activityPlacement")) && cards.size()>1) current=1;
        if("edge".equals(i.getStringExtra("notchShape"))){
            float r=dp(20);
            base.setCornerRadii(side?new float[]{r,r,0,0,0,0,r,r}:lower?new float[]{r,r,r,r,0,0,0,0}:new float[]{0,0,0,0,r,r,r,r});
        }
        if(!"clean".equals(content))loadArtwork(artwork,base,motion,paper);
        setElevation(dp(6));
        resize(false);
    }
    // Neither a decoded image nor a GIF can determine the size of the WebView overlay.
    @Override protected void onMeasure(int w,int h){
        int width=opened()?310:side?54:mini?118:wide?284:202;
        int height=opened()?132:44;
        super.onMeasure(MeasureSpec.makeMeasureSpec(Math.min(dp(width),MeasureSpec.getSize(w)),MeasureSpec.EXACTLY),
            MeasureSpec.makeMeasureSpec(Math.min(dp(height),MeasureSpec.getSize(h)),MeasureSpec.EXACTLY));
    }
    private void resize(boolean expanded) {
        deck.setVisibility(expanded?VISIBLE:GONE);
        ai.setVisibility(enabled.contains("ai")&&(expanded||(!side&&!mini&&"live".equals(content)))?VISIBLE:GONE);
        actions.getChildAt(2).setVisibility(enabled.contains("focus")?VISIBLE:GONE);
        renderStatus();
        requestLayout();
        if(motion && isAttachedToWindow()){
            animate().cancel();
            setScaleX(.91f);setScaleY(.91f);
            animate().scaleX(1).scaleY(1).setDuration(240).setInterpolator(new android.view.animation.OvershootInterpolator(.8f)).start();
        }
    }
    private void cycle(int step){
        current=Math.floorMod(current+step,cards.size());
        renderStatus();
        if(motion){detail.setAlpha(.3f);detail.setTranslationX(dp(10)*step);detail.animate().alpha(1).translationX(0).setDuration(165).start();}
    }
    @Override public boolean dispatchTouchEvent(android.view.MotionEvent e){
        if(e.getActionMasked()==0)downX=e.getX();
        if(e.getActionMasked()==1 && opened() && Math.abs(e.getX()-downX)>dp(40)){
            android.view.MotionEvent cancel=android.view.MotionEvent.obtain(e);
            cancel.setAction(android.view.MotionEvent.ACTION_CANCEL);super.dispatchTouchEvent(cancel);cancel.recycle();
            cycle(e.getX()<downX?1:-1);return true;
        }
        return super.dispatchTouchEvent(e);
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
        GradientDrawable surface = base = new GradientDrawable();
        paper = "paper".equals(finish);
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
        motion=animate && ValueAnimator.areAnimatorsEnabled();

        bar = new LinearLayout(context);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        actions = new LinearLayout(context);
        actions.setGravity(Gravity.CENTER);
        actions.setVisibility(GONE);

        status = button("Actividad", ink, () -> {
            boolean expanded = actions.getVisibility() != VISIBLE;
            if(expanded)onOpen.run(); actions.setVisibility(expanded ? VISIBLE : GONE);resize(expanded);
            if (Build.VERSION.SDK_INT >= 30)
                statusState(expanded);
        });
        addAction(bar, status, 2);
        ai = button("✦ IA", 0xffffffff, ask);
        GradientDrawable highlight = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            new int[]{0xff7555ce, 0xff403d9d});
        highlight.setCornerRadius(dp(20));
        ai.setBackground(new android.graphics.drawable.InsetDrawable(highlight, 0, dp(5), 0, dp(5)));
        ai.setContentDescription("Pedir ayuda a la IA");
        bar.addView(ai, new LayoutParams(dp(52), dp(44)));
        addView(bar,new LayoutParams(-1,dp(44)));
        deck=new LinearLayout(context);
        detail=button("",ink,()->cycle(1));
        Button prev=button("‹",ink,()->cycle(-1)), next=button("›",ink,()->cycle(1));
        prev.setContentDescription("Anterior");next.setContentDescription("Siguiente");
        deck.addView(prev,new LayoutParams(dp(44),dp(44)));addAction(deck,detail,1);deck.addView(next,new LayoutParams(dp(44),dp(44)));
        addView(deck,new LayoutParams(-1,dp(44)));
        deck.setVisibility(GONE);
        addAction(actions, button("Inicio", ink, home), 1);
        addAction(actions, button("Pestañas", ink, tabs), 1);
        addAction(actions, button("Enfoque", ink, focus), 1);
        addAction(actions, button("Recargar", ink, reload), 1);
        addView(actions, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT));
        if (animate && ValueAnimator.areAnimatorsEnabled()) {
            LayoutTransition transition = new LayoutTransition();
            transition.setAnimateParentHierarchy(false);transition.setDuration(185);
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
                    shade.setColor("picture".equals(content)?0x12000000:paper ? 0xbafffdf9 : 0xa6090a0d);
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
        if (foreground) postDelayed(refresh, opened() || downloads != null || deadline > System.currentTimeMillis()
            ? 1000 : 5000);
    }

    private void renderStatus() {
        if(cards.isEmpty())return;
        android.media.AudioManager audio=getContext().getSystemService(android.media.AudioManager.class);
        boolean music=enabled.contains("media") && audio!=null && audio.isMusicActive();
        long now=System.currentTimeMillis(), left=Math.max(0,(deadline-now+999)/1000);
        String timer=String.format(Locale.ROOT,"%d:%02d",left/60,left%60);
        String time=android.text.format.DateFormat.format("HH:mm",now).toString();
        String label=time;
        if(enabled.contains("download")&&transfer!=null)label=transfer;
        else if(enabled.contains("focus")&&left>0)label="◷ "+timer;
        else if(progress<100)label="↓ "+progress+"%";
        else if(music)label=mini?"♫  "+time:"♫  Audio activo";
        else if(wide)label=android.text.format.DateFormat.format("EEE d · HH:mm",now).toString();
        status.setContentDescription(opened()?"Contraer isla":"Abrir actividades");
        status.setText(opened()?"⌃   "+label:!"live".equals(content)?"":side?(music?"♫":time):label+"  ⌄");
        if(!opened())return;
        String line=android.text.format.DateFormat.format("EEE d MMM · HH:mm:ss",now).toString();
        switch(cards.get(current)){
            case "power":
                android.os.BatteryManager battery=getContext().getSystemService(android.os.BatteryManager.class);
                int percent=battery.getIntProperty(android.os.BatteryManager.BATTERY_PROPERTY_CAPACITY);
                line=percent<0?"Sin datos":(battery.isCharging()?"Cargando":"Batería")+" · "+percent+"%";break;
            case "network":
                android.net.ConnectivityManager net=getContext().getSystemService(android.net.ConnectivityManager.class);
                android.net.NetworkCapabilities caps=net.getNetworkCapabilities(net.getActiveNetwork());
                line=caps==null?"Sin red":caps.hasTransport(4)?"VPN":caps.hasTransport(1)?"Wi-Fi":caps.hasTransport(0)?"Datos móviles":"Otra red";break;
            case "media":line=music?"♫  Reproduciendo audio":"Sin audio activo";break;
            case "focus":line=left>0?"Enfoque · "+timer:"Sin sesión activa";break;
            case "download":line=transfer!=null?transfer:"Sin descargas activas";break;
        }
        detail.setText(line);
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

