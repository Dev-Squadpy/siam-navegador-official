package org.devsquadpy.siam;

import java.io.*;
import java.nio.channels.*;
import java.nio.file.*;
import java.nio.file.attribute.BasicFileAttributes;

public final class PrivateSessionFiles {
    private PrivateSessionFiles() {}
    public static boolean suffix(String name) {
        return name != null && name.matches("private-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");
    }
    public static File lockFile(File data, String suffix) {
        if(!suffix(suffix)) throw new IllegalArgumentException("Invalid private session");
        return new File(data,"siam-"+suffix+".lock");
    }
    private static void remove(File target) throws IOException {
        if(!Files.exists(target.toPath(),LinkOption.NOFOLLOW_LINKS)) return;
        Files.walkFileTree(target.toPath(),new SimpleFileVisitor<Path>() {
            @Override public FileVisitResult visitFile(Path file,BasicFileAttributes info) throws IOException { Files.delete(file); return FileVisitResult.CONTINUE; }
            @Override public FileVisitResult postVisitDirectory(Path dir,IOException error) throws IOException { if(error!=null)throw error;Files.delete(dir);return FileVisitResult.CONTINUE; }
        });
    }
    public static synchronized void cleanup(File data, File cache) {
        File[] records=data.listFiles((dir,name)->name.startsWith("siam-private-")&&name.endsWith(".lock"));
        if(records==null)return;
        for(File record:records) {
            String suffix=record.getName().substring(5,record.getName().length()-5);
            if(!suffix(suffix))continue;
            boolean removed=false;
            try(RandomAccessFile file=new RandomAccessFile(record,"rw");FileChannel channel=file.getChannel()) {
                FileLock lock;
                try { lock=channel.tryLock(); } catch(OverlappingFileLockException busy) { continue; }
                if(lock==null)continue;
                try {
                    remove(new File(data,"app_webview_"+suffix));
                    remove(new File(cache,"WebView_"+suffix));
                    remove(new File(new File(cache,"WebView"),suffix));
                    removed=true;
                } finally { lock.release(); }
            } catch(IOException error) { /* Retry after the process releases its files. */ }
            if(removed)record.delete();
        }
    }
}
