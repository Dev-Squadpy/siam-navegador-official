package org.devsquadpy.siam;

import android.app.*;
import android.webkit.*;
import org.json.JSONObject;
import java.lang.ref.WeakReference;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.widget.*;
import java.util.Locale;

public final class FloatingIsland extends Service {
    private final Handler handler = new Handler(Looper.getMainLooper());

 private static int foregroundCount;
 private static WeakReference<MainActivity> owner=new WeakReference<>(null);
 private WebView saved,board;
 private WebMessagePort port;
 private StudioHost host;
 private static long focusUntil;
 private int restoreRequest=-1;
 static void restored(WebMessagePort port){
   if(current==null||current.restoreRequest<0)return;
   int request=current.restoreRequest;
   current.restoreRequest=-1;
   try{port.postMessage(new WebMessage(new JSONObject().put("type","studio").put("request",request).put("value",true).toString()));}catch(Exception ignored){}
 }

 static boolean using(WebView view){return current!=null&&current.board==view;}
 static boolean claim(MainActivity activity){
 owner=new WeakReference<>(activity);
 if(current==null||current.saved==null)return false;
 current.fold();
 current.saved.evaluateJavascript("window.dispatchEvent(new CustomEvent('siam-floating',{detail:false}))",null);
 activity.home=current.saved;activity.nativePort=current.port;activity.studio=current.host;
 ((MutableContextWrapper)activity.home.getContext()).setBaseContext(activity);
 current.saved=null;current.port=null;current.host=null;
 return true;
 }
 static boolean retain(MainActivity activity){
 if(owner.get()!=activity)return false;
 owner.clear();
 if(current==null||activity.nativePort==null||activity.isPrivate())return false;
 current.take(activity);
 return true;
 }
 private void take(MainActivity activity){
 saved=activity.home;port=activity.nativePort;host=activity.studio;
 activity.root.removeView(saved);
 if(board==null)saved.evaluateJavascript("window.dispatchEvent(new CustomEvent('siam-floating',{detail:'sleep'}))",null);
 saved.setWebChromeClient(new WebChromeClient(){
   @Override public boolean onShowFileChooser(WebView view,ValueCallback<android.net.Uri[]> callback,FileChooserParams params){
     if(view!=board||!view.hasWindowFocus())return false;
     card.setVisibility(View.INVISIBLE);
     IslandPicker.request(FloatingIsland.this,urls->{
       if(current==FloatingIsland.this&&foregroundCount==0)card.setVisibility(View.VISIBLE);
       callback.onReceiveValue(urls);
     });
     return true;
   }
 });
 saved.setWebViewClient(new MainActivity.AssetClient(getApplicationContext()));
 ((MutableContextWrapper)saved.getContext()).setBaseContext(getApplicationContext());
 port.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
 public void onMessage(WebMessagePort channel,WebMessage msg){
 if(channel!=port||msg.getData()==null||msg.getData().length()>50000)return;
 try{
 JSONObject data=new JSONObject(msg.getData());
 if("studio".equals(data.optString("action"))&&!control(data,channel))host.dispatch(saved,channel,data);
 }catch(Exception ignored){}
 }
 },handler);
 }
 private android.speech.tts.TextToSpeech voice;
 private boolean ready;
 private String pendingSpeech="";
 private void readText(String text){
   pendingSpeech=text;
   if(voice!=null){
     voice.stop();
     if(ready&&!text.isEmpty())voice.speak(text,0,null,"island");
   }else if(!text.isEmpty()){
     voice=new android.speech.tts.TextToSpeech(this,status->handler.post(()->{
       if(voice==null)return;
       ready=status==0;
       if(ready&&!pendingSpeech.isEmpty())voice.speak(pendingSpeech,0,null,"island");
       if(!ready){voice.shutdown();voice=null;Toast.makeText(this,"Voz no disponible",Toast.LENGTH_SHORT).show();}
     }));
   }
 }
 static boolean control(JSONObject data,WebMessagePort channel)throws Exception{
 String kind=data.optString("kind");
 if(current!=null&&current.board!=null&&("copy".equals(kind)||"paste".equals(kind))){
   JSONObject reply=new JSONObject().put("type","studio").put("request",data.getInt("request"));
   try{
     if(!current.board.hasWindowFocus()||!current.board.isShown())throw new SecurityException();
     ClipboardManager manager=current.getSystemService(ClipboardManager.class);
     if("copy".equals(kind)){
       String text=data.getString("value");
       if(text.length()>24000)throw new IllegalArgumentException();
       manager.setPrimaryClip(ClipData.newPlainText("Siam",text));
       reply.put("value",true);
     }else{
       ClipData clip=manager.getPrimaryClip();
       CharSequence text=clip!=null&&clip.getItemCount()>0?clip.getItemAt(0).getText():null;
       if(text==null)throw new IllegalArgumentException();
       reply.put("value",text.subSequence(0,Math.min(24000,text.length())).toString());
     }
   }catch(RuntimeException err){reply.put("error",true);}
   channel.postMessage(new WebMessage(reply.toString()));
   return true;
 }
 if(current!=null&&current.board!=null&&("downloads".equals(kind)||"speak".equals(kind))){
   if(!current.board.hasWindowFocus()||data.optString("value").length()>2000)return false;
   if("speak".equals(kind))current.readText(data.optString("value"));
   else try{
     current.startActivity(new Intent(android.app.DownloadManager.ACTION_VIEW_DOWNLOADS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
     current.fold();
 current.saved.evaluateJavascript("window.dispatchEvent(new CustomEvent('siam-floating',{detail:false}))",null);
   }catch(RuntimeException err){
     channel.postMessage(new WebMessage(new JSONObject().put("type","studio").put("request",data.getInt("request")).put("error",true).toString()));
     return true;
   }
 }else if("deadline".equals(kind)){
 focusUntil=data.optLong("value",0);
 if(current!=null&&foregroundCount==0)current.tick.run();
 }else if(current!=null&&current.board!=null&&("restore".equals(kind)||"hide".equals(kind))){
 FloatingIsland service=current;
 service.fold();
 if("restore".equals(kind)){
    boolean rebind=service.saved!=null;
    if(rebind)service.restoreRequest=data.getInt("request");
    try{service.startActivity(new Intent(service,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_REORDER_TO_FRONT));}
    catch(RuntimeException e){service.restoreRequest=-1;throw e;}
    if(rebind)return true;
 }
 }else return false;
 channel.postMessage(new WebMessage(new JSONObject().put("type","studio").put("request",data.getInt("request")).put("value",true).toString()));
 return true;
 }
 private void fold(){
 if(board==null)return;
 card.removeView(board);
 MainActivity a=owner.get();
 if(a!=null&&board==a.home)a.root.addView(board,new FrameLayout.LayoutParams(-1,-1));
 board.evaluateJavascript("window.dispatchEvent(new CustomEvent('siam-floating',{detail:"+(board==saved?"'sleep'":"false")+"}))",null);
 board=null;expanded=false;
 params.flags|=WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
 if(attached)wm.updateViewLayout(card,params);
 }
 private void unfold(){
 MainActivity a=owner.get();
 if(a!=null&&a.isPrivate())return;
 board=a!=null?a.home:saved;
 if(board==null)return;
 if(a!=null)a.root.removeView(board);
 android.util.DisplayMetrics metrics=getResources().getDisplayMetrics();
 params.flags&=~WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
 params.softInputMode=WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE;
 card.addView(board,new LinearLayout.LayoutParams(Math.min(dp(416),metrics.widthPixels-dp(22)),Math.max(dp(120),Math.min(dp(456),metrics.heightPixels-dp(134)))));
 board.evaluateJavascript("window.dispatchEvent(new CustomEvent('siam-floating',{detail:true}))",null);
 expanded=true;
 }

    private static FloatingIsland current;
    static void foreground(boolean visible){
        foregroundCount=Math.max(0,foregroundCount+(visible?1:-1));
        if(current!=null)current.visibility();
    }
    private void visibility(){
        boolean show=foregroundCount==0;
        if(!show)fold();card.setVisibility(show?View.VISIBLE:View.GONE);
        handler.removeCallbacks(tick);
        if(show)tick.run();
    }
    private WindowManager wm;
    private WindowManager.LayoutParams params;
    private LinearLayout card;
    private TextView headline;
    private boolean expanded, edge, pet, motion, bottom, attached, mini;
    private int side;
    private boolean compact(){return !expanded && (side!=0 || mini);}

    private int dp(int px){return Math.round(px*getResources().getDisplayMetrics().density);}
    private final Runnable tick = new Runnable(){
        public void run(){
            handler.removeCallbacks(this);
            if(!Settings.canDrawOverlays(FloatingIsland.this)){stopSelf();return;}
            long left=Math.max(0, (focusUntil-System.currentTimeMillis()+999)/1000);
            String time=android.text.format.DateFormat.getTimeFormat(FloatingIsland.this).format(new java.util.Date());
            int battery=getSystemService(BatteryManager.class).getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
            String charge=battery>=0&&battery<=100?battery+" %":"";
            String focus=String.format(Locale.ROOT,"%02d:%02d",left/60,left%60);
            boolean compact=compact();
            String value=(left>0?focus:time)+(charge.isEmpty()?"":"     "+charge);
            Meter meter=new Meter(battery,left>0,pet);
            if(compact)meter.setBounds(0,0,dp(28),dp(28));
            headline.setPadding(dp(compact?10:12),0,dp(compact?10:12),0);
            headline.setMinHeight(dp(compact?48:44));
            headline.setText(compact?"":value);
            headline.setCompoundDrawables(meter,null,compact?null:new Chevron(expanded),null);
            headline.setCompoundDrawablePadding(compact?0:dp(10));
            headline.setContentDescription(value+" · Mantén pulsado para mover."+(expanded?" Contraer":" Expandir"));
            handler.postDelayed(this,left>0?1000:60000-System.currentTimeMillis()%60000);
        }
    };
    private abstract class Glyph extends android.graphics.drawable.Drawable {
        final Paint pen=new Paint(Paint.ANTI_ALIAS_FLAG);
        Glyph(){setBounds(0,0,dp(19),dp(19));pen.setStyle(Paint.Style.STROKE);pen.setStrokeWidth(dp(2));pen.setStrokeCap(Paint.Cap.ROUND);}
        public void setAlpha(int alpha){pen.setAlpha(alpha);}
        public void setColorFilter(ColorFilter filter){pen.setColorFilter(filter);}
        public int getOpacity(){return PixelFormat.TRANSLUCENT;}
    }
    private final class Meter extends Glyph{
        final int charge; final boolean focus,cat;
        Meter(int n,boolean running,boolean pet){charge=n;focus=running;cat=pet;}
        public void draw(Canvas c){
            float p=getBounds().width()/2f;
            pen.setColor(0xff343539);c.drawCircle(p,p,p-dp(2),pen);
            pen.setColor(focus?0xffffbf61:charge<20?0xffff7979:0xff79edbd);
            if(charge>=0&&charge<=100)c.drawArc(dp(2),dp(2),2*p-dp(2),2*p-dp(2),-90,3.6f*charge,false,pen);
            if(cat){pen.setColor(0xffacf1ff);c.drawPoint(.76f*p,p,pen);c.drawPoint(1.24f*p,p,pen);}
            else c.drawCircle(p,p,dp(1),pen);
        }
    }
    private final class Chevron extends Glyph {
        final boolean up;
        Chevron(boolean open){up=open!=bottom;}
        public void draw(Canvas c){float p=dp(19)/2f,y=up?dp(2):-dp(2);pen.setColor(0xffaaaab3);c.drawLine(p-dp(4),p+y,p,p-y,pen);c.drawLine(p,p-y,p+dp(4),p+y,pen);}
    }
    private TextView label(LinearLayout parent,String name,int color,View.OnClickListener action){
        TextView t=new TextView(this);
        t.setGravity(Gravity.CENTER);
        t.setTextSize(14);t.setLetterSpacing(.015f);t.setSingleLine(true);t.setIncludeFontPadding(false);t.setContentDescription("Isla de Siam"); t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setText(name); t.setTextColor(color);t.setPadding(dp(10),0,dp(10),0);
        t.setMinHeight(dp(44));
        if(action!=null)t.setOnClickListener(action);
        parent.addView(t);return t;
    }
    private void display(){
        if(!Settings.canDrawOverlays(this)){stopSelf();return;}
        GradientDrawable bg=new GradientDrawable();bg.setColor(Color.BLACK);
        boolean flush=edge && side==0 && !compact();
        float a=flush&&!bottom?0:dp(24), b=flush&&bottom?0:dp(24);
        bg.setCornerRadii(new float[]{a,a,a,a,b,b,b,b});
        card.setBackground(bg);card.setClipToOutline(true);card.setElevation(dp(8));
        int inset=expanded||compact()?0:dp(7);
        card.setPadding(inset,0,inset,expanded?dp(5):0);
        headline.setTextSize(expanded?13:14);
        if(expanded&&board!=null)board.setBackgroundColor(Color.BLACK);
        params.gravity=side!=0?Gravity.CENTER_VERTICAL|(side>0?Gravity.RIGHT:Gravity.LEFT):Gravity.CENTER_HORIZONTAL|(bottom?Gravity.BOTTOM:Gravity.TOP);
        params.y=side!=0||flush?0:dp(10);
        params.x=side!=0?dp(6):0;
        try{
            if(attached)wm.updateViewLayout(card,params);
            else {wm.addView(card,params);attached=true;}
            if(motion&&android.animation.ValueAnimator.areAnimatorsEnabled())
                card.animate().scaleX(1).scaleY(1).alpha(1).setDuration(220).setInterpolator(new android.view.animation.OvershootInterpolator(.65f)).start();
            current=this;visibility();
        }catch(RuntimeException ex){stopSelf();}
    }
    @Override public int onStartCommand(Intent i,int flags,int start){
        if(i==null||"stop".equals(i.getAction())||!Settings.canDrawOverlays(this)){stopSelf();return START_NOT_STICKY;}
        NotificationManager manager=getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel("island","Isla de Siam",NotificationManager.IMPORTANCE_LOW));
        int immutable=PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent stop=PendingIntent.getService(this,2,new Intent(this,FloatingIsland.class).setAction("stop"),immutable);
        Intent home=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        Notification notification=new Notification.Builder(this,"island")
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle("Isla de Siam activa")
            .setContentText("Widgets y Agent Lab · toca para abrir Siam").setContentIntent(PendingIntent.getActivity(this,1,home,immutable))
            .addAction(new Notification.Action.Builder(null,"Detener",stop).build()).setOngoing(true).build();
        startForeground(301,notification);
        edge="edge".equals(i.getStringExtra("shape"));pet="siamese".equals(i.getStringExtra("shape"));
        mini=i.getBooleanExtra("mini",false);
        side=i.getBooleanExtra("side",false)?1:0;
        bottom=i.getBooleanExtra("bottom",false);motion=i.getBooleanExtra("motion",true);
        if(card==null){
            wm=getSystemService(WindowManager.class);
            params=new WindowManager.LayoutParams(-2,-2,WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE|WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,PixelFormat.TRANSLUCENT);
            card=new LinearLayout(this);card.setOrientation(LinearLayout.VERTICAL);card.setGravity(Gravity.CENTER);
            card.setPadding(dp(8),0,dp(8),0);
            headline=label(card,"",Color.WHITE,v->{
                if(board!=null)fold();else unfold();
                if(motion&&android.animation.ValueAnimator.areAnimatorsEnabled()){card.animate().cancel();card.setPivotY(bottom?card.getHeight():0);card.setScaleX(.94f);card.setScaleY(.95f);card.setAlpha(.85f);}
                display();
            });
            headline.setOnLongClickListener(v->{
                if(side==1)side=-1;
                else if(side==-1){side=0;bottom=true;}
                else if(bottom)bottom=false;
                else side=1;
                display();return true;
            });

        }
        display();return START_NOT_STICKY;
    }
    @Override public IBinder onBind(Intent i){return null;}
    @Override public void onDestroy(){
        handler.removeCallbacks(tick);
        fold();
 IslandPicker.cancel();if(voice!=null){voice.shutdown();voice=null;}
 if(saved!=null){port.close();host.close();saved.destroy();}
 if(current==this)current=null;
        if(attached){wm.removeViewImmediate(card);attached=false;}
        stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();
    }
}
