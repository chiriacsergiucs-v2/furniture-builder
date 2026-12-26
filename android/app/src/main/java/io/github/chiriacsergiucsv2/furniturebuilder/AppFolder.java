package io.github.chiriacsergiucsv2.furniturebuilder;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.List;

/**
 * The safety copy: a backup folder inside the app's own files. A WebView never gets persistent storage, so Android may
 * clear its database when space runs low; these files stay until the app is removed.
 */
final class AppFolder implements BackupFolder {

    private final File root;

    AppFolder(File filesDir) {
        root = new File(filesDir, "safety-copy");
    }

    @Override
    public List<Entry> list(String dir) throws FileNotFoundException {
        List<Entry> out = new ArrayList<>();
        File at = dir == null ? root : inside(root, dir);
        File[] files = at.listFiles();
        if (files == null) {
            if (dir == null) return out; // Nothing copied yet.
            throw new FileNotFoundException(dir);
        }
        for (File f : files) if (!f.getName().endsWith(".part")) out.add(new Entry(null, f.getName(), f.isDirectory(), f.length()));
        return out;
    }

    @Override
    public void makeDir(String dir) throws IOException {
        File d = inside(root, dir);
        if (!d.isDirectory() && !d.mkdirs()) throw new IOException("The folder could not be made: " + dir);
    }

    @Override
    public String read(String dir, String file) throws IOException {
        try (InputStream in = new FileInputStream(inside(inside(root, dir), file))) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            OutgoingFiles.copy(in, out);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    /** Written beside and then renamed: a stop half way leaves the earlier copy whole. */
    @Override
    public void write(String dir, String file, String text) throws IOException {
        makeDir(dir);
        File target = inside(inside(root, dir), file);
        File part = new File(target.getPath() + ".part");
        try (FileOutputStream out = new FileOutputStream(part)) {
            out.write(text.getBytes(StandardCharsets.UTF_8));
            // On the disk before it takes the name: a power cut leaves the earlier copy, not an empty file.
            out.getFD().sync();
        }
        Files.move(part.toPath(), target.toPath(), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }

    @Override
    public void delete(String dir, String file) throws IOException {
        Files.deleteIfExists(inside(inside(root, dir), file).toPath());
    }

    /** One plain name, never a path. */
    private static File inside(File dir, String name) throws FileNotFoundException {
        if (name == null || name.isEmpty() || name.equals(".") || name.equals("..") || name.contains("/")) throw new FileNotFoundException(
            "Not a file name."
        );
        return new File(dir, name);
    }
}
