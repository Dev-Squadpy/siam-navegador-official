package org.devsquadpy.siam;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Bundle;
import android.os.Environment;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.webkit.*;
import android.widget.*;
import java.net.URLEncoder;

public class BrowserActivity extends Activity {
    protected boolean privateSession() { return false; }
    protected boolean prepareSession() { return true; }
    private WebView page;
    private TabLyrics tabLyrics;
    private boolean resumed;
    private DomainFilter domainFilter;
    private volatile boolean blockDomains;
    private final java.util.concurrent.atomic.AtomicInteger blocked=new java.util.concurrent.atomic.AtomicInteger();
    private volatile java.util.Set<String> extensionHosts=java.util.Collections.emptySet();
    private void loadFilters() {
        if(privateSession())return;
        String data=getIntent().getStringExtra("readingStyles");
        if(data==null||data.length()>64000)return;
        try{
            java.util.Set<String> hosts=new java.util.HashSet<>();
            org.json.JSONArray items=new org.json.JSONArray(data);
            for(int i=0;i<Math.min(4,items.length());i++){
                org.json.JSONObject item=items.getJSONObject(i);
                if(!"block".equals(item.optString("type"))||item.optBoolean("disabled"))continue;
                org.json.JSONArray sites=item.getJSONArray("sites");
                for(int n=0;n<Math.min(128,sites.length());n++){
                    String host=sites.getString(n);
                    if(host.length()<=253&&host.matches("([a-z0-9-]+[.])+[a-z]{2,63}")) hosts.add(host);
                }
            }
            extensionHosts=java.util.Collections.unmodifiableSet(hosts);
        }catch(org.json.JSONException ignored){}
    }
    private WebResourceResponse filterRequest(WebResourceRequest request) {
        Uri uri=request.getUrl();
        boolean reject=!request.isForMainFrame()&&!extensionHosts.isEmpty()&&
            ("https".equals(uri.getScheme())||"http".equals(uri.getScheme()))&&
            ExtensionDomains.matches(extensionHosts,uri.getHost());
        if(!reject&&(!blockDomains||domainFilter==null||!domainFilter.blocks(uri.toString())))return null;
        blocked.incrementAndGet();
        return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",java.util.Collections.emptyMap(),new java.io.ByteArrayInputStream(new byte[0]));
    }
    private void applyReadingStyle(WebView view,String url){
        if(privateSession()||url==null||!url.equals(view.getUrl())||!url.startsWith("https://"))return;
        try{
            java.net.URI uri=new java.net.URI(url);
            if(uri.getHost()==null||(uri.getPort()!=-1&&uri.getPort()!=443))return;
            String data=getIntent().getStringExtra("readingStyles");
            if(data==null||data.equals("[]"))return;
            org.json.JSONArray styles=new org.json.JSONArray(data);
            StringBuilder css=new StringBuilder();
            for(int i=0;i<Math.min(4,styles.length());i++){
                org.json.JSONObject item=styles.getJSONObject(i);
                if(item.optBoolean("disabled")||item.has("type")) continue;
                org.json.JSONArray sites=item.getJSONArray("sites");
                for(int n=0;n<sites.length();n++)if(uri.getHost().equalsIgnoreCase(sites.getString(n))){
                    String value=item.getString("css");
                    if(value.length()<=12000&&value.matches("[a-zA-Z0-9_.,# >%:;!{}-]+"))css.append(value);
                    break;
                }
            }
            if(css.length()==0)return;
            String origin=org.json.JSONObject.quote("https://"+uri.getHost().toLowerCase(java.util.Locale.ROOT));
            view.evaluateJavascript("(()=>{if(location.origin!=="+origin+"||!document.head||document.querySelector('style[data-siam-reader]'))return;const el=document.createElement('style');el.dataset.siamReader='';el.textContent="+org.json.JSONObject.quote(css.toString())+";document.head.append(el)})()",null);
        }catch(Exception ignored){}
    }
    private EditText address;
    private boolean desktopMode;
    private String mobileAgent;
    private Button shortcut;
    private final String[] choices={"Pestañas","Recargar","Inicio","Vista de escritorio","Tamaño del texto","VPN","Bloqueo de dominios"};
    private final String[] symbols={"▢","↻","⌂","▣","Aa","VPN","◈"};
    private int shortcutId=0;
    private void setShortcut(int id){
        shortcutId=id<0||id>=choices.length?0:id;
        shortcut.setText(symbols[shortcutId]);shortcut.setTextSize(shortcutId==5?12:19);
        shortcut.setContentDescription(choices[shortcutId]+". Mantén pulsado para cambiar");
    }
    private void customize(){
        new AlertDialog.Builder(this).setTitle("Botón junto a la dirección")
            .setSingleChoiceItems(choices,shortcutId,(d,i)->{
                setShortcut(i);
                if(!privateSession())getSharedPreferences("siam-toolbar",MODE_PRIVATE).edit().putInt("shortcut",i).apply();
                d.dismiss();
            }).setNegativeButton("Cancelar",null).show();
    }
    private void quickAction(int id) {
        switch(id) {
            case 0:returnHome("tabs");break;
            case 1:page.reload();break;
            case 2:returnHome("home");break;
            case 3:
                desktopMode=!desktopMode;
                page.getSettings().setUseWideViewPort(desktopMode);
                page.getSettings().setLoadWithOverviewMode(desktopMode);
                page.getSettings().setUserAgentString(desktopMode?mobileAgent.replaceFirst("\\(Linux;[^)]*\\)","(X11; Linux x86_64)").replace(" Mobile "," "):mobileAgent);
                Toast.makeText(this,desktopMode?"Vista de escritorio":"Vista móvil",Toast.LENGTH_SHORT).show();
                page.reload();break;
            case 4:
                new AlertDialog.Builder(this).setTitle("Tamaño del texto")
                    .setItems(new String[]{"85 %","100 %","115 %","130 %","150 %"},(d,i)->{
                        int size=new int[]{85,100,115,130,150}[i];
                        page.getSettings().setTextZoom(size);
                        if(!privateSession())getSharedPreferences("siam-toolbar",MODE_PRIVATE).edit().putInt("zoom",size).apply();
                    }).show();break;
            case 5:networkPanel();break;
            case 6:shieldPanel();break;
        }
    }
    private void networkPanel(){
        android.net.ConnectivityManager cm=getSystemService(android.net.ConnectivityManager.class);
        android.net.NetworkCapabilities cap=cm.getNetworkCapabilities(cm.getActiveNetwork());
        boolean vpn=cap!=null&&cap.hasTransport(android.net.NetworkCapabilities.TRANSPORT_VPN);
        new AlertDialog.Builder(this).setTitle("VPN de Android")
          .setMessage((vpn?"Android indica una VPN activa en esta red.":"Android no informa de una VPN activa.")+" Elige el proveedor y controla la conexión en los ajustes del sistema. Siam no comprueba la salida del túnel.")
          .setPositiveButton("Ajustes de VPN",(d,i)->{
            try{startActivity(new Intent(android.provider.Settings.ACTION_VPN_SETTINGS));}
            catch(android.content.ActivityNotFoundException err){startActivity(new Intent(android.provider.Settings.ACTION_WIRELESS_SETTINGS));}
          }).setNegativeButton("Cerrar",null).show();
    }
    private void shieldPanel(){
        new AlertDialog.Builder(this).setTitle("Bloqueo de dominios")
          .setMessage((blockDomains?"Activo":"Desactivado")+" · "+blocked.get()+" solicitudes bloqueadas en esta sesión.\nDominios de extensiones independientes: "+extensionHosts.size()+".\n"+(domainFilter==null?"Lista no disponible.":domainFilter.count()+" reglas locales.")+"\nCookies de terceros y ventanas emergentes bloqueadas.")
          .setNegativeButton("Cerrar",null).setPositiveButton(blockDomains?"Desactivar":"Activar",(a,b)->{if(domainFilter!=null){blockDomains=!blockDomains;page.reload();}}).show();
    }
    private int foreground;
    private int background;
    private Button back;
    private Button forward;
    private ProgressBar progress;
    private ActivityDock activityDock, secondaryDock;
    private void updateNavigation(){if(page==null)return;if(resumed)track(true);back.setEnabled(true);back.setContentDescription(page.canGoBack()?"Atrás":"Volver al inicio");forward.setEnabled(page.canGoForward());forward.setAlpha(page.canGoForward()?1f:0.35f);}
    @Override public boolean onKeyShortcut(int key, android.view.KeyEvent event) {
        if(page==null || event.getRepeatCount()!=0)return super.onKeyShortcut(key,event);
        if(event.hasModifiers(android.view.KeyEvent.META_CTRL_ON)){
            switch(key){
                case android.view.KeyEvent.KEYCODE_L:
                    collapseDocks();address.requestFocus();address.selectAll();return true;
                case android.view.KeyEvent.KEYCODE_R:page.reload();return true;
                case android.view.KeyEvent.KEYCODE_T:returnHome(privateSession()?"home":"new-tab");return true;
                case android.view.KeyEvent.KEYCODE_W:returnHome("home");return true;
                case android.view.KeyEvent.KEYCODE_TAB:returnHome("tabs");return true;
                case android.view.KeyEvent.KEYCODE_D:if(!privateSession())returnHome("bookmark");return true;
                case android.view.KeyEvent.KEYCODE_EQUALS:page.zoomIn();return true;
                case android.view.KeyEvent.KEYCODE_MINUS:page.zoomOut();return true;
            }
        }
        if(event.hasModifiers(android.view.KeyEvent.META_ALT_ON)){
            if(key==android.view.KeyEvent.KEYCODE_DPAD_LEFT){goBack();return true;}
            if(key==android.view.KeyEvent.KEYCODE_DPAD_RIGHT){if(page.canGoForward())page.goForward();return true;}
        }
        return super.onKeyShortcut(key,event);
    }
    private void goBack(){if(collapseDocks())return;if(page!=null && page.canGoBack())page.goBack();else returnHome("home");}
    private long since;
    private String activeHost="";
    private final java.util.LinkedHashMap<String,Long> visits=new java.util.LinkedHashMap<>();
    private void track(boolean active){
        if(privateSession()||!getIntent().getBooleanExtra("trackTime",false))return;
        long now=android.os.SystemClock.elapsedRealtime();
        if(since>0&&!activeHost.isEmpty()){
            if(visits.size()>=100&&!visits.containsKey(activeHost))visits.remove(visits.keySet().iterator().next());
            visits.put(activeHost,visits.getOrDefault(activeHost,0L)+(now-since));
        }
        String host=active&&page!=null&&SafeUrl.web(page.getUrl())?android.net.Uri.parse(page.getUrl()).getHost():null;
        activeHost=host==null?"":host;
        since=active?now:0;
    }
    private void returnHome(String action){Intent result=new Intent();result.putExtra("action",action);if(!privateSession()&&page!=null&&SafeUrl.web(page.getUrl())){track(false);result.putExtra("visits",new org.json.JSONObject(visits).toString());result.putExtra("blocked",blocked.get());result.putExtra("url",page.getUrl());String title=page.getTitle();result.putExtra("title",title==null?"":title.substring(0,Math.min(title.length(),200)));}setResult(RESULT_OK,result);finish();}
    private int dp(int value) { return (int)(value * getResources().getDisplayMetrics().density + 0.5f); }
    private int color(String value, int fallback) {
        return value != null && value.matches("#[a-fA-F0-9]{6}") ? Color.parseColor(value) : fallback;
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if(!prepareSession()) { finish();return; }
        String url = getIntent().getStringExtra("url");
        if (!SafeUrl.web(url)) { finish(); return; }
        background = color(getIntent().getStringExtra("background"), Color.rgb(17,19,27));
        foreground = color(getIntent().getStringExtra("foreground"), Color.WHITE);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(background);
        root.setOnApplyWindowInsetsListener((view,insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets;
        });
        LinearLayout toolbar = new LinearLayout(this);
        toolbar.setGravity(android.view.Gravity.CENTER_VERTICAL);
        GradientDrawable surface = new GradientDrawable();
        surface.setColor(background);
        boolean floating = getIntent().getBooleanExtra("floating",false);
        boolean island="notch".equals(getIntent().getStringExtra("presentation"));
        surface.setCornerRadius(floating ? dp(26) : 0);
        if(island) surface.setCornerRadii(new float[]{0,0,0,0,dp(26),dp(26),dp(26),dp(26)});
        toolbar.setBackground(surface);toolbar.setPadding(dp(5),0,dp(5),0);toolbar.setElevation(dp(5));
        back = button("‹", "Atrás", this::goBack);
        forward = button("→", "Adelante", () -> { if(page.canGoForward()) page.goForward(); });
        toolbar.addView(back);
        forward.setEnabled(false);
        address = new EditText(this);
        address.setTextColor(foreground);
        address.setHintTextColor(foreground);
        address.setSingleLine(true);
        address.setTextSize(14);address.setTypeface(android.graphics.Typeface.create("sans-serif",0));
        address.setHint("Buscar o escribir una dirección");
        address.setPadding(dp(12),0,dp(6),0);
        GradientDrawable field=new GradientDrawable();field.setColor((foreground&0x00ffffff)|0x11000000);field.setStroke(dp(1),foreground & 0x40ffffff);field.setCornerRadius(dp(24));address.setBackground(field);
        address.setSelectAllOnFocus(true);
        address.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);
        address.setImeOptions(EditorInfo.IME_ACTION_GO);
        address.setContentDescription("Buscar o escribir una dirección");
        address.setOnFocusChangeListener((v, focused)->{if(focused)collapseDocks();});
        address.setOnEditorActionListener((view,action,event) -> {
            if(action == EditorInfo.IME_ACTION_GO) {
                navigate(address.getText().toString());
                ((InputMethodManager)getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(address.getWindowToken(),0);
                page.requestFocus();
                return true;
            }
            return false;
        });
        toolbar.addView(address,new LinearLayout.LayoutParams(0,dp(46),1));
        shortcut=button("▢","Pestañas",()->quickAction(shortcutId));
        setShortcut(privateSession()?0:getSharedPreferences("siam-toolbar",MODE_PRIVATE).getInt("shortcut",0));
        shortcut.setOnLongClickListener(v->{customize();return true;});
        toolbar.addView(shortcut);
        Button menuButton=button("⋯","Menú",this::menu);
        menuButton.setOnLongClickListener(v->{customize();return true;});
        toolbar.addView(menuButton);
        // Swipes start on the navigation control, never on page content or selected text.
        back.setOnTouchListener(new android.view.View.OnTouchListener(){
            float x,y; boolean tracking;
            public boolean onTouch(android.view.View v,android.view.MotionEvent ev){
                switch(ev.getActionMasked()){
                    case 0:x=ev.getRawX();y=ev.getRawY();tracking=true;break;
                    case 3:tracking=false;break;
                    case 1:
                        if(!tracking)return false;
                        tracking=false;
                        float dx=ev.getRawX()-x,dy=ev.getRawY()-y;
                        if(Math.max(Math.abs(dx),Math.abs(dy))>=dp(46)){
                            v.setPressed(false);
                            if(Math.abs(dy)>Math.abs(dx))returnHome("tabs");
                            else if(dx>0){if(page.canGoForward())page.goForward();}else goBack();
                            return true;
                        }
                }
                return false;
            }
        });
        loadFilters();
        blockDomains=getIntent().getBooleanExtra("blockDomains",true);
        try(java.io.InputStream rules=getAssets().open("adblock-domains.bin")) {domainFilter=DomainFilter.shared(rules);}
        catch(Exception failure){blockDomains=false;Toast.makeText(this,"El filtro de dominios no pudo cargarse",Toast.LENGTH_LONG).show();}
        page = new WebView(this);
        page.setScrollBarStyle(android.view.View.SCROLLBARS_INSIDE_OVERLAY);
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {return filterRequest(request);}
        });
        if(privateSession()) {
            page.setImportantForAutofill(android.view.View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
            TextView notice=new TextView(this);
            notice.setText("Sesión privada · Se elimina al cerrar");
            notice.setTextColor(Color.WHITE);notice.setBackgroundColor(Color.rgb(64,33,96));notice.setPadding(dp(16),dp(9),dp(16),dp(9));
            root.addView(notice,new LinearLayout.LayoutParams(-1,-2));
        }
        page.setBackgroundColor(background);
        WebSettings settings = page.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSafeBrowsingEnabled(true);
        settings.setGeolocationEnabled(false);
        mobileAgent=settings.getUserAgentString();
        if(!privateSession())settings.setTextZoom(getSharedPreferences("siam-toolbar",MODE_PRIVATE).getInt("zoom",100));
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(true);
        if(privateSession()) { settings.setCacheMode(WebSettings.LOAD_NO_CACHE);settings.setSaveFormData(false); }
        CookieManager.getInstance().setAcceptThirdPartyCookies(page,false);
        page.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request) {return filterRequest(request);}
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !SafeUrl.web(request.getUrl().toString());
            }
            @Override public void onPageStarted(WebView view, String current, android.graphics.Bitmap icon) {
                if(tabLyrics!=null)tabLyrics.stop();
                if(!SafeUrl.web(current)) { view.stopLoading(); return; }
                address.setText(current);
                updateNavigation();
            }
            @Override public void onPageFinished(WebView view, String current) {
                applyReadingStyle(view,current);
                if(resumed&&tabLyrics!=null)tabLyrics.start();
                if(SafeUrl.web(current)) address.setText(current);
                updateNavigation();
                if(!privateSession()) CookieManager.getInstance().flush();
            }
            @Override public void doUpdateVisitedHistory(WebView view,String current,boolean reload){updateNavigation();}
            @Override public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
                handler.cancel();
                Toast.makeText(BrowserActivity.this,"No se pudo verificar la conexión segura",Toast.LENGTH_LONG).show();
            }
        });
        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);progress.setMax(100);progress.setProgressTintList(android.content.res.ColorStateList.valueOf(foreground));
        page.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView view,int value){progress.setProgress(value);progress.setVisibility(value<100?android.view.View.VISIBLE:android.view.View.INVISIBLE);if(activityDock!=null)activityDock.setPageProgress(value);if(secondaryDock!=null)secondaryDock.setPageProgress(value);}
            @Override public boolean onCreateWindow(WebView v,boolean dialog,boolean gesture,android.os.Message result) {
                // Do not create a child WebView or attach a privileged bridge.
                if(!gesture){blocked.incrementAndGet();return false;}
                WebView.HitTestResult hit=v.getHitTestResult();
                if(hit!=null && hit.getType()==WebView.HitTestResult.SRC_ANCHOR_TYPE && SafeUrl.web(hit.getExtra())) v.loadUrl(hit.getExtra());
                return false;
            }
            @Override public void onPermissionRequest(PermissionRequest request) { request.deny(); }
        });
        page.setDownloadListener((download,userAgent,disposition,mime,size)->{
            if(privateSession()) { Toast.makeText(this,"Las descargas están desactivadas en la sesión privada",Toast.LENGTH_SHORT).show();return; }
            if(!SafeUrl.web(download)) { Toast.makeText(this,"Esta descarga no es compatible",Toast.LENGTH_SHORT).show(); return; }
            String guess = URLUtil.guessFileName(download,disposition,mime).replaceAll("[^a-zA-Z0-9._-]","_");
            final String name = guess.isEmpty() || guess.startsWith(".") ? "descarga-siam" : guess.substring(0,Math.min(guess.length(),120));
            new AlertDialog.Builder(this).setTitle("Descargar archivo").setMessage(name+"\n"+Uri.parse(download).getHost())
                .setNegativeButton("Cancelar",null).setPositiveButton("Descargar",(dialog,which)->{
                    try {
                        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(download));
                        request.setTitle(name);
                        request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                        request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,name);
                        DownloadManager manager = (DownloadManager)getSystemService(DOWNLOAD_SERVICE);
                        long id = manager.enqueue(request);
                        if (activityDock != null) activityDock.track(manager, id);
                        Toast.makeText(this,"Descarga añadida",Toast.LENGTH_SHORT).show();
                    } catch(Exception error) { Toast.makeText(this,"No se pudo iniciar la descarga",Toast.LENGTH_LONG).show(); }
                }).show();
        });
        LinearLayout.LayoutParams controls = new LinearLayout.LayoutParams(-1,dp(56));
        if(floating) controls.setMargins(dp(8),island?0:dp(6),dp(8),dp(6));
        boolean bottom = getIntent().getBooleanExtra("bottom",false);
        String activityPlacement = getIntent().getStringExtra("activityPlacement");
        boolean sideDock="side".equals(activityPlacement);
        boolean lowerDock = "bottom".equals(activityPlacement);
        if (!privateSession() && ("top".equals(activityPlacement) || sideDock || lowerDock || "both".equals(activityPlacement))) {
            activityDock = new ActivityDock(this, getIntent().getStringExtra("islandFinish"),
                getIntent().getStringExtra("islandTypeface"),
                getIntent().getLongExtra("focusDeadline",0), getIntent().getBooleanExtra("activityMotion",false),
                () -> returnHome("activity-ai"), () -> returnHome("home"),
                () -> returnHome("tabs"), () -> returnHome("activity-focus"), page::reload);

        }
        if(!bottom) {root.addView(toolbar,controls);root.addView(progress,new LinearLayout.LayoutParams(-1,dp(2)));}
        android.widget.FrameLayout frame=new android.widget.FrameLayout(this);
        frame.addView(page,new android.widget.FrameLayout.LayoutParams(-1,-1));
        if(activityDock!=null){
            addActivityDock(frame,activityDock,sideDock,lowerDock);
            if("both".equals(activityPlacement)){
                secondaryDock=new ActivityDock(this,getIntent().getStringExtra("islandFinish"),
                    getIntent().getStringExtra("islandTypeface"),0,getIntent().getBooleanExtra("activityMotion",false),
                    ()->returnHome("activity-ai"),()->returnHome("home"),()->returnHome("tabs"),()->returnHome("activity-focus"),page::reload);
                addActivityDock(frame,secondaryDock,false,true);
            }
            if(activityDock.acceptsSongs())try{tabLyrics=new TabLyrics(page,activityDock,secondaryDock);}catch(java.io.IOException ignored){}
            page.setOnTouchListener((v,event)->{if(event.getActionMasked()==0)collapseDocks();return false;});
        }
        root.addView(frame,new LinearLayout.LayoutParams(-1,0,1));
        if(bottom) {root.addView(progress,new LinearLayout.LayoutParams(-1,dp(2)));root.addView(toolbar,controls);}

        setContentView(root);
        if(android.os.Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::goBack);
        if(!privateSession()&&!ContentScripts.attach(page,getIntent().getStringExtra("readingStyles")))
            Toast.makeText(this,"Scripts desactivados. Actualiza Android System WebView para usar el aislamiento.",Toast.LENGTH_LONG).show();
        page.loadUrl(url);
    }
    private boolean collapseDocks(){
        boolean a=activityDock!=null && activityDock.collapse();
        return (secondaryDock!=null && secondaryDock.collapse()) || a;
    }
    private void addActivityDock(android.widget.FrameLayout frame,ActivityDock dock,boolean side,boolean lower){
        boolean edge="edge".equals(getIntent().getStringExtra("notchShape"));
        int margin=edge?0:dp(6);
        int gravity=side?android.view.Gravity.END|android.view.Gravity.CENTER_VERTICAL:
            android.view.Gravity.CENTER_HORIZONTAL|(lower?android.view.Gravity.BOTTOM:android.view.Gravity.TOP);
        android.widget.FrameLayout.LayoutParams p=new android.widget.FrameLayout.LayoutParams(-2,-2,gravity);
        p.setMargins(margin,margin,margin,margin);
        dock.configure(getIntent(),side,lower,()->{
            ActivityDock other=dock==activityDock?secondaryDock:activityDock;
            if(other!=null)other.collapse();
        });
        frame.addView(dock,p);
    }
    @Override protected void onResume() {
        super.onResume();
        if(page!=null)page.onResume();
        resumed=true;track(true); if(tabLyrics!=null)tabLyrics.start();
        if (activityDock != null) activityDock.setForeground(true); if(secondaryDock!=null)secondaryDock.setForeground(true);
    }
    @Override protected void onPause() {
        resumed=false;track(false); if(tabLyrics!=null)tabLyrics.stop();
        if (activityDock != null) activityDock.setForeground(false); if(secondaryDock!=null)secondaryDock.setForeground(false);
        if(page!=null)page.onPause();
        super.onPause();
    }
    private Button button(String text, String label, Runnable action) {
        Button button = new Button(this);
        button.setText(text);
        button.setTextColor(foreground);
        button.setTextSize(20);
        button.setMinWidth(0);
        button.setMinimumWidth(0);
        button.setPadding(0,0,0,0);
        GradientDrawable chip=new GradientDrawable();chip.setColor((foreground&0x00ffffff)|0x13000000);chip.setCornerRadius(dp(22));button.setBackground(new android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(0x336a60cd),new android.graphics.drawable.InsetDrawable(chip,dp(3),dp(4),dp(3),dp(4)),null));
        button.setContentDescription(label);
        button.setLayoutParams(new LinearLayout.LayoutParams(dp(48),dp(52)));
        button.setOnClickListener(view -> action.run());
        return button;
    }
    private void navigate(String input) {
        String value = input.trim();
        if(value.isEmpty()) return;
        if(value.matches("(?i)^[a-z][a-z0-9+.-]*:.*") && !SafeUrl.web(value)) {
            Toast.makeText(this,"Solo se permiten direcciones HTTP y HTTPS",Toast.LENGTH_SHORT).show(); return;
        }
        if(!SafeUrl.web(value)) {
            if(value.matches("[a-zA-Z0-9.-]+\\.[a-zA-Z0-9.-]+[^\\s]*")) value="https://"+value;
            else try { String pattern=getIntent().getStringExtra("searchTemplate");value=(pattern==null?"https://duckduckgo.com/?q={searchTerms}":pattern).replace("{searchTerms}",URLEncoder.encode(value,"UTF-8").replace("+","%20")); } catch(Exception error) { return; }
        }
        if(SafeUrl.web(value)) page.loadUrl(value);
    }
    private void menu() {
        LinearLayout title=new LinearLayout(this);title.setOrientation(LinearLayout.VERTICAL);title.setPadding(dp(14),dp(14),dp(14),dp(6));
        TextView name=new TextView(this);name.setText(privateSession()?"Siam · Privado":"Siam");name.setTextColor(foreground);name.setTextSize(18);name.setPadding(dp(8),0,0,dp(8));title.addView(name);
        LinearLayout quick=new LinearLayout(this);quick.setGravity(android.view.Gravity.CENTER);
        final AlertDialog[] holder=new AlertDialog[1];
        Button previous=button("‹","Atrás",()->{holder[0].dismiss();goBack();});
        Button next=button("›","Adelante",()->{holder[0].dismiss();if(page.canGoForward())page.goForward();});next.setEnabled(page.canGoForward());next.setAlpha(page.canGoForward()?1f:0.35f);
        Button reload=button("↻","Recargar",()->{holder[0].dismiss();page.reload();});
        Button tabs=button("▢","Ver pestañas",()->{holder[0].dismiss();returnHome("tabs");});
        for(Button item:new Button[]{previous,next,reload,tabs}) quick.addView(item,new LinearLayout.LayoutParams(0,dp(48),1));
        title.addView(quick);
        LinearLayout row=new LinearLayout(this);
        String[] titles={"Aa",desktopMode?"Móvil":"Escritorio","VPN","Editar"};
        for(int i=0;i<4;i++){
            final int slot=i;
            Button tool=button(titles[i],i==3?"Editar barra":choices[new int[]{4,3,5}[i]],()->{
                holder[0].dismiss();
                if(slot==3)customize();else quickAction(new int[]{4,3,5}[slot]);
            });
            tool.setAllCaps(false);tool.setTextSize(i==0?16:12);tool.setSingleLine(true);
            row.addView(tool,new LinearLayout.LayoutParams(0,dp(48),1));
        }
        title.addView(row);
        TextView hint=new TextView(this);hint.setTextSize(12);hint.setTextColor(foreground);hint.setAlpha(.76f);hint.setPadding(dp(9),dp(7),0,0);
        hint.setText("Desliza ↑ o ↓ desde Atrás para ver las pestañas.");title.addView(hint);
        String[] items=privateSession()?new String[]{"Volver al inicio","Cerrar sesión privada","Compartir enlace","Bloqueo de dominios"}:new String[]{"Nueva pestaña","Inicio y personalización","Añadir marcador","Compartir enlace","Abrir con otra aplicación","Borrar cookies y caché","Bloqueo de dominios"};
        ArrayAdapter<String> adapter=new ArrayAdapter<String>(this,android.R.layout.simple_list_item_1,items) {
            @Override public android.view.View getView(int position,android.view.View convertView,android.view.ViewGroup parent){
                TextView row=(TextView)super.getView(position,convertView,parent);row.setTextColor(foreground);row.setTextSize(15);row.setTypeface(android.graphics.Typeface.create("sans-serif-medium",0));row.setCompoundDrawablePadding(dp(14));int[] glyphs=privateSession()?new int[]{android.R.drawable.ic_menu_revert,android.R.drawable.ic_menu_close_clear_cancel,android.R.drawable.ic_menu_share,android.R.drawable.ic_lock_lock}:new int[]{android.R.drawable.ic_input_add,android.R.drawable.ic_menu_preferences,android.R.drawable.btn_star_big_off,android.R.drawable.ic_menu_share,android.R.drawable.ic_menu_view,android.R.drawable.ic_menu_delete,android.R.drawable.ic_lock_lock};android.graphics.drawable.Drawable glyph=getDrawable(glyphs[position]).mutate();glyph.setTint(foreground);glyph.setBounds(0,0,dp(20),dp(20));row.setCompoundDrawables(glyph,null,null,null);row.setMinHeight(dp(48));row.setPadding(dp(20),dp(12),dp(20),dp(12));return row;
            }
        };
        AlertDialog dialog=new AlertDialog.Builder(this).setCustomTitle(title).setAdapter(adapter,(d,index)->{
            String chosen=items[index],current=page.getUrl();
            if("Nueva pestaña".equals(chosen)){returnHome("new-tab");return;}
            if("Inicio y personalización".equals(chosen)||"Volver al inicio".equals(chosen)||"Cerrar sesión privada".equals(chosen)){returnHome("home");return;}
            if("Bloqueo de dominios".equals(chosen)){
                new AlertDialog.Builder(this).setTitle("Bloqueo de dominios").setMessage((blockDomains?"Activo":"Desactivado")+" · "+blocked.get()+" solicitudes bloqueadas en esta sesión.\n"+(domainFilter==null?"Lista no disponible.":domainFilter.count()+" reglas locales.")+"\nSolo dentro de Siam; no sustituye una VPN.")
                .setNegativeButton("Cerrar",null).setPositiveButton(blockDomains?"Desactivar":"Activar",(a,b)->{if(domainFilter!=null){blockDomains=!blockDomains;page.reload();}}).show();return;
            }
            if("Borrar cookies y caché".equals(chosen)){
                new AlertDialog.Builder(this).setTitle("Borrar cookies y caché").setMessage("Se cerrarán las sesiones web. Se conservan ajustes y marcadores.").setNegativeButton("Cancelar",null).setPositiveButton("Borrar",(a,b)->{CookieManager.getInstance().removeAllCookies(done->CookieManager.getInstance().flush());page.clearCache(true);Toast.makeText(this,"Cookies y caché eliminadas",Toast.LENGTH_SHORT).show();}).show();return;
            }
            if(!SafeUrl.web(current))return;
            if("Añadir marcador".equals(chosen)){returnHome("bookmark");return;}
            if("Compartir enlace".equals(chosen)){Intent share=new Intent(Intent.ACTION_SEND);share.setType("text/plain");share.putExtra(Intent.EXTRA_TEXT,current);startActivity(Intent.createChooser(share,"Compartir enlace"));return;}
            if("Abrir con otra aplicación".equals(chosen))try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(current)));}catch(Exception error){Toast.makeText(this,"No hay una aplicación compatible",Toast.LENGTH_SHORT).show();}
        }).create();
        holder[0]=dialog;
        dialog.setOnShowListener(d->{GradientDrawable shape=new GradientDrawable();shape.setColor(background);shape.setCornerRadius(dp(28));dialog.getWindow().setBackgroundDrawable(shape);dialog.getListView().setDivider(null);dialog.getListView().setPadding(dp(6),0,dp(6),dp(12));android.view.WindowManager.LayoutParams layout=dialog.getWindow().getAttributes();layout.width=Math.min(getResources().getDisplayMetrics().widthPixels-dp(24),dp(380));layout.gravity=android.view.Gravity.BOTTOM|android.view.Gravity.CENTER_HORIZONTAL;layout.y=dp(12);dialog.getWindow().setAttributes(layout);});
        dialog.show();
    }
    @Override public void onBackPressed() {goBack();}
    @Override protected void onDestroy() {
        if(tabLyrics!=null)tabLyrics.close();
        if(page!=null) {
            page.stopLoading();
            if(privateSession()) {
                page.clearCache(true);page.clearHistory();
                WebStorage.getInstance().deleteAllData();
                CookieManager.getInstance().removeAllCookies(done->{});
            }
            page.destroy();
        }
        super.onDestroy();
    }

    @Override protected void onStart(){super.onStart();FloatingIsland.foreground(true);}
    @Override protected void onStop(){FloatingIsland.foreground(false);super.onStop();}
}
