package org.devsquadpy.siam;

import android.app.Activity;
import android.app.PictureInPictureParams;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.*;
import android.util.Rational;
import android.view.Gravity;
import android.widget.*;
import java.util.Locale;

// A separate user-launched window. No WebView, overlay or screen reading permissions.
public final class IslandActivity extends Activity {
    private final Handler ui = new Handler(Looper.getMainLooper());
    private TextView time, detail;
    private Button focus;
    private long deadline;
    private final Runnable draw = new Runnable() {
        @Override public void run() {
            long left=Math.max(0,(deadline-SystemClock.elapsedRealtime()+999)/1000);
            BatteryManager battery=getSystemService(BatteryManager.class);
            int level=battery==null?-1:battery.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
            time.setText(left>0?String.format(Locale.ROOT,"%02d:%02d",left/60,left%60):
                android.text.format.DateFormat.format("HH:mm",System.currentTimeMillis()));
            detail.setText((left>0?"Enfoque":"Siam")+(level>=0&&level<=100?"   ·   "+level+"%":""));
            focus.setText(left>0?"Finalizar enfoque":"Enfoque · 25 min");
            ui.postDelayed(this,left>0?1000:Math.min(15000,60000-System.currentTimeMillis()%60000));
        }
    };
    private void refresh(){ui.removeCallbacks(draw);draw.run();}
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        if(saved!=null)deadline=saved.getLong("deadline");
        LinearLayout box=new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);box.setGravity(Gravity.CENTER);box.setBackgroundColor(Color.BLACK);
        detail=new TextView(this);detail.setTextColor(0xff8ae7ce);detail.setTextSize(15);
        time=new TextView(this);time.setTextColor(Color.WHITE);time.setTextSize(46);
        focus=new Button(this);focus.setAllCaps(false);
        focus.setOnClickListener(v->{deadline=deadline>SystemClock.elapsedRealtime()?0:SystemClock.elapsedRealtime()+1500000;refresh();});
        Button pin=new Button(this);pin.setText("Hacer flotante");pin.setAllCaps(false);
        pin.setOnClickListener(v->{
            try {
                if(enterPictureInPictureMode(new PictureInPictureParams.Builder().setAspectRatio(new Rational(2,1)).build()))return;
            }catch(RuntimeException ignored){}
            Toast.makeText(this,"Activa Imagen en imagen para Siam en los ajustes de Android.",Toast.LENGTH_LONG).show();
        });
        box.addView(detail);box.addView(time);box.addView(focus);box.addView(pin);
        Button back=new Button(this);back.setText("Volver a Siam");back.setAllCaps(false);back.setOnClickListener(v->finish());
        box.addView(back);setContentView(box);
        if(isInPictureInPictureMode())compact(true);
    }
    private void compact(boolean small){
        LinearLayout box=(LinearLayout)time.getParent();
        for(int i=2;i<box.getChildCount();i++)box.getChildAt(i).setVisibility(small?android.view.View.GONE:android.view.View.VISIBLE);
        time.setTextSize(small?34:46);detail.setTextSize(small?12:15);
    }
    @Override public void onPictureInPictureModeChanged(boolean small,Configuration config){
        super.onPictureInPictureModeChanged(small,config);compact(small);
    }
    @Override protected void onSaveInstanceState(Bundle b){b.putLong("deadline",deadline);super.onSaveInstanceState(b);}
    @Override protected void onStart(){super.onStart();FloatingIsland.foreground(true);refresh();}
    @Override protected void onStop(){ui.removeCallbacks(draw);FloatingIsland.foreground(false);super.onStop();}
}