package io.github.chiriacsergiucsv2.furniturebuilder;

import java.io.IOException;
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
}
