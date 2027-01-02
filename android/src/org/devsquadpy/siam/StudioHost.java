package org.devsquadpy.siam;

import android.webkit.*;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;

final class StudioHost {
    private final ThreadPoolExecutor pool=new ThreadPoolExecutor(2,2,20,TimeUnit.SECONDS,new ArrayBlockingQueue<>(8));
    private long stamp=android.os.SystemClock.elapsedRealtime(),cpu=android.os.Process.getElapsedCpuTime();
    void close(){pool.shutdownNow();}
    void dispatch(WebView home,WebMessagePort port,JSONObject input)throws Exception{
        String kind=input.getString("kind");
        int id=input.getInt("request");
        String value=input.optString("value"),model=input.optString("model");
        if(value.length()>12000 || id<=0)return;
        boolean hw=home.isHardwareAccelerated();
        pool.execute(()->{
            JSONObject reply=new JSONObject();
            try{
                reply.put("type","studio").put("request",id);
                try{reply.put("value",run(kind,value,model,hw));}
                catch(Exception e){
                    android.util.Log.w("SIAMQA","Widget request failed: "+e.getClass().getSimpleName());
                    reply.put("error",true);
                }
                new android.os.Handler(android.os.Looper.getMainLooper()).post(()->{try{port.postMessage(new WebMessage(reply.toString()));}catch(RuntimeException ignored){}});
            }catch(JSONException ignored){}
        });
    }
    private synchronized JSONObject stats(boolean hw)throws Exception{
        long now=android.os.SystemClock.elapsedRealtime(),usage=android.os.Process.getElapsedCpuTime();
        double pct=100.0*(usage-cpu)/Math.max(1,now-stamp)/Runtime.getRuntime().availableProcessors();
        stamp=now;cpu=usage;
        return new JSONObject().put("cpu",pct).put("ram",android.os.Debug.getPss()/1024)
            .put("gpu",hw?"Aceleración activa":"Por software").put("tabs",new JSONArray());
    }
    private Object run(String kind,String value,String model,boolean hw)throws Exception{
        if("studio-stats".equals(kind))return stats(hw);
        boolean generate="studio-ai".equals(kind);
        URL url;
        if("get".equals(kind)){
            URI u=new URI(value);
            if(!"https".equals(u.getScheme())||u.getRawUserInfo()!=null||u.getPort()!=-1||u.getHost()==null)throw new IOException();
            switch(u.getHost()){
                case "api.github.com":case "hn.algolia.com":case "api.open-meteo.com":case "geocoding-api.open-meteo.com":break;
                default:throw new IOException();
            }
            url=u.toURL();
        }else if(generate||"studio-models".equals(kind)){
            url=new URL("http://127.0.0.1:11434/api/"+(generate?"generate":"tags"));
        }else throw new IOException();
        // A stale keep-alive connection or transient DNS error should not lose a public GET.
        try { return query(kind,value,model,generate,url); }
        catch(SocketException | UnknownHostException failure) {
            if(!"get".equals(kind))throw failure;
            Thread.sleep(250);
            return query(kind,value,model,false,url);
        }
    }
    private Object query(String kind,String value,String model,boolean generate,URL url)throws Exception{
        HttpURLConnection c=(HttpURLConnection)url.openConnection();
        try{
            c.setConnectTimeout(5000);c.setReadTimeout(generate?85000:10000);
            c.setInstanceFollowRedirects(false);c.setUseCaches(false);
            c.setRequestProperty("User-Agent","Siam-Android/0.36");
            if(generate){
                if(!model.matches("[a-zA-Z0-9_./:-]{1,90}")||value.isEmpty())throw new IOException();
                c.setDoOutput(true);c.setRequestMethod("POST");c.setRequestProperty("Content-Type","application/json");
                byte[] body=new JSONObject().put("model",model).put("prompt",value).put("stream",false)
                    .put("options",new JSONObject().put("num_predict",768)).toString().getBytes(StandardCharsets.UTF_8);
                try(OutputStream out=c.getOutputStream()){out.write(body);}
            }
            int status=c.getResponseCode();
            if(status!=200){
                if("get".equals(kind))return new JSONObject().put("status",status).put("body","");
                throw new IOException();
            }
            ByteArrayOutputStream bytes=new ByteArrayOutputStream();
            try(InputStream in=c.getInputStream()){
                int n;byte[] buf=new byte[8192];
                while((n=in.read(buf))!=-1){if(bytes.size()+n>512000)throw new IOException();bytes.write(buf,0,n);}
            }
            String result=bytes.toString("UTF-8");
            if("get".equals(kind))return new JSONObject().put("status",status).put("body",result);
            JSONObject json=new JSONObject(result);
            if(generate)return new JSONObject().put("text",json.getString("response"))
                .put("tokens",json.optInt("prompt_eval_count")+json.optInt("eval_count"));
            JSONArray rows=json.getJSONArray("models"),models=new JSONArray();
            for(int i=0;i<Math.min(64,rows.length());i++){
                JSONObject row=rows.getJSONObject(i);
                models.put(new JSONObject().put("name",row.getString("name")).put("mb",row.optLong("size")/1048576));
            }
            return models;
        }finally{c.disconnect();}
    }
}
