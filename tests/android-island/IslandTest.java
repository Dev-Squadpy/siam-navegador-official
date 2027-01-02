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
    void capture(String name)throws Exception{
        Thread.sleep(900);
        android.graphics.Bitmap shot=getUiAutomation().takeScreenshot();
        try(java.io.FileOutputStream file=new java.io.FileOutputStream(new java.io.File(getTargetContext().getExternalFilesDir(null),name+".png"))){
            shot.compress(android.graphics.Bitmap.CompressFormat.PNG,100,file);
        }finally{shot.recycle();}
    }
    void memory(String stage) throws Exception {
        Thread.sleep(1400);
        android.os.Debug.MemoryInfo mem=new android.os.Debug.MemoryInfo();
        android.os.Debug.getMemoryInfo(mem);
        Bundle stats=new Bundle();
        stats.putString("memory",stage+" PSS_KiB="+mem.getTotalPss()+" private_dirty_KiB="+mem.getTotalPrivateDirty());
        sendStatus(1,stats);
    }
    void contentProbe(Activity activity) throws Exception {
        final WebView[] probe=new WebView[1];
        final ArrayBlockingQueue<String> results=new ArrayBlockingQueue<>(1);
        runOnMainSync(()->{
            try{
                WebView w=probe[0]=new WebView(activity);
                w.getSettings().setJavaScriptEnabled(true);
                java.lang.reflect.Method attach=getTargetContext().getClassLoader().loadClass(pkg+".ContentScripts").getDeclaredMethod("attach",WebView.class,String.class);
                attach.setAccessible(true);
                String json="[{\"type\":\"script\",\"sites\":[\"example.org\"],\"script\":\"window.siamPrivate=1;document.documentElement.setAttribute('data-probe','ok')\"}]";
                if(!(Boolean)attach.invoke(null,w,json)){results.offer("UNAVAILABLE");return;}
                w.setWebViewClient(new android.webkit.WebViewClient(){
                    public void onPageFinished(WebView view,String url){
                        view.evaluateJavascript("document.documentElement.getAttribute('data-probe')+'-'+typeof window.siamPrivate",v->{
                            if(url.contains("example.org")&&"\"ok-undefined\"".equals(v))
                                view.loadDataWithBaseURL("https://example.net/","<html>test</html>","text/html","UTF-8",null);
                            else results.offer(url.contains("example.net")&&"\"null-undefined\"".equals(v)?"PASS":"FAIL "+v);
                        });
                    }
                });
                w.loadDataWithBaseURL("https://example.org/","<html>test</html>","text/html","UTF-8",null);
            }catch(Exception e){results.offer(e.toString());}
        });
        String result=results.poll(15,TimeUnit.SECONDS);
        runOnMainSync(()->probe[0].destroy());
        Bundle report=new Bundle();report.putString("contentScripts",result);sendStatus(1,report);
        if(!"PASS".equals(result)&&!"UNAVAILABLE".equals(result))throw new Exception("contentScripts: "+result);
    }
    void waitClosed(Activity a,String key)throws Exception{
        long until=SystemClock.elapsedRealtime()+8000;
        while(SystemClock.elapsedRealtime()<until){
            final boolean[] ready=new boolean[1];
            runOnMainSync(()->ready[0]=a.isDestroyed() && pill.isShown());
            if(ready[0])return;
            Thread.sleep(100);
        }
        throw new Exception("Close "+key+" destroyed="+a.isDestroyed()+" overlay="+pill.isShown());
    }
    void toggle(){runOnMainSync(()->pill.performClick());}
    public void onCreate(Bundle b){super.onCreate(b);start();}
    public void onStart(){
        Bundle out=new Bundle();
        try {
            Activity a=startActivitySync(new Intent().setClassName(pkg+".beta",pkg+".MainActivity").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            contentProbe(a);
            home=(WebView)get("MainActivity",a,"home");
            waitFor("document.querySelector('.app')");
            js("localStorage.setItem('bruma-preferences',JSON.stringify({settings:{setupComplete:true,historyDays:7,assistantEnabled:true,freeSoftwareOnly:false,theme:'forest',wallpaper:'aurora',notchShape:'edge',homePulse:['week','time','shield','list'],homeWidgets:['focus','world','pet','screen']}})); location.reload()");
            waitFor("document.querySelector('.focus-widget')");
            waitFor("document.querySelectorAll('.home-pulse > button').length===3 && document.querySelector('.pulse-list form') && document.querySelector('.pulse-dates [aria-current]')");
            capture("movil");memory("home");
            js("document.querySelector('.home-pulse').scrollIntoView({block:'center',behavior:'instant'})");
            Thread.sleep(550); capture("inicio");

            js("window.dispatchEvent(new CustomEvent('siam-native-result',{detail:{type:'home',blocked:7,url:'https://example.org/',title:'Sitio QA',visits:{'example.org':125000}}}))");
            Thread.sleep(600);
            runOnMainSync(()->a.startForegroundService(new Intent().setClassName(pkg+".beta",pkg+".FloatingIsland").putExtra("shape","edge")));
            for(int n=0;n<120 && get("FloatingIsland",null,"current")==null;n++)Thread.sleep(150);
            Object service=get("FloatingIsland",null,"current");
            pill=(View)get("FloatingIsland",service,"headline");
            runOnMainSync(a::finishAndRemoveTask);
            Thread.sleep(1800);
            if(!a.isDestroyed()||!pill.isShown())throw new Exception("Activity or overlay state");
            capture("notch");memory("folded");
            runOnMainSync(()->pill.performLongClick());
            Thread.sleep(440);
            capture("button");
            if(pill.getWidth()>pill.getHeight()+4)throw new Exception("Button did not collapse");
            for(int t=0;t<3;t++)runOnMainSync(()->pill.performLongClick());
            toggle();
            waitFor("document.querySelector('.pocket select')?.options.length===81");
            waitFor("document.querySelector('.si-glance .si-week')");
            js("document.querySelector('.si-glance .si-year').click()");
            waitFor("document.querySelector('.si-year').innerText.includes('Mes')");
            capture("overview");
            js("document.querySelector('.pocket .mt-switch').click()");
            waitFor("document.querySelectorAll('.pocket .mt-panel').length===3");
            capture("shelf");
            js("document.querySelector('.pocket .mt-switch').click()");
            waitFor("document.querySelector('.si-glance .si-week')");
            if(!home.isShown())throw new Exception("WebView not attached");memory("expanded");
            js("window.pick=i=>{let s=document.querySelector('.pocket select');s.selectedIndex=i;s.dispatchEvent(new Event('change',{bubbles:true}));return s.value}");
            try(java.util.Scanner scan=new java.util.Scanner(getContext().getAssets().open("exercise.js"),"UTF-8").useDelimiter("\\A")){ js(scan.next()); }
            int failed=0;
            for(int i=1;i<=80;i++){
                String id=js("pick("+i+")");Thread.sleep(350);
                waitFor("(!document.querySelector('.pocket [data-key]') || document.querySelector('.pocket [data-key]').dataset.key==="+id+") && document.querySelector('.pocket main article,.pocket main .dashboard-tools')?.offsetHeight>0 && !document.querySelector('.studio-body')?.innerText.includes('Cargando')");
                if(i==1){
                    js("document.querySelector('.focus-widget .secondary-button').click()");
                    waitFor("document.querySelector('.focus-widget').innerText.includes('Pausar')");
                    toggle();Thread.sleep(500);toggle();
                    waitFor("document.querySelector('.focus-widget')?.innerText.includes('Pausar')");
                }
                if(id.equals("\"focus\"")||id.equals("\"calc\"")||id.equals("\"pet\"")||id.equals("\"aquarium\""))capture(id.replace("\"",""));
                js("window.outcome=null;window.testCard("+id+").then(x=>window.outcome=x,e=>window.outcome='ERROR '+e.message);true");
                waitFor("window.outcome");
                String result=js("window.outcome");
                if(id.equals("\"voice\"")){
                    js("document.querySelector('.pocket main .studio-row button').click()");
                    Thread.sleep(350);
                    if(!"Prueba".equals(get("FloatingIsland",service,"pendingSpeech")))failed++;
                    js("document.querySelector('.pocket main .studio-row button:last-child').click()");
                    Thread.sleep(350);
                    if(!"".equals(get("FloatingIsland",service,"pendingSpeech")))failed++;
                    android.util.Log.i("SIAMQA","TTS ready="+get("FloatingIsland",service,"ready"));
                }
                if(result.contains("ERROR")||result.contains("sin verificar")||!a.isDestroyed()||!pill.isShown())failed++;
                android.util.Log.i("SIAMQA",id+" "+result+" "+js("Array.from(document.querySelectorAll('.pocket main input,.pocket main textarea,.pocket main select,.pocket main button')).filter(x=>x.offsetWidth).map(x=>x.placeholder||x.innerText||x.type).join('|').slice(0,130)+' / '+document.querySelector('.pocket main').innerText.slice(0,110)"));
                Bundle progress=new Bundle();progress.putString("widget",id+" "+result);sendStatus(1,progress);
            }
            for(String[] target:new String[][]{{"terminal","terminal"},{"spaces","workspaces"},{"agents","molly"},{"tools","media"},{"services","services"},{"tabs",""}}){
                String key=target[0];
                js("pick(Array.from(document.querySelector('.pocket select').options).findIndex(o=>o.value==='"+key+"'))");
                waitFor("document.querySelector('.pocket main .studio-body button,.pocket main .dashboard-tools button,.pocket main .connected-widget button')");
                ActivityMonitor m=addMonitor(pkg+".MainActivity",null,false);
                js("document.querySelector('.pocket main .studio-body button,.pocket main .dashboard-tools button,.pocket main .connected-widget button').click()");
                Activity restored=waitForMonitorWithTimeout(m,8000);
                if(restored==null)throw new Exception("Restore "+key);
                waitForIdleSync();
                Thread.sleep(1100);
                String name=js("document.querySelector('[role=dialog]')?.getAttribute('aria-label')||''");
                android.util.Log.i("SIAMQA","RESTORE "+key+" "+name);
                if(!name.equals("\""+target[1]+"\""))failed++;
                runOnMainSync(restored::finishAndRemoveTask);
                waitClosed(restored,key);
                toggle();waitFor("document.querySelector('.pocket select')");
            }

            for(String key:new String[]{"trending","local"}){
                js("pick(Array.from(document.querySelector('.pocket select').options).findIndex(o=>o.value==='"+key+"'))");
                waitFor("document.querySelector('.pocket main .studio-body button')");
                if(key.equals("local")){
                    js("window.testCard('local');true");
                    waitFor("document.querySelector('.pocket main .studio-body button:not(:disabled)')");
                }
                ActivityMonitor m=addMonitor(pkg+".MainActivity",null,false);
                ActivityMonitor browser=addMonitor(pkg+".BrowserActivity",new ActivityResult(Activity.RESULT_CANCELED,null),true);
                js("document.querySelector('.pocket main .studio-body button').click()");
                Activity restored=waitForMonitorWithTimeout(m,8000);
                if(restored==null)throw new Exception("Restore "+key);
                for(int n=0;n<60&&browser.getHits()==0;n++)Thread.sleep(100);
                waitForIdleSync();
                android.util.Log.i("SIAMQA","INTENT "+key+" "+browser.getHits());
                if(browser.getHits()!=1)failed++;
                removeMonitor(browser);
                runOnMainSync(restored::finishAndRemoveTask);
                waitClosed(restored,key);
                toggle();waitFor("document.querySelector('.pocket select')");
            }
            js("pick(Array.from(document.querySelector('.pocket select').options).findIndex(o=>o.value==='transfers'))");
            waitFor("document.querySelector('.pocket main .studio-body button')");
            js("document.querySelector('.pocket main .studio-body button').click()");
            Thread.sleep(2200);
            android.view.accessibility.AccessibilityNodeInfo downloads=getUiAutomation().getRootInActiveWindow();
            String source=downloads==null?"":String.valueOf(downloads.getPackageName());
            android.util.Log.i("SIAMQA","DOWNLOADS "+source);
            if(!source.contains("documentsui")&&!source.contains("downloads"))failed++;
            if(failed>0)throw new Exception("Failures "+failed);
            out.putString("result","PASS 80");
            finish(Activity.RESULT_OK,out);
        }catch(Throwable e){out.putString("error",android.util.Log.getStackTraceString(e));finish(Activity.RESULT_CANCELED,out);}
    }
}