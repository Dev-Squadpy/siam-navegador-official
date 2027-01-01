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
    private android.widget.ImageView pet;
    private int petState = -1;
    private void updatePet(int state) {
        if (pet == null || state == petState) return;
        petState = state;
        pet.animate().cancel();
        float angle = state == 0 ? -14f : state == 1 ? 9f : 0f;
        float scale = state == 0 ? .84f : 1f;
        if (motion && isAttachedToWindow()) {
            pet.animate().rotation(angle).scaleX(scale).scaleY(scale)
                .setDuration(240).setInterpolator(new android.view.animation.OvershootInterpolator(.9f)).start();
        } else {
            pet.setRotation(angle);
            pet.setScaleX(scale);
            pet.setScaleY(scale);
        }
    }
    private boolean mini, wide, motion, paper;
    private String content="live";
    private final java.util.List<String> cards=new java.util.ArrayList<>();
    private java.util.List<String> enabled=java.util.Collections.emptyList();
    private int current;
    private float downX;
    private LinearLayout deck;
    private Button ai, detail;
    private String songTitle="", singer="", verse="";
    private boolean autoLyrics;
    private Runnable toggleLyrics;
    boolean acceptsSongs(){return enabled.contains("media")&&"live".equals(content);}
    void setLyricsToggle(Runnable action){toggleLyrics=action;}
    private boolean mediaCard(){return !cards.isEmpty()&&"media".equals(cards.get(current))&&toggleLyrics!=null;}
    void song(String title,String artist,String line,boolean auto){
        if(title.equals(songTitle)&&artist.equals(singer)&&line.equals(verse)&&auto==autoLyrics)return;
        boolean changed=!line.equals(verse);
        songTitle=title;singer=artist;verse=line;autoLyrics=auto;
        renderStatus();
        if(changed&&motion&&foreground&&android.animation.ValueAnimator.areAnimatorsEnabled()){
            Button target=opened()?detail:status;
            if(opened()&&!mediaCard())return;
            target.animate().cancel();target.setAlpha(.55f);target.setTranslationY(dp(3));
            target.animate().alpha(1f).translationY(0).setDuration(160).start();
        }
    }
    private Runnable onOpen=()->{};
    private GradientDrawable base;
    private LinearLayout rail;
    private final java.util.List<String> ringKeys=new java.util.ArrayList<>();
    private boolean showsRail(){return side&&!mini&&!opened()&&"live".equals(content)&&rail!=null;}
    private int charge(){
        android.os.BatteryManager b=getContext().getSystemService(android.os.BatteryManager.class);
        return b==null?-1:b.getIntProperty(android.os.BatteryManager.BATTERY_PROPERTY_CAPACITY);
    }
    private void buildRail(){
        if(!side||mini||!"live".equals(content))return;
        rail=new LinearLayout(getContext());
        rail.setOrientation(VERTICAL);
        addView(rail,new LayoutParams(-1,-2));
        for(String key:new String[]{"clock","power","media","network","focus"}){
            if(!cards.contains(key)||ringKeys.size()==3)continue;
            ringKeys.add(key);
            Button shortcut=button("",paper?0xff222222:0xffffffff,()->{current=cards.indexOf(key);status.performClick();});
            shortcut.setTextSize(11);
            shortcut.setGravity(Gravity.BOTTOM|Gravity.CENTER_HORIZONTAL);
            shortcut.setPadding(0,0,0,dp(5));
            rail.addView(shortcut,new LayoutParams(-1,dp(58)));
        }
    }
    private void paintRail(android.graphics.Canvas c){
        float cx=getWidth()/2f;
        java.util.Calendar now=java.util.Calendar.getInstance();
        int day=(now.get(java.util.Calendar.HOUR_OF_DAY)*60+now.get(java.util.Calendar.MINUTE))*100/1440;
        
        for(int j=0;j<ringKeys.size();j++){
            String key=ringKeys.get(j);
            int value=key.equals("clock")?day:key.equals("power")?charge():-1;
            float y=dp(58*j+21);
            gauge.setStyle(android.graphics.Paint.Style.STROKE);
            gauge.setStrokeCap(android.graphics.Paint.Cap.ROUND);
            gauge.setStrokeWidth(dp(3));
            gauge.setColor(paper?0x18000000:0xff28282a);
            float r=dp(14);
            c.drawCircle(cx,y,r,gauge);
            gauge.setColor(j==0?0xffff9742:j==1?0xff27da9c:0xffb79aff);
            if(value>=0&&value<=100)c.drawArc(cx-r,y-r,cx+r,y+r,-90,value*3.6f,false,gauge);
            gauge.setColor(paper?0xff15151a:0xfffafafa);
            gauge.setStrokeWidth(dp(1));
            if(key.equals("clock")||key.equals("focus")){
                c.drawCircle(cx,y,dp(6),gauge);c.drawLine(cx,y,cx,y-dp(4),gauge);c.drawLine(cx,y,cx+dp(3),y+dp(2),gauge);
            }else if(key.equals("power")){
                c.drawRoundRect(cx-dp(6),y-dp(3),cx+dp(5),y+dp(3),dp(1),dp(1),gauge);
                c.drawLine(cx+dp(7),y-dp(1),cx+dp(7),y+dp(1),gauge);
            }else{
                for(int n=-2;n<=2;n++){float h=dp(n==0?6:Math.abs(n)==1?4:2);c.drawLine(cx+n*dp(3),y-h,cx+n*dp(3),y+h,gauge);}
            }
            gauge.setStyle(android.graphics.Paint.Style.FILL);
        }
    }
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
        if (!mini && "siamese".equals(i.getStringExtra("notchShape")) && "live".equals(content) && !side) {
            pet = new android.widget.ImageView(getContext());
            pet.setImageResource(getContext().getApplicationInfo().icon);
            pet.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
            pet.setOnClickListener(v -> status.performClick());
            bar.addView(pet, 0, new LayoutParams(dp(mini ? 24 : 30), dp(32)));
            status.setSingleLine(true);
            status.setEllipsize(android.text.TextUtils.TruncateAt.END);
            status.setPadding(0, 0, 0, 0);
        }
        buildRail(); setElevation(dp(6));
        resize(false);
    }
    // Neither a decoded image nor a GIF can determine the size of the WebView overlay.
    @Override protected void onMeasure(int w,int h){
        int width=opened()?310:mini?48:side?54:wide?252:164;
        int height=opened()?(mediaCard()?168:132):showsRail()?ringKeys.size()*58:mini?48:44;
        super.onMeasure(MeasureSpec.makeMeasureSpec(Math.min(dp(width),MeasureSpec.getSize(w)),MeasureSpec.EXACTLY),
            MeasureSpec.makeMeasureSpec(Math.min(dp(height),MeasureSpec.getSize(h)),MeasureSpec.EXACTLY));
    }
    private void resize(boolean expanded) {
        bar.setVisibility(showsRail()?GONE:VISIBLE);if(rail!=null)rail.setVisibility(showsRail()?VISIBLE:GONE);tintPhoto(); deck.setVisibility(expanded?VISIBLE:GONE);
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
            new int[]{0xff060607, 0xff000000});
        surface.setStroke(dp(1), (ink & 0x00ffffff) | 0x16000000);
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
            if(expanded&&!side&&!songTitle.isEmpty()&&cards.contains("media"))current=cards.indexOf("media");
            if(expanded)onOpen.run(); actions.setVisibility(expanded ? VISIBLE : GONE);resize(expanded);
            if (Build.VERSION.SDK_INT >= 30)
                statusState(expanded);
        });
        status.setEllipsize(android.text.TextUtils.TruncateAt.END);status.setTextSize(14); addAction(bar, status, 2);
        ai = button("✦", 0xffffffff, ask);
        GradientDrawable highlight = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            new int[]{0xff353044, 0xff211d30});
        highlight.setCornerRadius(dp(20));
        ai.setBackground(new android.graphics.drawable.InsetDrawable(highlight, dp(5), dp(5), dp(5), dp(5)));
        ai.setContentDescription("Pedir ayuda a la IA");
        bar.addView(ai, new LayoutParams(dp(44), dp(44)));
        addView(bar,new LayoutParams(-1,dp(44)));
        deck=new LinearLayout(context);
        detail=button("",ink,()->{if(mediaCard())toggleLyrics.run();else cycle(1);});
        detail.setTextSize(16); Button prev=button("‹",ink,()->cycle(-1)), next=button("›",ink,()->cycle(1));
        prev.setContentDescription("Anterior");next.setContentDescription("Siguiente");
        prev.setTextSize(22);next.setTextSize(22);prev.setContentDescription("Actividad anterior");next.setContentDescription("Actividad siguiente"); deck.addView(prev,new LayoutParams(dp(44),dp(44)));addAction(deck,detail,1);deck.addView(next,new LayoutParams(dp(44),dp(44)));
        addView(deck,new LayoutParams(-1,dp(44)));
        deck.setVisibility(GONE);
        addAction(actions, shortcut("Inicio", 0, home), 1);
        addAction(actions, shortcut("Pestañas", 1, tabs), 1);
        addAction(actions, shortcut("Enfoque", 2, focus), 1);
        addAction(actions, shortcut("Recargar", 3, reload), 1);
        addView(actions, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT));
        if (animate && ValueAnimator.areAnimatorsEnabled()) {
            LayoutTransition transition = new LayoutTransition();
            transition.setAnimateParentHierarchy(false);transition.setDuration(185);
            setLayoutTransition(transition);
        }
    }

    private GradientDrawable photoShade;
    private void tintPhoto(){
        if(photoShade!=null) photoShade.setColor(!opened() && "picture".equals(content)?0x09000000:
            paper?(opened()?0xeffffdf9:0xccfffdf9):(opened()?0xe8000000:0xbf000000));
    }
    private Drawable cropped(Drawable image){
        return new android.graphics.drawable.DrawableWrapper(image){
            @Override public void draw(android.graphics.Canvas canvas){
                android.graphics.Rect b=getBounds();
                int w=Math.max(1,image.getIntrinsicWidth()), h=Math.max(1,image.getIntrinsicHeight());
                float scale=Math.max(b.width()/(float)w,b.height()/(float)h);
                int x=Math.round(w*scale/2), y=Math.round(h*scale/2);
                image.setBounds(b.centerX()-x,b.centerY()-y,b.centerX()+x,b.centerY()+y);
                int saved=canvas.save();
                canvas.clipRect(b);
                image.draw(canvas);
                canvas.restoreToCount(saved);
            }
        };
    }
    private final android.graphics.Paint gauge=new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
    @Override protected void dispatchDraw(android.graphics.Canvas canvas){
        super.dispatchDraw(canvas);if(showsRail()){paintRail(canvas);return;}
        if(!opened())return;
        float mid=getWidth()/2f;
        for(int j=0;j<cards.size();j++){
            gauge.setColor(j==current?detail.getCurrentTextColor():(paper?0x35000000:0x50ffffff));
            float x=mid+(j-(cards.size()-1)/2f)*dp(12);
            int r=j==current?dp(4):dp(2);
            canvas.drawRoundRect(x-r,dp(86),x+r,dp(89),dp(2),dp(2),gauge);
        }
    }
    // Compact monochrome symbols keep each 44dp touch target independent of the font scale.
    private Button shortcut(String title,int number,Runnable callback){
        Button b=button("",0xffffffff,callback);
        b.setContentDescription(title);
        b.setBackground(new Drawable(){
            final android.graphics.Paint p=new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
            public void draw(android.graphics.Canvas c){
                int saved=c.save();
                c.translate(getBounds().exactCenterX(),getBounds().exactCenterY());
                float scale=dp(20)/20f;
                c.scale(scale,scale);
                p.setStyle(android.graphics.Paint.Style.FILL);
                p.setColor(b.isPressed()?0x55888aaa:paper?0x10000000:0x18ffffff);
                c.drawCircle(0,0,16,p);
                p.setColor(paper?0xff282733:0xfffafafa);
                p.setStyle(android.graphics.Paint.Style.STROKE);
                p.setStrokeWidth(1.55f);
                p.setStrokeJoin(android.graphics.Paint.Join.ROUND);
                p.setStrokeCap(android.graphics.Paint.Cap.ROUND);
                if(number==0){
                    android.graphics.Path path=new android.graphics.Path();
                    path.moveTo(-7,-1);path.lineTo(0,-7);path.lineTo(7,-1);path.lineTo(7,7);path.lineTo(2,7);
                    path.lineTo(2,2);path.lineTo(-2,2);path.lineTo(-2,7);path.lineTo(-7,7);path.close();c.drawPath(path,p);
                }else if(number==1){
                    c.drawRoundRect(-7,-4,4,7,2,2,p);c.drawLine(-3,-7,7,-7,p);c.drawLine(7,-7,7,3,p);
                }else if(number==2){
                    c.drawCircle(0,1,6,p);c.drawLine(-2,-8,2,-8,p);c.drawLine(0,1,2,-2,p);
                }else{
                    c.drawArc(-6,-6,6,6,10,310,false,p);c.drawLine(5,-8,5,-3,p);c.drawLine(5,-3,0,-3,p);
                }
                c.restoreToCount(saved);
            }
            public void setAlpha(int alpha){p.setAlpha(alpha);}
            public void setColorFilter(android.graphics.ColorFilter filter){p.setColorFilter(filter);}
            public int getOpacity(){return android.graphics.PixelFormat.TRANSLUCENT;}
        });
        return b;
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
                    photoShade=shade; tintPhoto();
                    shade.setCornerRadius(dp(22));
                    shade.setStroke(dp(1), 0x45ffffff);
                    LayerDrawable layers = new LayerDrawable(new Drawable[]{surface, cropped(image), shade});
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
        button.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));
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
        if(showsRail()){
            java.util.Calendar local=java.util.Calendar.getInstance(); int day=(local.get(java.util.Calendar.HOUR_OF_DAY)*60+local.get(java.util.Calendar.MINUTE))*100/1440;
            for(int j=0;j<ringKeys.size();j++){
                String key=ringKeys.get(j);Button cell=(Button)rail.getChildAt(j);
                String text=key.equals("clock")?day+"%":key.equals("power")?(charge()>=0&&charge()<=100?charge()+"%":"—"):key.equals("media")?(music?"Audio":"Pausa"):key.equals("network")?"Red":"Foco";
                cell.setText(text);cell.setContentDescription((key.equals("clock")?"Día ":key.equals("power")?"Batería ":"")+text);
            }
            invalidate();
        }
        updatePet(opened() || progress < 100 || (enabled.contains("download") && transfer != null)
            || (enabled.contains("focus") && left > 0) ? 2 : music ? 1 : 0);
        String label=time;
        if(enabled.contains("download")&&transfer!=null)label=transfer;
        else if(enabled.contains("focus")&&left>0)label="◷ "+timer;
        else if(progress<100)label="↓ "+progress+"%";
        else if(!songTitle.isEmpty())label=verse.isEmpty()?"♫  "+songTitle:verse;
        else if(music)label=mini?"♫  "+time:"♫  Audio activo";
        else if(wide)label=android.text.format.DateFormat.format("EEE d · HH:mm",now).toString();
        if (pet != null && music && label.equals("♫  Audio activo")) label="♫  "+time;
        status.setContentDescription(opened()?"Contraer isla":"Abrir actividades");
        String key=cards.get(current);
        String[] captions={"Hoy","Batería","Conexión","Audio","Enfoque","Descargas"};
        int k=java.util.Arrays.asList("clock","power","network","media","focus","download").indexOf(key);
        status.setText(opened()?"⌃    "+captions[k]:!"live".equals(content)?"":side?(music?"♫":time):label+"  ⌄");
        if(!opened()&&mini){
            status.setText("");
            status.setPadding(0,0,0,0);
            status.setContentDescription("Abrir actividades · "+label);
            GradientDrawable dot=new GradientDrawable();
            dot.setShape(GradientDrawable.OVAL);
            dot.setStroke(dp(3),music?0xffab96ff:left>0?0xffffad69:0xff6ce3ca);
            dot.setColor(0x2225dcd1);
            dot.setBounds(0,0,dp(24),dp(24));
            status.setCompoundDrawablePadding(0);
            status.setCompoundDrawables(dot,null,null,null);
            status.setPadding(dp(7),0,0,0);
        }else if(mini)status.setCompoundDrawables(null,null,null,null);
        if(!opened())return;
        boolean media=mediaCard();
        if(deck.getLayoutParams().height!=dp(media?80:44)){
            deck.getLayoutParams().height=dp(media?80:44);
            detail.getLayoutParams().height=dp(media?80:44);
            detail.setSingleLine(!media);detail.setMaxLines(media?3:1);
            detail.setEllipsize(android.text.TextUtils.TruncateAt.END);
            detail.setTextSize(media?13:16);
            requestLayout();
        }
        if(media){
            status.setText("⌃  "+(songTitle.isEmpty()?"Música":songTitle+(singer.isEmpty()?"":" · "+singer)));
            String focusLine=verse.isEmpty()?(songTitle.isEmpty()?"Sin pista en la página":songTitle):verse;
            String hint=autoLyrics?"Letras · LRCLIB ✓":"Activar letras · LRCLIB";
            android.text.SpannableString lines=new android.text.SpannableString(focusLine+"\n"+hint);
            lines.setSpan(new android.text.style.RelativeSizeSpan(.82f),focusLine.length()+1,lines.length(),0);
            lines.setSpan(new android.text.style.ForegroundColorSpan(paper?0xff526061:0xff9ca4ad),focusLine.length()+1,lines.length(),0);
            detail.setText(lines);detail.setTextColor(paper?0xff164837:0xff99efd7);
            detail.setContentDescription(focusLine+". "+(autoLyrics?"Desactivar letras":"Enviar título y artista a LRCLIB"));
            return;
        }
        detail.setContentDescription(null);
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
        detail.setText(line); detail.setTextColor(paper?0xff232333:new int[]{0xffffc27e,0xff63edb4,0xff6acbff,0xffc3a4ff,0xff69e2d7,0xff8dbaff}[k]); invalidate();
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

