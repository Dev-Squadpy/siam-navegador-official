import org.devsquadpy.siam.PrivateSessionFiles;
import java.io.*;
import java.nio.channels.*;
import java.nio.file.*;

public final class PrivateSessionFilesTest {
    public static void main(String[] args) throws Exception {
        File root=Files.createTempDirectory("siam-private-policy-").toFile();
        File data=new File(root,"data"),cache=new File(root,"cache");data.mkdirs();cache.mkdirs();
        String suffix="private-12345678-1234-1234-1234-123456789abc";
        File normal=new File(data,"app_webview");normal.mkdirs();
        File normalCookie=new File(normal,"Cookies");Files.write(normalCookie.toPath(),new byte[]{1});
        File temporary=new File(data,"app_webview_"+suffix);temporary.mkdirs();
        Files.write(new File(temporary,"Cookies").toPath(),new byte[]{2});
        File privateCache=new File(cache,"WebView_"+suffix);privateCache.mkdirs();
        Files.write(new File(privateCache,"cached-page").toPath(),new byte[]{3});
        File record=PrivateSessionFiles.lockFile(data,suffix);
        try(RandomAccessFile file=new RandomAccessFile(record,"rw");FileLock lock=file.getChannel().lock()) {
            PrivateSessionFiles.cleanup(data,cache);
            if(!temporary.exists() || !privateCache.exists())throw new AssertionError("Deleted a live session");
        }
        PrivateSessionFiles.cleanup(data,cache);
        if(temporary.exists() || privateCache.exists() || record.exists())throw new AssertionError("Left closed private session data");
        if(!normalCookie.exists())throw new AssertionError("Deleted normal browsing data");
        for(String invalid:new String[]{"../normal","private-../../normal","private-invalid"})
            if(PrivateSessionFiles.suffix(invalid))throw new AssertionError("Accepted invalid session");
        System.out.println("PASS: active private session preserved, closed cookies/cache removed, normal data preserved.");
    }
}
