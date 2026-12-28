package check;
import android.app.*;
import android.content.*;
import android.os.*;
import android.view.*;
import android.webkit.WebView;
import java.util.concurrent.*;
import java.lang.reflect.Field;

public class IslandTest extends Instrumentation {
    WebView home;
    View pill;
    String pkg="org.devsquadpy.siam";
    Object get(String name, Object obj, String field) throws Exception {
        Field f=getTargetContext().getClassLoader().loadClass(pkg+"."+name).getDeclaredField(field);
        f.setAccessible(true);
        return f.get(obj);
    }
    String js(String script) throws Exception {
        ArrayBlockingQueue<String> q=new ArrayBlockingQueue<>(1);
        runOnMainSync(()->home.evaluateJavascript(script, v->q.offer(String.valueOf(v))));
        return q.poll(8,TimeUnit.SECONDS);
    }
    void waitFor(String script) throws Exception {
        for(int n=0;n<100;n++){
            if("true".equals(js("Boolean("+script+")")))return;
            Thread.sleep(150);
        }
        throw new Exception(script+" "+js("document.body.innerText.slice(0,220)"));
    }
    void toggle(){runOnMainSync(()->pill.performClick());}
    public void onCreate(Bundle b){super.onCreate(b);start();}
    public void onStart(){
        Bundle out=new Bundle();
        try {
            Activity a=startActivitySync(new Intent().setClassName(pkg+".beta",pkg+".MainActivity").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            home=(WebView)get("MainActivity",a,"home");
            waitFor("document.querySelector('.app')");
            js("localStorage.setItem('bruma-preferences',JSON.stringify({settings:{setupComplete:true,homeWidgets:['focus']}})); location.reload()");
            waitFor("document.querySelector('.focus-widget')");
            runOnMainSync(()->a.startForegroundService(new Intent().setClassName(pkg+".beta",pkg+".FloatingIsland").putExtra("shape","edge")));
            Thread.sleep(1800);
            Object service=get("FloatingIsland",null,"current");
            pill=(View)get("FloatingIsland",service,"headline");
            runOnMainSync(a::finishAndRemoveTask);
            Thread.sleep(1800);
            if(!a.isDestroyed()||!pill.isShown())throw new Exception("Activity or overlay state");
            toggle();
            waitFor("document.querySelector('.pocket select')?.options.length===65");
            if(!home.isShown())throw new Exception("WebView not attached");
            js("window.pick=i=>{let s=document.querySelector('.pocket select');s.selectedIndex=i;s.dispatchEvent(new Event('change',{bubbles:true}));return s.value}");
            for(int i=0;i<65;i++){
                String id=js("pick("+i+")");Thread.sleep(350);
                waitFor("(!document.querySelector('.pocket [data-key]') || document.querySelector('.pocket [data-key]').dataset.key==="+id+") && document.querySelector('.pocket main article,.pocket main .dashboard-tools')?.offsetHeight>0 && !document.querySelector('.studio-body')?.innerText.includes('Cargando')");
                if(i==0){
                    js("document.querySelector('.focus-widget .secondary-button').click()");
                    waitFor("document.querySelector('.focus-widget').innerText.includes('Pausar')");
                    toggle();Thread.sleep(500);toggle();
                    waitFor("document.querySelector('.focus-widget')?.innerText.includes('Pausar')");
                }
                Bundle progress=new Bundle();progress.putString("widget",id);sendStatus(1,progress);
            }
            out.putString("result","PASS 65");
            finish(Activity.RESULT_OK,out);
        }catch(Throwable e){out.putString("error",android.util.Log.getStackTraceString(e));finish(Activity.RESULT_CANCELED,out);}
    }
}