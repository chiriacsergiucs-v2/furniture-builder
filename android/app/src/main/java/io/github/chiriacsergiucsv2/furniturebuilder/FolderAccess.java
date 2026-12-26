package io.github.chiriacsergiucsv2.furniturebuilder;

import android.content.ContentResolver;
import android.content.Intent;
import android.content.UriPermission;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import io.github.chiriacsergiucsv2.furniturebuilder.BackupFolder.Entry;
import java.io.ByteArrayOutputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * The backup folder the user chose (ADR-133), through Android's own folder picker. It holds one folder per table and
 * one text file per saved item, so two levels are all this reaches; the page never passes a path or a document id.
 */
final class FolderAccess {

    private static final int FLAGS = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;

    private final ContentResolver resolver;
    /** Document ids of the table folders, so a backup of many files does not list the root for each one. */
    private final Map<String, String> dirIds = new HashMap<>();

    /** File ids by name from the last listing of a folder: a backup of many files does not list it for each one. */
    private final Map<String, Map<String, String>> fileIds = new HashMap<>();

    FolderAccess(ContentResolver resolver) {
        this.resolver = resolver;
    }

    /** Keep the access after a restart, and give up the folders chosen before. */
    void keep(Uri tree, boolean replacesOthers) {
        resolver.takePersistableUriPermission(tree, FLAGS);
        dirIds.clear();
        fileIds.clear();
        if (!replacesOthers) return;
        for (UriPermission p : resolver.getPersistedUriPermissions())
            if (!p.getUri().equals(tree)) resolver.releasePersistableUriPermission(p.getUri(), FLAGS);
    }

    boolean allowed(Uri tree) {
        for (UriPermission p : resolver.getPersistedUriPermissions())
            if (p.getUri().equals(tree) && p.isReadPermission() && p.isWritePermission()) return true;
        return false;
    }

