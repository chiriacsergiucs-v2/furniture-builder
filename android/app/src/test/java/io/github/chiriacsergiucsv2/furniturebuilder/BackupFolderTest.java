package io.github.chiriacsergiucsv2.furniturebuilder;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.Test;

/** Writing into the chosen folder (G-750): beside the file, then renamed. */
public class BackupFolderTest {

    /** A folder in memory whose ids are its names; `stopAt` ends the write at that step, as a killed app does. */
    private static final class Folder implements BackupFolder.Documents {

        final Map<String, String> files = new LinkedHashMap<>();
        boolean swaps = true;
        int stopAt = -1;
        private int steps;

        private void step() throws IOException {
            if (steps++ == stopAt) throw new IOException("stopped");
        }

        @Override
        public String find(String name) {
            return files.containsKey(name) ? name : null;
        }

        @Override
        public String create(String name) throws IOException {
            step();
            files.put(name, "");
            return name;
        }

        @Override
        public boolean canSwap(String id) {
            return swaps;
        }

        @Override
        public void fill(String id, String text) throws IOException {
            files.put(id, text.substring(0, text.length() / 2));
            step();
            files.put(id, text);
        }

        @Override
        public String rename(String id, String name) throws IOException {
            step();
            files.put(name, files.remove(id));
            return name;
        }

        @Override
        public void delete(String id) throws IOException {
            step();
            files.remove(id);
        }
    }

    @Test
    public void aWriteLeavesOneWholeFile() throws IOException {
        Folder f = new Folder();
        BackupFolder.writeBeside(f, "a.json", "first");
        BackupFolder.writeBeside(f, "a.json", "second");
        assertEquals(Map.of("a.json", "second"), f.files);
    }

    @Test
    public void aStopAtAnyStepKeepsAWholeCopy() throws IOException {
        // create, fill, rename to .new, delete the old, rename to the name.
        for (int step = 0; step < 5; step++) {
            Folder f = new Folder();
            f.files.put("a.json", "earlier");
            f.stopAt = step;
            assertThrows(IOException.class, () -> BackupFolder.writeBeside(f, "a.json", "later!!"));
            f.stopAt = -1;
            BackupFolder.finishWrites(f, new ArrayList<>(f.files.keySet()));
            String now = f.files.get("a.json");
            assertTrue("step " + step, "earlier".equals(now) || "later!!".equals(now));
        }
    }

    @Test
    public void theNextWriteKeepsTheOnlyCopyUntilItHasAnother() {
        Folder f = new Folder();
        f.files.put("a.json.new", "only");
        f.stopAt = 2;
        assertThrows(IOException.class, () -> BackupFolder.writeBeside(f, "a.json", "later!!"));
        assertEquals("only", f.files.get("a.json"));
    }

    @Test
    public void aFolderThatCannotRenameIsWrittenInPlace() throws IOException {
        Folder f = new Folder();
        f.swaps = false;
        f.files.put("a.json", "earlier");
        BackupFolder.writeBeside(f, "a.json", "later");
        assertEquals(Map.of("a.json", "later"), f.files);
    }
}
