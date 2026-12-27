package org.devsquadpy.siam;

import android.net.Uri;
import android.webkit.WebView;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.*;
import org.json.*;

// Owned by one non-private BrowserActivity. No JavaScript interface is installed.
final class TabLyrics {
    private final WebView page;
    private final ActivityDock first, second;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final String probe;
    private final TreeMap<Long,String> lines = new TreeMap<>();
    private Future<?> pending;
    private boolean active, automatic;
    private String key="", title="", artist="", message="";
    private int generation, revision;
    private long time;
    private final Runnable poll = this::read;
    private final Runnable lookup = this::search;

    TabLyrics(WebView page, ActivityDock first, ActivityDock second) throws IOException {
        this.page=page;
        this.first=first;
        this.second=second;
        try(InputStream in=page.getContext().getAssets().open("tab-track.js")){
            probe=readText(in);
        }
        automatic=page.getContext().getSharedPreferences("island",0).getBoolean("lyrics",true);
        first.setLyricsToggle(this::toggle);
        if(second!=null)second.setLyricsToggle(this::toggle);
    }

    private void toggle(){
        automatic=!automatic;
        page.getContext().getSharedPreferences("island",0).edit().putBoolean("lyrics",automatic).apply();
        reset();
        if(active)start();
    }
    void start(){
        active=true;
        generation++;
        page.removeCallbacks(poll);
        page.post(poll);
    }
    void stop(){
        active=false;
        generation++;
        page.removeCallbacks(poll);
        reset();
    }
    void close(){stop();executor.shutdownNow();}
    private void reset(){
        revision++;
        page.removeCallbacks(lookup);
        if(pending!=null)pending.cancel(true);
        lines.clear();
        key=title=artist=message="";
        display();
    }
    private void display(){
        Map.Entry<Long,String> line=lines.floorEntry(time);
        String value=line==null?message:line.getValue();
        first.song(title,artist,value,automatic);
        if(second!=null)second.song(title,artist,value,automatic);
    }
    private void read(){
        if(!active)return;
        final int token=generation;
        String address=page.getUrl();
        if(address==null||!address.startsWith("https://"))return;
        page.evaluateJavascript(probe,raw->{
            if(!active||generation!=token)return;
            boolean playing=false;
            try{
                if(!address.equals(page.getUrl())||raw==null||raw.length()>2048)throw new JSONException("page");
                JSONObject item=new JSONObject(raw);
                String t=item.getString("title"),a=item.getString("artist");
                double duration=item.getDouble("duration");
                if(t.isEmpty()||t.length()>180||a.length()>100)throw new JSONException("metadata");
                playing=item.getBoolean("playing")&&!item.getBoolean("muted");
                time=(long)(item.getDouble("time")*1000);
                String id=t+"\n"+a+"\n"+Math.round(duration);
                if(!key.equals(id)){
                    reset();
                    if(playing){
                        key=id;title=t;artist=a;
                        if(automatic&&item.optBoolean("eligible")&&duration>=15&&duration<=1200&&!a.isEmpty()&&musicHost(Uri.parse(address).getHost())){
                            message="Buscando letra…";
                            page.removeCallbacks(lookup);
                            targetDuration=duration;
                            page.postDelayed(lookup,950);
                        }
                    }
                }
                display();
            }catch(Exception ignored){if(!key.isEmpty())reset();}
            if(active)page.postDelayed(poll,playing? (lines.isEmpty()?1500:500):2500);
        });
    }
    private double targetDuration;
    private static boolean musicHost(String h){
        if(h==null)return false;
        for(String d:new String[]{"youtube.com","open.spotify.com","music.apple.com","deezer.com","soundcloud.com","bandcamp.com","tidal.com"})
            if(h.equals(d)||h.endsWith("."+d))return true;
        return false;
    }
    private static String readText(InputStream in)throws IOException{
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        byte[] data=new byte[8192];
        for(int n;(n=in.read(data))!=-1;){
            if(out.size()+n>1048576||Thread.currentThread().isInterrupted())throw new IOException();
            out.write(data,0,n);
        }
        return out.toString("UTF-8");
    }
    private static String norm(String value){
        return java.text.Normalizer.normalize(value,java.text.Normalizer.Form.NFD)
            .replaceAll("\\p{M}","").toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+"," ").trim();
    }
    private void search(){
        if(!active||!automatic||key.isEmpty())return;
        final int stamp=revision;
        final String t=title,a=artist;
        final double duration=targetDuration;
        pending=executor.submit(()->{
            TreeMap<Long,String> result=new TreeMap<>();
            HttpURLConnection conn=null;
            String error="Sin letra sincronizada";
            try{
                URL url=new URL("https://lrclib.net/api/search?track_name="+Uri.encode(t)+"&artist_name="+Uri.encode(a));
                conn=(HttpURLConnection)url.openConnection();
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(5500);
                conn.setReadTimeout(7000);
                conn.setUseCaches(false);
                conn.setRequestProperty("User-Agent","Siam Browser (https://github.com/Dev-Squadpy/siam-navegador-official)");
                if(conn.getResponseCode()!=200)throw new IOException();
                JSONArray hits;
                try(InputStream in=conn.getInputStream()){hits=new JSONArray(readText(in));}
                String lrc="";
                double best=12.01;
                for(int i=0;i<hits.length();i++){
                    JSONObject hit=hits.getJSONObject(i);
                    String singer=norm(hit.optString("artistName"));
                    double delta=Math.abs(hit.optDouble("duration")-duration);
                    if(delta<best&&norm(t).equals(norm(hit.optString("trackName")))&&
                        (singer.equals(norm(a))||singer.startsWith(norm(a)+" "))&&!hit.isNull("syncedLyrics")&&hit.optString("syncedLyrics").contains("[")){
                        lrc=hit.optString("syncedLyrics"); best=delta;
                    }
                }
                Pattern tag=Pattern.compile("\\[(\\d{1,3}):(\\d\\d(?:\\.\\d+)?)\\]");
                Matcher offset=Pattern.compile("\\[offset:([+-]?\\d+)\\]",Pattern.CASE_INSENSITIVE).matcher(lrc);
                long shift=offset.find()?Long.parseLong(offset.group(1)):0;
                for(String row:lrc.substring(0,Math.min(60000,lrc.length())).split("\n")){
                    Matcher m=tag.matcher(row);
                    String line=m.replaceAll("").trim();
                    if(line.isEmpty())continue;
                    m.reset();
                    while(m.find())result.put(Math.round(60000.0*Integer.parseInt(m.group(1))+1000*Double.parseDouble(m.group(2)))-shift,line);
                }
            }catch(Exception ignored){error="LRCLIB no disponible";}
            finally{if(conn!=null)conn.disconnect();}
            final String fallback=result.isEmpty()?error:"";
            page.post(()->{
                if(active&&stamp==revision){lines.putAll(result);message=fallback;display();}
            });
        });
    }
}