    String name(Uri tree) {
        Uri doc = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree));
        try (Cursor c = resolver.query(doc, new String[] { Document.COLUMN_DISPLAY_NAME }, null, null, null)) {
            return c != null && c.moveToFirst() ? c.getString(0) : "";
        }
    }

    /** One chosen folder as the backup sees it. */
    BackupFolder open(Uri tree) {
        return new BackupFolder() {
            @Override
            public List<Entry> list(String dir) throws IOException {
                return FolderAccess.this.list(tree, dir);
            }

            @Override
            public void makeDir(String dir) throws IOException {
                dirId(tree, dir, true);
            }

            @Override
            public String read(String dir, String file) throws IOException {
                return FolderAccess.this.read(tree, dir, file);
            }

            @Override
            public void write(String dir, String file, String text) throws IOException {
                FolderAccess.this.write(tree, dir, file, text);
            }

            @Override
            public void delete(String dir, String file) throws IOException {
                DocumentsContract.deleteDocument(resolver, uri(tree, find(tree, dir, file)));
            }
        };
    }

    private List<Entry> list(Uri tree, String dir) throws FileNotFoundException {
        String parent = dir == null ? DocumentsContract.getTreeDocumentId(tree) : dirId(tree, dir, false);
        List<Entry> entries = children(tree, parent);
        if (dir == null) return entries;
        List<String> names = new ArrayList<>();
        for (Entry e : entries) if (!e.directory()) names.add(e.name());
        try {
            if (BackupFolder.finishWrites(documents(tree, parent), names)) return children(tree, parent);
        } catch (IOException | RuntimeException e) {
            // The folder is still listed; the next write of that file finishes it.
            return children(tree, parent);
        }
        return entries;
    }

    private String read(Uri tree, String dir, String file) throws IOException {
        try (InputStream in = resolver.openInputStream(uri(tree, find(tree, dir, file)))) {
            if (in == null) throw new FileNotFoundException(file);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            OutgoingFiles.copy(in, out);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private void write(Uri tree, String dir, String file, String text) throws IOException {
        String parent = dirId(tree, dir, true);
        if (!fileIds.containsKey(parent)) children(tree, parent);
        BackupFolder.writeBeside(documents(tree, parent), file, text);
    }

    /** The files of one table folder, by name. */
    private BackupFolder.Documents documents(Uri tree, String parent) {
        return new BackupFolder.Documents() {
            @Override
            public String find(String name) throws IOException {
                if (!fileIds.containsKey(parent)) children(tree, parent);
                String id = fileIds.get(parent).get(name);
                if (id != null && !exists(uri(tree, id))) {
                    // Removed or replaced by someone else since the listing.
                    children(tree, parent);
                    id = fileIds.get(parent).get(name);
                }
                return id;
            }

            @Override
            public String create(String name) throws IOException {
                // octet-stream: a provider adds its own extension for a type it knows, and ".json" is already there.
                Uri made = DocumentsContract.createDocument(resolver, uri(tree, parent), "application/octet-stream", name);
                if (made == null) throw new IOException("The file could not be made: " + name);
                String id = DocumentsContract.getDocumentId(made);
                fileIds.get(parent).put(name, id);
                return id;
            }

            @Override
            public boolean canSwap(String id) {
                int needed = Document.FLAG_SUPPORTS_RENAME | Document.FLAG_SUPPORTS_DELETE;
                try (Cursor c = resolver.query(uri(tree, id), new String[] { Document.COLUMN_FLAGS }, null, null, null)) {
                    return c != null && c.moveToFirst() && (c.getInt(0) & needed) == needed;
                }
            }

            @Override
            public void fill(String id, String text) throws IOException {
                try (OutputStream out = resolver.openOutputStream(uri(tree, id), "wt")) {
                    if (out == null) throw new IOException("The file cannot be written.");
                    out.write(text.getBytes(StandardCharsets.UTF_8));
                }
            }

            @Override
            public String rename(String id, String name) throws IOException {
                Uri renamed = DocumentsContract.renameDocument(resolver, uri(tree, id), name);
                // Null when the id stays the same.
                String now = renamed == null ? id : DocumentsContract.getDocumentId(renamed);
                fileIds.get(parent).values().remove(id);
                fileIds.get(parent).put(name, now);
                return now;
            }

            @Override
            public void delete(String id) throws IOException {
                DocumentsContract.deleteDocument(resolver, uri(tree, id));
                fileIds.get(parent).values().remove(id);
            }
        };
    }

    private static Uri uri(Uri tree, String id) {
        return DocumentsContract.buildDocumentUriUsingTree(tree, id);
    }

    private String find(Uri tree, String dir, String file) throws FileNotFoundException {
        for (Entry e : children(tree, dirId(tree, dir, false))) if (!e.directory() && e.name().equals(file)) return e.id();
        throw new FileNotFoundException(dir + "/" + file);
    }

    private String dirId(Uri tree, String dir, boolean create) throws FileNotFoundException {
        String key = tree + "\n" + dir;
        String known = dirIds.get(key);
        if (known != null && exists(uri(tree, known))) return known;
        String root = DocumentsContract.getTreeDocumentId(tree);
        String id = null;
        for (Entry e : children(tree, root)) if (e.directory() && e.name().equals(dir)) id = e.id();
        if (id == null && create) {
            Uri made = DocumentsContract.createDocument(resolver, uri(tree, root), Document.MIME_TYPE_DIR, dir);
            if (made != null) id = DocumentsContract.getDocumentId(made);
        }
        if (id == null) throw new FileNotFoundException(dir);
        dirIds.put(key, id);
        return id;
    }

    private boolean exists(Uri doc) {
        try (Cursor c = resolver.query(doc, new String[] { Document.COLUMN_DOCUMENT_ID }, null, null, null)) {
            return c != null && c.moveToFirst();
        } catch (RuntimeException e) {
            return false;
        }
    }

    private List<Entry> children(Uri tree, String parent) throws FileNotFoundException {
        List<Entry> out = new ArrayList<>();
        String[] columns = {
            Document.COLUMN_DOCUMENT_ID,
            Document.COLUMN_DISPLAY_NAME,
            Document.COLUMN_MIME_TYPE,
            Document.COLUMN_SIZE,
        };
        try (Cursor c = resolver.query(DocumentsContract.buildChildDocumentsUriUsingTree(tree, parent), columns, null, null, null)) {
            if (c == null) throw new FileNotFoundException("The folder cannot be read.");
            while (c.moveToNext())
                out.add(new Entry(c.getString(0), c.getString(1), Document.MIME_TYPE_DIR.equals(c.getString(2)), c.getLong(3)));
        }
        Map<String, String> ids = new HashMap<>();
        for (Entry e : out) if (!e.directory()) ids.put(e.name(), e.id());
        fileIds.put(parent, ids);
        return out;
    }
}
