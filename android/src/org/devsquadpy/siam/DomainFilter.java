package org.devsquadpy.siam;

import java.io.*;
import java.net.URI;
import java.util.*;

public final class DomainFilter {
    private final Set<String> deny=new HashSet<>(),allow=new HashSet<>();
    private static final java.util.regex.Pattern HOST=java.util.regex.Pattern.compile("[a-z0-9-]+(?:\\.[a-z0-9-]+)+");
    public DomainFilter(Reader source) throws IOException {
        BufferedReader reader=new BufferedReader(source);String line;int count=0;
        while((line=reader.readLine())!=null) {
            if(++count>200000)throw new IOException("Too many domain rules");
            boolean except=line.startsWith("!");String host=except?line.substring(1):line;
            if(host.length()>253||!HOST.matcher(host).matches())continue;
            (except?allow:deny).add(host);
        }
    }
    private boolean matches(Set<String> rules,String host) {
        while(host.indexOf('.')>=0) {if(rules.contains(host))return true;host=host.substring(host.indexOf('.')+1);}return false;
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
    public int count(){return deny.size();}
}
