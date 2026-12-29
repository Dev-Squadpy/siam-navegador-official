import org.devsquadpy.siam.DomainFilter;
import java.io.*;
public class DomainFilterTest {
    private static InputStream fixture() throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        DataOutputStream out = new DataOutputStream(bytes);
        out.writeBytes("SDF1");
        for (String[] names : new String[][]{{"ads.example.com","tracker.test"},{"safe.ads.example.com"}}) {
            out.writeInt(names.length);
            int pos=0;
            out.writeInt(pos);
            for (String s : names) out.writeInt(pos+=s.length());
            for (String s : names) out.writeBytes(s);
        }
        return new ByteArrayInputStream(bytes.toByteArray());
    }
    public static void main(String[] args) throws Exception {
        DomainFilter filter=new DomainFilter(fixture());
        if(!filter.blocks("https://ads.example.com/file")||!filter.blocks("https://cdn.ads.example.com/file"))throw new AssertionError("blocked hosts");
        if(filter.blocks("https://notads.example.com/")||filter.blocks("https://ads.example.com.evil.test/")||filter.blocks("https://safe.ads.example.com/")||filter.blocks("https://example.org/?ads.example.com"))throw new AssertionError("domain boundary/allow");
        if(!filter.blocks("https://ADS.EXAMPLE.COM./")||filter.blocks("file:///ads.example.com"))throw new AssertionError("normalization/scheme");
        DomainFilter shared=DomainFilter.shared(fixture());
        if(shared.count()!=2 || !shared.blocks("https://tracker.test/") || shared!=DomainFilter.shared(fixture()))throw new AssertionError("shared index");
        if(args.length>0)try(InputStream in=new FileInputStream(args[0])) {
            DomainFilter real=new DomainFilter(in);
            if(real.count()==0) throw new AssertionError("empty index");
        }
        try {new DomainFilter(new ByteArrayInputStream(new byte[4])); throw new AssertionError("bad header");}
        catch(IOException expected){}
        System.out.println("PASS: native domain filtering, subdomains, allow rules and hostname boundaries.");
    }
}
