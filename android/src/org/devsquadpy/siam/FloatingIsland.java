package org.devsquadpy.siam;

import android.app.*;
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
    private static FloatingIsland current;
    static void foreground(boolean visible){
        foregroundCount=Math.max(0,foregroundCount+(visible?1:-1));
        if(current!=null)current.visibility();
    }
    private void visibility(){
        boolean show=foregroundCount==0;
        card.setVisibility(show?View.VISIBLE:View.GONE);
        handler.removeCallbacks(tick);
        if(show)tick.run();
    }
    private WindowManager wm;
    private WindowManager.LayoutParams params;
    private LinearLayout card;
    private TextView headline, detail, timer;
    private boolean expanded, edge, pet, motion, bottom, attached;
    private long deadline;
    private int dp(int px){return Math.round(px*getResources().getDisplayMetrics().density);}
    private final Runnable tick = new Runnable(){
        public void run(){
            handler.removeCallbacks(this);
            if(!Settings.canDrawOverlays(FloatingIsland.this)){stopSelf();return;}
            long left=Math.max(0, (deadline-SystemClock.elapsedRealtime()+999)/1000);
            String time=android.text.format.DateFormat.getTimeFormat(FloatingIsland.this).format(new java.util.Date());
            int battery=getSystemService(BatteryManager.class).getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
            String charge=battery>=0&&battery<=100?battery+" %":"";
            String focus=String.format(Locale.ROOT,"%02d:%02d",left/60,left%60);
            headline.setText((pet?"ฅ  ":"●  ")+(left>0?focus:time)+"   "+charge+(expanded?"  ⌃":"  ⌄"));
            detail.setText(left>0?"Enfoque   ·   "+time:deadline>0?"Sesión completada":"Enfoque   ·   25 minutos");
            timer.setText(left>0?"Cancelar":"Iniciar");
            handler.postDelayed(this,left>0?1000:60000-System.currentTimeMillis()%60000);
        }
    };
    private TextView label(LinearLayout parent,String name,int color,View.OnClickListener action){
        TextView t=new TextView(this);
        t.setGravity(Gravity.CENTER);
        t.setTextSize(14); t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setText(name); t.setTextColor(color);t.setPadding(dp(10),0,dp(10),0);
        t.setMinHeight(dp(44));
        if(action!=null)t.setOnClickListener(action);
        parent.addView(t);return t;
    }
    private void display(){
        if(!Settings.canDrawOverlays(this)){stopSelf();return;}
        GradientDrawable bg=new GradientDrawable();bg.setColor(0xff08090d);
        float a=edge&&!bottom?0:dp(24), b=edge&&bottom?0:dp(24);
        bg.setCornerRadii(new float[]{a,a,a,a,b,b,b,b});
        card.setBackground(bg);
        detail.setVisibility(expanded?View.VISIBLE:View.GONE);
        card.getChildAt(2).setVisibility(expanded?View.VISIBLE:View.GONE);
        params.gravity=Gravity.CENTER_HORIZONTAL|(bottom?Gravity.BOTTOM:Gravity.TOP);
        params.y=edge?0:dp(10);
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
            .setContentText("Reloj, batería y enfoque").setContentIntent(PendingIntent.getActivity(this,1,home,immutable))
            .addAction(new Notification.Action.Builder(null,"Detener",stop).build()).setOngoing(true).build();
        startForeground(301,notification);
        edge="edge".equals(i.getStringExtra("shape"));pet="siamese".equals(i.getStringExtra("shape"));
        bottom=i.getBooleanExtra("bottom",false);motion=i.getBooleanExtra("motion",true);
        if(card==null){
            wm=getSystemService(WindowManager.class);
            params=new WindowManager.LayoutParams(-2,-2,WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE|WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,PixelFormat.TRANSLUCENT);
            card=new LinearLayout(this);card.setOrientation(LinearLayout.VERTICAL);card.setGravity(Gravity.CENTER);
            card.setPadding(dp(8),0,dp(8),0);
            headline=label(card,"",Color.WHITE,v->{
                expanded=!expanded;
                if(motion&&android.animation.ValueAnimator.areAnimatorsEnabled()){card.setScaleX(.92f);card.setScaleY(.93f);}
                display();
            });
            headline.setOnLongClickListener(v->{bottom=!bottom;display();return true;});
            detail=label(card,"",0xffb6c1dc,null);
            LinearLayout row=new LinearLayout(this);card.addView(row);
            timer=label(row,"Iniciar",0xffbafd88,v->{deadline=deadline>SystemClock.elapsedRealtime()?0:SystemClock.elapsedRealtime()+1500000L;tick.run();});
            label(row,"Siam",0xffb9b1ff,v->{expanded=false;display();startActivity(home);});
            label(row,"Cerrar",0xffffabb2,v->stopSelf());
        }
        display();return START_NOT_STICKY;
    }
    @Override public IBinder onBind(Intent i){return null;}
    @Override public void onDestroy(){
        handler.removeCallbacks(tick);
        if(current==this)current=null;
        if(attached){wm.removeViewImmediate(card);attached=false;}
        stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();
    }
}
