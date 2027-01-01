package org.devsquadpy.siam;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.util.Collections;

public class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    WebView home;
 FrameLayout root;
 boolean isPrivate(){return privateOpen;}
    WebMessagePort nativePort;
    private ValueCallback<Uri[]> selectedFile;
    private boolean pageOpen;
    private boolean privateOpen;
    private String pendingSave;
    private android.speech.tts.TextToSpeech voice;
    private String speech;
    private void speak(String text){
        speech=text;
        if(voice!=null){voice.stop();if(!text.isEmpty())voice.speak(text,0,null,"studio");return;}
        if(!text.isEmpty())voice=new android.speech.tts.TextToSpeech(this,status->{
            if(status==0&&voice!=null&&!speech.isEmpty())voice.speak(speech,0,null,"studio");
        });
    }
    private Intent overlay;
    StudioHost studio;
    private void activateIsland(){
        if(overlay==null)return;
        try {
            if(android.provider.Settings.canDrawOverlays(this)){startForegroundService(overlay);Toast.makeText(this,"Isla activa al salir de Siam",Toast.LENGTH_SHORT).show();}
            else Toast.makeText(this,"Activa Mostrar sobre otras apps para usar la isla",Toast.LENGTH_LONG).show();
        } catch(RuntimeException e){Toast.makeText(this,"No se pudo iniciar la isla",Toast.LENGTH_SHORT).show();}
        overlay=null;
    }
    private void openIntegration(String id) throws Exception {
        org.json.JSONArray items;
        try(java.io.InputStream input=getAssets().open("integrations.json");java.io.ByteArrayOutputStream bytes=new java.io.ByteArrayOutputStream()) {byte[] buffer=new byte[4096];int read;while((read=input.read(buffer))!=-1){bytes.write(buffer,0,read);if(bytes.size()>65536)throw new java.io.IOException("Catalog too large");}items=new org.json.JSONArray(new String(bytes.toByteArray(),java.nio.charset.StandardCharsets.UTF_8));}
        for(int i=0;i<items.length();i++) {
            JSONObject item=items.getJSONObject(i);
            if(!id.equals(item.optString("id"))||!"app".equals(item.optString("kind")))continue;
            Intent installed=null;
            if(!item.optString("androidPackage").isEmpty())installed=getPackageManager().getLaunchIntentForPackage(item.getString("androidPackage"));
            if(installed!=null)startActivity(installed);
            else if(SafeUrl.web(item.optString("url"))&&item.getString("url").startsWith("https://"))startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(item.getString("url"))));
            return;
        }
        throw new Exception("Unknown integration");
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        new Thread(()->PrivateSessionFiles.cleanup(getDataDir(),getCacheDir())).start();
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(17,19,27));
        root.setOnApplyWindowInsetsListener((view,insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets;
        });

 boolean resumed=FloatingIsland.claim(this);
 if(!resumed){
 studio=new StudioHost();
 home=new WebView(new android.content.MutableContextWrapper(this));
 }

        root.addView(home, new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        home.setBackgroundColor(Color.rgb(17,19,27));
        WebSettings settings = home.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(true);
        home.setWebViewClient(new AssetClient(getApplicationContext()) {
            @Override public void onPageFinished(WebView view, String url) {
                if (!url.equals(ORIGIN + "/index.html?siam-android=1")) return;
                if (nativePort != null) nativePort.close();
                WebMessagePort[] ports = home.createWebMessageChannel();
                nativePort = ports[0];
                bindPort();
                home.postWebMessage(new WebMessage("siam-native-port", new WebMessagePort[]{ports[1]}), Uri.parse(ORIGIN));
            }
        });
        home.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) { request.deny(); }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (selectedFile != null) selectedFile.onReceiveValue(null);
                selectedFile = callback;
                Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                picker.addCategory(Intent.CATEGORY_OPENABLE);
                picker.setType("*/*");
                picker.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try { startActivityForResult(picker, 20); return true; }
                catch (Exception error) { selectedFile.onReceiveValue(null); selectedFile=null; return false; }
            }
        });
        if(resumed){bindPort();FloatingIsland.restored(nativePort);}else home.loadUrl(ORIGIN + "/index.html?siam-android=1");
    }
    static class AssetClient extends WebViewClient{
 private final android.content.Context context;
 AssetClient(android.content.Context context){this.context=context;}
             @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!"https".equals(uri.getScheme()) || !"appassets.androidplatform.net".equals(uri.getHost()) || !"GET".equals(request.getMethod())) return missing();
                String asset = SafeUrl.asset(uri.getPath());
                if (asset == null) return missing();
                String path = uri.getPath();
                String mime = path.endsWith(".js") ? "application/javascript" : path.endsWith(".css") ? "text/css" : path.endsWith(".html") || "/".equals(path) ? "text/html" : MimeTypeMap.getSingleton().getMimeTypeFromExtension(MimeTypeMap.getFileExtensionFromUrl(path));
                try {
                    WebResourceResponse response = new WebResourceResponse(mime == null ? "application/octet-stream" : mime, "UTF-8", context.getAssets().open(asset));
                    response.setResponseHeaders(Collections.singletonMap("X-Content-Type-Options", "nosniff"));
                    return response;
                } catch (Exception error) { return missing(); }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().startsWith(ORIGIN + "/");
            }

 }
 private void bindPort(){
 nativePort.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                    @Override public void onMessage(WebMessagePort port, WebMessage message) {
                        if (message.getData() == null || message.getData().length() > 10700000) return;
                        try {
                            JSONObject data = new JSONObject(message.getData());
                            if("studio".equals(data.optString("action"))){
                                if(!privateOpen && port==nativePort && (!pageOpen||FloatingIsland.using(home))){if(FloatingIsland.control(data,port))return;
                                    if("speak".equals(data.optString("kind"))&&hasWindowFocus()&&data.optString("value").length()<=2000){
                                        speak(data.optString("value"));
                                        port.postMessage(new WebMessage(new JSONObject().put("type","studio").put("request",data.getInt("request")).put("value",true).toString()));
                                    }else if(("vpn-status".equals(data.optString("kind"))||"vpn-settings".equals(data.optString("kind")))&&hasWindowFocus()&&!pageOpen){
                                        android.net.ConnectivityManager cm=getSystemService(android.net.ConnectivityManager.class);
                                        android.net.NetworkCapabilities caps=cm.getNetworkCapabilities(cm.getActiveNetwork());
                                        boolean vpn=caps!=null&&caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_VPN);
                                        port.postMessage(new WebMessage(new JSONObject().put("type","studio").put("request",data.getInt("request")).put("value",vpn).toString()));
                                        if("vpn-settings".equals(data.optString("kind"))){
                                            try{startActivity(new Intent(android.provider.Settings.ACTION_VPN_SETTINGS));}
                                            catch(android.content.ActivityNotFoundException err){startActivity(new Intent(android.provider.Settings.ACTION_WIRELESS_SETTINGS));}
                                        }
                                    }else if("downloads".equals(data.optString("kind"))&&hasWindowFocus()){
                                        port.postMessage(new WebMessage(new JSONObject().put("type","studio").put("request",data.getInt("request")).put("value",true).toString()));
                                        startActivity(new Intent(android.app.DownloadManager.ACTION_VIEW_DOWNLOADS));
                                    }else studio.dispatch(home,port,data);
                                }
                                return;
                            }
                            if("overlay".equals(data.optString("action"))){
                                if(!hasWindowFocus()||pageOpen||privateOpen)return;
                                Intent service=new Intent(MainActivity.this,FloatingIsland.class);
                                if(!data.optBoolean("enabled")){stopService(service);return;}
                                overlay=service.putExtra("shape",data.optString("shape"))
                                    .putExtra("side",data.optBoolean("side")).putExtra("mini",data.optBoolean("mini"))
                                    .putExtra("bottom",data.optBoolean("bottom")).putExtra("motion",data.optBoolean("motion"));
                                if(!android.provider.Settings.canDrawOverlays(MainActivity.this))
                                    startActivityForResult(new Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION,Uri.parse("package:"+getPackageName())),83);
                                else activateIsland();
                                return;
                            }
                            if("island-window".equals(data.optString("action"))){
                                if(hasWindowFocus()&&!pageOpen)startActivity(new Intent(MainActivity.this,IslandActivity.class));
                                return;
                            }
                            if("integration".equals(data.optString("action"))) {openIntegration(data.optString("id"));return;}
                            if("save-file".equals(data.optString("action"))) {
                                String kind=data.optString("kind"),text=data.optString("text");
                                if(pendingSave!=null||text.length()>8100000||!("calendar".equals(kind)||"transfer".equals(kind)))return;
                                pendingSave=text;
                                Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT);save.addCategory(Intent.CATEGORY_OPENABLE);
                                save.setType("calendar".equals(kind)?"text/calendar":"application/json");save.putExtra(Intent.EXTRA_TITLE,"calendar".equals(kind)?"siam-calendario.ics":"siam-transferencia.siam");
                                try {startActivityForResult(save,21);}catch(Exception unavailable){pendingSave=null;throw unavailable;}return;
                            }
                            Object art = data.remove("islandImage");
                            if(data.toString().length()>16384)return;
                            if (!"open".equals(data.optString("action")) || !SafeUrl.web(data.optString("url")) || pageOpen) return;
                            pageOpen = true;
                            privateOpen=data.optBoolean("private");
                            Intent intent = new Intent(MainActivity.this, privateOpen ? PrivateBrowserActivity.class : BrowserActivity.class);
                            intent.putExtra("url",data.getString("url"));
                            intent.putExtra("bottom",data.optBoolean("bottom"));
                            intent.putExtra("floating",data.optBoolean("floating"));
                            intent.putExtra("presentation",data.optString("presentation"));
                            intent.putExtra("activityPlacement",privateOpen?"off":data.optString("activityPlacement"));
                            if (!privateOpen && art instanceof String && ((String)art).length() <= 10666700)
                                ActivityDock.artwork = (String)art;
                            for(String field:new String[]{"notchShape","notchSize","notchContent","notchWidgets"})intent.putExtra(field,data.optString(field,""));
                            intent.putExtra("islandFinish",data.optString("islandFinish"));
                            intent.putExtra("islandTypeface",data.optString("islandTypeface"));
                            intent.putExtra("activityMotion",data.optBoolean("activityMotion"));
                            intent.putExtra("focusDeadline",privateOpen?0:data.optLong("focusDeadline"));
                            intent.putExtra("background",data.optString("background"));
                            intent.putExtra("foreground",data.optString("foreground"));
                            intent.putExtra("trackTime",!privateOpen&&data.optBoolean("trackTime",false));intent.putExtra("blockDomains",data.optBoolean("blockDomains",true));
                            String styles=data.optString("readingStyles","[]");
                            if(!privateOpen&&styles.length()<=64000)intent.putExtra("readingStyles",styles);
                            String template=data.optString("searchTemplate","");
                            if(template.length()<2000&&template.startsWith("https://")&&template.contains("{searchTerms}")&&SafeUrl.web(template.replace("{searchTerms}","test")))intent.putExtra("searchTemplate",template);
                            startActivityForResult(intent, 10);
                        } catch (Exception error) { ActivityDock.artwork=null; pageOpen=false; Toast.makeText(MainActivity.this,"No se pudo abrir la página",Toast.LENGTH_SHORT).show(); }
                    }
                }, new Handler(Looper.getMainLooper()));

 }
 private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data); if(request==83){activateIsland();return;}
        if(request==21) {
            final String text=pendingSave;pendingSave=null;
            if(result==RESULT_OK&&text!=null&&data!=null&&data.getData()!=null&&"content".equals(data.getData().getScheme())) {
                final Uri target=data.getData();new Thread(()->{
                    boolean ok=false;
                    try(java.io.OutputStream output=getContentResolver().openOutputStream(target,"wt")){if(output==null)throw new java.io.IOException();output.write(text.getBytes(java.nio.charset.StandardCharsets.UTF_8));ok=true;}
                    catch(Exception failure){}
                    final boolean saved=ok;runOnUiThread(()->Toast.makeText(this,saved?"Archivo guardado":"No se pudo guardar el archivo",Toast.LENGTH_SHORT).show());
                }).start();
            }
            return;
        }
        if(request == 20 && selectedFile != null) {
            selectedFile.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[]{data.getData()} : null);
            selectedFile=null;
        }
        if(request == 10) {
            ActivityDock.artwork=null; pageOpen=false;
            boolean wasPrivate=privateOpen;privateOpen=false;
            new Handler(Looper.getMainLooper()).postDelayed(()->new Thread(()->PrivateSessionFiles.cleanup(getDataDir(),getCacheDir())).start(),700);
            if(nativePort == null) return;
            try {
                JSONObject response = new JSONObject();
                boolean bookmark = !wasPrivate && result == RESULT_OK && data != null && "bookmark".equals(data.getStringExtra("action")) && SafeUrl.web(data.getStringExtra("url"));
                String action=data==null?"home":data.getStringExtra("action");
                boolean dockAction=!wasPrivate && ("activity-ai".equals(action)||"activity-focus".equals(action));
                response.put("type", bookmark ? "bookmark" : ("tabs".equals(action)||"new-tab".equals(action)||dockAction?action:"home"));
                response.put("privateClosed",wasPrivate);
                if(!wasPrivate && data!=null && SafeUrl.web(data.getStringExtra("url"))) { response.put("blocked",data.getIntExtra("blocked",0));response.put("visits",new JSONObject(data.getStringExtra("visits")==null?"{}":data.getStringExtra("visits")));response.put("url",data.getStringExtra("url")); response.put("title",data.getStringExtra("title")); }
                nativePort.postMessage(new WebMessage(response.toString()));
            } catch(Exception error) { Toast.makeText(this,"Vuelve al inicio para continuar",Toast.LENGTH_SHORT).show(); }
        }
    }
    @Override protected void onDestroy() {
        if(selectedFile != null) selectedFile.onReceiveValue(null);
        if(voice!=null){voice.shutdown();voice=null;}
 if(!FloatingIsland.retain(this)){
 if(nativePort!=null)nativePort.close();
 studio.close();if(home!=null)home.destroy();
 }
        super.onDestroy();
    }

    @Override protected void onStart(){super.onStart();FloatingIsland.foreground(true);}
    @Override protected void onStop(){FloatingIsland.foreground(false);super.onStop();}
}
