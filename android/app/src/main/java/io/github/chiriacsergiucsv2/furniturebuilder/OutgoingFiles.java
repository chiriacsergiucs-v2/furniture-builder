package io.github.chiriacsergiucsv2.furniturebuilder;

import android.content.ContentResolver;
import android.net.Uri;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Files on their way out of the app. The page sends a file in pieces (one message with a whole backup would not fit in
 * memory twice); it waits in the cache until the user has chosen where it goes.
 */
final class OutgoingFiles {

    private final File root;
    private final Set<String> made = ConcurrentHashMap.newKeySet();

    OutgoingFiles(File cacheDir) {
        root = new File(cacheDir, "outgoing");
    }

    /**
     * Remove what earlier runs left. Not the last day's: the save screen or a receiving app may still be open on a file
     * from before Android ended this app.
     */
    void clearOld(long now) {
        removeOlder(root, now - 24 * 60 * 60 * 1000L);
    }

    static void removeOlder(File dir, long before) {
        File[] files = dir.listFiles();
        if (files == null) return;
        for (File f : files) if (f.lastModified() < before) delete(f);
    }

    /** Whether this run of the app made the file: else its page is gone and cannot say how the save went. */
    boolean madeNow(String id) {
        return made.contains(id);
    }

    /** A new empty file; the returned id names it in the calls that follow. */
    String begin(String name) throws IOException {
        String id = UUID.randomUUID().toString();
        File dir = new File(root, id);
        if (!dir.mkdirs()) throw new IOException("The cache folder could not be made.");
        File file = new File(dir, safeName(name));
        if (!file.createNewFile()) throw new IOException("The file could not be made.");
        made.add(id);
        return id;
    }

    void append(String id, byte[] data) throws IOException {
        try (OutputStream out = new FileOutputStream(file(id), true)) {
            out.write(data);
        }
    }

    File file(String id) throws FileNotFoundException {
        // Only an id this class made: never a path from the page.
        File[] files = id != null && id.matches("[0-9a-f-]{36}") ? new File(root, id).listFiles() : null;
        if (files == null || files.length != 1) throw new FileNotFoundException("No such outgoing file.");
        return files[0];
    }

    void copyTo(String id, ContentResolver resolver, Uri target) throws IOException {
        // "wt" cuts an existing longer file; plain "w" may leave its end behind.
        try (InputStream in = new FileInputStream(file(id)); OutputStream out = resolver.openOutputStream(target, "wt")) {
            if (out == null) throw new IOException("The chosen place cannot be written.");
            copy(in, out);
        }
    }

    void discard(String id) {
        try {
            delete(file(id).getParentFile());
        } catch (FileNotFoundException e) {
            // Already gone.
        }
    }

    /** `InputStream.transferTo` is there only from Android 13. */
    static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[64 * 1024];
        for (int n; (n = in.read(buffer)) > 0;) out.write(buffer, 0, n);
    }

    /** The name without anything a file system reads as a path. */
    static String safeName(String name) {
        String s = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "-").trim();
        while (s.startsWith(".")) s = s.substring(1);
        if (s.length() > 120) {
            int dot = s.lastIndexOf('.');
            String ext = dot > 0 && s.length() - dot <= 24 ? s.substring(dot) : "";
            s = s.substring(0, 120 - ext.length()) + ext;
        }
        return s.isEmpty() ? "file" : s;
    }

    private static void delete(File f) {
        File[] children = f.listFiles();
        if (children != null) for (File c : children) delete(c);
        f.delete();
    }
}
