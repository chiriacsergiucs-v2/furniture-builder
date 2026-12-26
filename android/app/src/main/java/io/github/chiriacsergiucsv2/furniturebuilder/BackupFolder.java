package io.github.chiriacsergiucsv2.furniturebuilder;

import java.io.IOException;
import java.util.Collection;
import java.util.List;

/** A folder of the backup (ADR-133): one folder per table, one text file per saved item. */
interface BackupFolder {
    record Entry(String id, String name, boolean directory, long size) {}

    /** The entries of the folder itself (`dir` null), or of one folder in it. */
    List<Entry> list(String dir) throws IOException;

    void makeDir(String dir) throws IOException;

    String read(String dir, String file) throws IOException;

    void write(String dir, String file, String text) throws IOException;

    void delete(String dir, String file) throws IOException;

    /** A file still being written; a stop may leave it cut short. */
    String PART = ".part";
    /** A file written whole that has not taken its name yet. */
    String WHOLE = ".new";

    /** One folder of a provider that works by document id and cannot replace a file in one step. */
    interface Documents {
        /** The id of the file of that name, or null. */
        String find(String name) throws IOException;

        String create(String name) throws IOException;

        /** Whether this file can be renamed and deleted. */
        boolean canSwap(String id) throws IOException;

        void fill(String id, String text) throws IOException;

        /** The file's id under its new name. */
        String rename(String id, String name) throws IOException;

        void delete(String id) throws IOException;
    }

    /**
     * Written beside and then renamed: a stop half way leaves the earlier file whole, or the new one whole under its
     * `.new` name, which {@link #finishWrites} puts in place. A provider that cannot rename is written in place.
     */
    static void writeBeside(Documents docs, String file, String text) throws IOException {
        String left = docs.find(file + WHOLE);
        if (left != null) {
            // With no file of the name, the one left over is the only copy: it takes the name before anything else.
            if (docs.find(file) == null) docs.rename(left, file);
            else docs.delete(left);
        }
        String stale = docs.find(file + PART);
        if (stale != null) docs.delete(stale);
        String part = docs.create(file + PART);
        if (!docs.canSwap(part)) {
            // Left empty where it cannot be deleted either; a backup reads only ".json" names.
            try {
                docs.delete(part);
            } catch (IOException | RuntimeException ignored) {}
            String id = docs.find(file);
            docs.fill(id != null ? id : docs.create(file), text);
            return;
        }
        docs.fill(part, text);
        String whole = docs.rename(part, file + WHOLE);
        String old = docs.find(file);
        if (old != null) docs.delete(old);
        docs.rename(whole, file);
    }

    /** Gives their names to the files a stop left whole under `.new`; true when the folder changed. */
    static boolean finishWrites(Documents docs, Collection<String> names) throws IOException {
        boolean changed = false;
        for (String name : names) {
            if (!name.endsWith(WHOLE)) continue;
            String file = name.substring(0, name.length() - WHOLE.length());
            if (names.contains(file)) continue;
            String id = docs.find(name);
            if (id == null) continue;
            docs.rename(id, file);
            changed = true;
        }
        return changed;
    }
}
