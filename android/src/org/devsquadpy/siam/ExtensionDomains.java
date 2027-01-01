package org.devsquadpy.siam;

import java.util.Locale;
import java.util.Set;

public final class ExtensionDomains {
    private ExtensionDomains() {}
    public static boolean matches(Set<String> hosts, String host) {
        if (host == null || host.length() > 254) return false;
        String domain = host.toLowerCase(Locale.ROOT);
        if (domain.endsWith(".")) domain = domain.substring(0,domain.length()-1);
        while (true) {
            if (hosts.contains(domain)) return true;
            int dot = domain.indexOf('.');
            if (dot < 0) return false;
            domain = domain.substring(dot+1);
        }
    }
}
