import org.devsquadpy.siam.DomainFilter;
import java.io.StringReader;
public class DomainFilterTest {
    public static void main(String[] args) throws Exception {
        DomainFilter filter=new DomainFilter(new StringReader("ads.example.com\ntracker.test\n!safe.ads.example.com\n"));
        if(!filter.blocks("https://ads.example.com/file")||!filter.blocks("https://cdn.ads.example.com/file"))throw new AssertionError("blocked hosts");
        if(filter.blocks("https://notads.example.com/")||filter.blocks("https://ads.example.com.evil.test/")||filter.blocks("https://safe.ads.example.com/")||filter.blocks("https://example.org/?ads.example.com"))throw new AssertionError("domain boundary/allow");
        if(!filter.blocks("https://ADS.EXAMPLE.COM./")||filter.blocks("file:///ads.example.com"))throw new AssertionError("normalization/scheme");
        DomainFilter shared=DomainFilter.shared(new StringReader("z.test\na.test\nz.test\n"));
        if(shared.count()!=2 || !shared.blocks("https://z.test/") || shared!=DomainFilter.shared(new StringReader("")))throw new AssertionError("shared index");
        System.out.println("PASS: native domain filtering, subdomains, allow rules and hostname boundaries.");
    }
}
