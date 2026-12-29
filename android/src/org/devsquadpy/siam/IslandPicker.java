package org.devsquadpy.siam;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.ValueCallback;

// No browser task is started for a document chosen from the floating panel.
public final class IslandPicker extends Activity {
    private static ValueCallback<Uri[]> pending;
    private static String ticket;

    static void request(FloatingIsland service, ValueCallback<Uri[]> callback) {
        if (pending != null) { callback.onReceiveValue(null); return; }
        pending = callback;
        ticket = java.util.UUID.randomUUID().toString();
        try {
            service.startActivity(new Intent(service,IslandPicker.class)
                .putExtra("ticket",ticket).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (RuntimeException e) { cancel(); }
    }
    static void cancel() { deliver(null); }
    private static void deliver(Uri[] files) {
        ValueCallback<Uri[]> cb = pending;
        pending = null; ticket = null;
        if (cb != null) cb.onReceiveValue(files);
    }
    private boolean valid() {
        return pending != null && ticket.equals(getIntent().getStringExtra("ticket"));
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (!valid()) { finish(); return; }
        if (state == null) {
            try {
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .setType("*/*").addCategory(Intent.CATEGORY_OPENABLE),1);
            } catch (RuntimeException ex) { cancel(); finish(); }
        }
    }
    @Override public void onActivityResult(int request,int result, Intent data) {
        super.onActivityResult(request,result,data);
        if (valid() && request==1) {
            Uri item = result==RESULT_OK && data!=null ? data.getData() : null;
            deliver(item!=null && "content".equals(item.getScheme())?new Uri[]{item}:null);
        }
        finish();
    }
    @Override public void onDestroy(){
        if(isFinishing() && valid()) cancel();
        super.onDestroy();
    }
}
