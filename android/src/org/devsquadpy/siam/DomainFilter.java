package org.devsquadpy.siam;

import java.io.*;
import java.net.URI;
import java.util.*;

public final class DomainFilter {
    private final String[] deny,allow;
    private static DomainFilter bundled;
    public static synchronized DomainFilter shared(Reader source) throws IOException {
        if(bundled==null) bundled=new DomainFilter(source);
        return bundled;
    }
    private static final java.util.regex.Pattern HOST=java.util.regex.Pattern.compile("[a-z0-9-]+(?:\\.[a-z0-9-]+)+");
    public DomainFilter(Reader source) throws IOException {
        List<String> blocked=new ArrayList<>(), allowed=new ArrayList<>();
        BufferedReader reader=new BufferedReader(source);String line;int count=0;
        while((line=reader.readLine())!=null) {
            if(++count>200000)throw new IOException("Too many domain rules");
            boolean except=line.startsWith("!");String host=except?line.substring(1):line;
            if(host.length()>253||!HOST.matcher(host).matches())continue;
            (except?allowed:blocked).add(host);
        }
        deny=sorted(blocked);
        allow=sorted(allowed);
    }
    private static String[] sorted(List<String> names) {
        Collections.sort(names);
        int unique=0;
        for(String name:names) if(unique==0 || !name.equals(names.get(unique-1))) names.set(unique++,name);
        return names.subList(0,unique).toArray(new String[unique]);
    }
    private boolean matches(String[] rules,String host) {
        while(host.indexOf('.')>=0) {if(Arrays.binarySearch(rules,host)>=0)return true;host=host.substring(host.indexOf('.')+1);}return false;
    }
    public boolean blocks(String value) {
        try {
            URI uri=new URI(value);String host=uri.getHost();
            if(host==null||!("https".equalsIgnoreCase(uri.getScheme())||"http".equalsIgnoreCase(uri.getScheme())))return false;
            host=host.toLowerCase(Locale.ROOT);
            if(host.endsWith("."))host=host.substring(0,host.length()-1);
            return !matches(allow,host)&&matches(deny,host);
        }catch(Exception invalid){return false;}
    }
    public int count(){return deny.length;}
}
