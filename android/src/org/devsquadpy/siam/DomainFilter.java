package org.devsquadpy.siam;

import java.io.*;
import java.net.URI;
import java.util.*;

public final class DomainFilter {

    private static DomainFilter bundled;
    private final Table deny, allow;

    public static synchronized DomainFilter shared(InputStream source) throws IOException {
        if (bundled == null) bundled = new DomainFilter(source);
        return bundled;
    }

    public DomainFilter(InputStream source) throws IOException {
        DataInputStream in = new DataInputStream(new BufferedInputStream(source));
        if (in.readInt() != 0x53444631) throw new IOException("Invalid SDF1 header");
        deny = new Table(in);
        allow = new Table(in);
        if (in.read() != -1) throw new IOException("Trailing filter data");
    }

    private static final class Table {
        final int[] offsets;
        final byte[] hosts;
        Table(DataInputStream in) throws IOException {
            int n = in.readInt();
            if (n < 0 || n > 100000 || in.readInt() != 0) throw new IOException("Invalid table");
            offsets = new int[n + 1];
            for (int i = 1; i <= n; i++) {
                int end = in.readInt();
                if (end <= offsets[i-1] || end > offsets[i-1] + 253 || end > 12000000)
                    throw new IOException("Invalid domain offset");
                offsets[i] = end;
            }
            hosts = new byte[offsets[n]];
            in.readFully(hosts);
        }
        int compare(int index, String host, int start) {
            int pos = offsets[index], length = offsets[index+1] - pos;
            int suffix = host.length() - start;
            for (int i = 0; i < Math.min(length, suffix); i++) {
                int d = (hosts[pos+i] & 255) - host.charAt(start+i);
                if (d != 0) return d;
            }
            return length - suffix;
        }
        boolean matches(String host) {
            for (int start = 0, dot; (dot = host.indexOf('.', start)) >= 0; start = dot + 1) {
                int lo = 0, hi = offsets.length - 2;
                while (lo <= hi) {
                    int mid = (lo + hi) >>> 1;
                    int cmp = compare(mid, host, start);
                    if (cmp == 0) return true;
                    if (cmp < 0) lo = mid + 1;
                    else hi = mid - 1;
                }
            }
            return false;
        }
    }
    public boolean blocks(String value) {
        try {
            URI uri=new URI(value);String host=uri.getHost();
            if(host==null||!("https".equalsIgnoreCase(uri.getScheme())||"http".equalsIgnoreCase(uri.getScheme())))return false;
            host=host.toLowerCase(Locale.ROOT);
            if(host.endsWith("."))host=host.substring(0,host.length()-1);
            return !allow.matches(host)&&deny.matches(host);
        }catch(Exception invalid){return false;}
    }
    public int count(){return deny.offsets.length - 1;}
}
