package org.devsquadpy.siam;

import android.os.Handler;
import android.os.Looper;
import android.view.WindowManager;
import android.webkit.WebView;
import android.widget.Toast;
import java.io.RandomAccessFile;
import java.nio.channels.FileLock;
import java.util.UUID;

public final class PrivateBrowserActivity extends BrowserActivity {
    private static boolean active, closing;
    private static RandomAccessFile record;
    private static FileLock lock;
    private boolean owner;
    @Override protected boolean privateSession() { return true; }
    @Override protected boolean prepareSession() {
        if(active||closing) { Toast.makeText(this,"La sesión privada se está cerrando. Vuelve a abrirla.",Toast.LENGTH_SHORT).show();return false; }
        try {
            String suffix="private-"+UUID.randomUUID();
            record=new RandomAccessFile(PrivateSessionFiles.lockFile(getDataDir(),suffix),"rw");
            lock=record.getChannel().lock();
            WebView.setDataDirectorySuffix(suffix);
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            owner=true;active=true;
            return true;
        } catch(Exception error) { return false; }
    }
    @Override protected void onDestroy() {
        super.onDestroy();
        if(!owner)return;
        closing=true;active=false;
        new Handler(Looper.getMainLooper()).postDelayed(()->{
            try { if(lock!=null)lock.release();if(record!=null)record.close(); } catch(Exception ignored) {}
            android.os.Process.killProcess(android.os.Process.myPid());
        },150);
    }
}
