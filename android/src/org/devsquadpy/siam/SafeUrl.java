package org.devsquadpy.siam;

import java.net.URI;

public final class SafeUrl {
    private SafeUrl() {}
    public static boolean web(String input) {
        if (input == null || input.length() > 8192 || input.matches("(?s).*[\\p{Cntrl}\\\\].*")) return false;
        try {
            URI uri = new URI(input);
            return ("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme()))
                && uri.getHost() != null && !uri.getHost().isEmpty() && uri.getRawUserInfo() == null;
        } catch (Exception error) { return false; }
    }
    public static String asset(String path) {
        if (path == null || !path.startsWith("/") || path.contains("..") || path.contains("\\") || path.indexOf('\0') >= 0) return null;
        return "web" + ("/".equals(path) ? "/index.html" : path);
    }
}
