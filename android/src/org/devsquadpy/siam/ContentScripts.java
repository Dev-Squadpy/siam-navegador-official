package org.devsquadpy.siam;

import android.webkit.WebView;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.HashSet;
import org.json.JSONArray;
import org.json.JSONObject;

final class ContentScripts {
    static boolean attach(WebView page, String json) {
        if(json==null || json.length()>64000) return true;
        try {
            JSONArray all=new JSONArray(json);
            for(int i=0;i<Math.min(all.length(),4);i++) {
                JSONObject item=all.getJSONObject(i);
                if(item.optBoolean("disabled") || !"script".equals(item.optString("type")))continue;
                if(!WebViewFeature.isFeatureSupported(WebViewFeature.JS_INJECTION_IN_FRAME_AND_WORLD))return false;
                JSONArray sites=item.getJSONArray("sites");
                String script=item.getString("script");
                if(script.length()>32000 || sites.length()<1 || sites.length()>12)return false;
                HashSet<String> origins=new HashSet<>();
                for(int j=0;j<sites.length();j++){
                    String host=sites.getString(j);
                    if(host.length()>253||!host.matches("(?:[a-z0-9-]{1,63}\\.)+[a-z]{2,63}"))return false;
                    origins.add("https://"+host);
                }
                // Provider enforces origin + world. No page bridge or page-world fallback.
                WebViewCompat.addJavaScriptOnEvent(page,
                    "if (window.top === window && location.protocol==='https:') {\n"+script+"\n}",
                    item.optBoolean("early") ? WebViewCompat.INJECTION_EVENT_DOCUMENT_START : WebViewCompat.INJECTION_EVENT_DOCUMENT_END,
                    origins,WebViewCompat.getExecutionWorld(page,"siam-extension-"+i));
            }
            return true;
        } catch(Exception | LinkageError unsupported) {
            android.util.Log.w("SIAMQA","Isolated world unavailable: "+unsupported.getClass().getSimpleName());
            return false;
        }
    }
}
