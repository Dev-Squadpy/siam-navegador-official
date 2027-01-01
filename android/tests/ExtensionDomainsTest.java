import org.devsquadpy.siam.ExtensionDomains;
import java.util.Collections;
public class ExtensionDomainsTest {
    public static void main(String[] args) {
        for (String h:new String[]{"ads.test","img.ADS.test.","x.img.ads.test"})
            if (!ExtensionDomains.matches(Collections.singleton("ads.test"),h)) throw new AssertionError(h);
        for (String h:new String[]{null,"myads.test","ads.test.safe.org","test"})
            if (ExtensionDomains.matches(Collections.singleton("ads.test"),h)) throw new AssertionError(h);
    }
}
