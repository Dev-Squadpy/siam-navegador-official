import org.devsquadpy.siam.SafeUrl;
public final class SafeUrlTest {
    public static void main(String[] args) {
        for(String url:new String[]{"https://example.org","http://example.org/a?x=1#b","https://xn--maana-pta.org/a%20b"})
            if(!SafeUrl.web(url)) throw new AssertionError("Rejected web URL: "+url);
        for(String url:new String[]{"javascript:alert(1)","file:///etc/passwd","data:text/html,test","content://settings","intent://example.org","https://user:secret@example.org","https://example.org\\@evil.org","https://example.org\n","//example.org","https:///missing","https://example.org:bad"})
            if(SafeUrl.web(url)) throw new AssertionError("Accepted unsafe URL: "+url);
        for(String asset:new String[]{"/../secret","/assets/../../secret","/assets\\secret","plain","/a\0b"})
            if(SafeUrl.asset(asset)!=null) throw new AssertionError("Accepted unsafe asset: "+asset);
        if(!"web/index.html".equals(SafeUrl.asset("/")) || !"web/assets/index.js".equals(SafeUrl.asset("/assets/index.js"))) throw new AssertionError("Asset resolution failed");
        System.out.println("PASS: native URL, credentials, schemes and local asset traversal policy.");
    }
}
