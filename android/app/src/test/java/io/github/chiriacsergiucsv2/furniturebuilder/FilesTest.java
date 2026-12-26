package io.github.chiriacsergiucsv2.furniturebuilder;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

/** The app's own files (ADR-322): what goes out, and the safety copy. */
public class FilesTest {

    @Rule
    public TemporaryFolder tmp = new TemporaryFolder();

    @Test
    public void aFileIsPutTogetherFromItsPieces() throws IOException {
        OutgoingFiles out = new OutgoingFiles(tmp.getRoot());
        String id = out.begin("Dulap stejar.csv");
        out.append(id, "a;b\n".getBytes(StandardCharsets.UTF_8));
        out.append(id, "ș;1\n".getBytes(StandardCharsets.UTF_8));
        File f = out.file(id);
        assertEquals("Dulap stejar.csv", f.getName());
        assertEquals("a;b\nș;1\n", new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8));
        out.discard(id);
        assertFalse(f.exists());
        out.discard(id);
    }

    @Test
    public void onlyAnIdItMadeNamesAFile() throws IOException {
        OutgoingFiles out = new OutgoingFiles(tmp.getRoot());
        out.begin("a.txt");
        for (String id : new String[] { null, "", "..", "../..", "00000000-0000-0000-0000-000000000000" }) assertThrows(
            FileNotFoundException.class,
            () -> out.file(id)
        );
    }

    @Test
    public void aNewStartClearsWhatWasLeft() throws IOException {
        OutgoingFiles out = new OutgoingFiles(tmp.getRoot());
        String id = out.begin("a.txt");
        new OutgoingFiles(tmp.getRoot()).clearOld(System.currentTimeMillis() + 25 * 60 * 60 * 1000L);
        assertThrows(FileNotFoundException.class, () -> out.file(id));
    }

    @Test
    public void aNameIsNeverAPath() {
        assertEquals("a-b-c.csv", OutgoingFiles.safeName("a/b\\c.csv"));
        assertEquals("-etc-passwd", OutgoingFiles.safeName("../etc/passwd").replaceFirst("^\\.*", ""));
        assertEquals("file", OutgoingFiles.safeName(" .. "));
        assertEquals("file", OutgoingFiles.safeName(null));
        String name = OutgoingFiles.safeName("x".repeat(300) + ".fb-project.json");
        assertEquals(120, name.length());
        assertTrue(name.endsWith(".json"));
    }

    @Test
    public void theSafetyCopyKeepsWhatIsWritten() throws IOException {
        AppFolder copy = new AppFolder(tmp.getRoot());
        assertTrue(copy.list(null).isEmpty());
        copy.write("designs", "a.json", "{\"n\":\"ș\"}");
        copy.write("designs", "a.json", "{}");
        assertEquals("{}", copy.read("designs", "a.json"));
        assertEquals(1, copy.list("designs").size());
        assertTrue(copy.list(null).get(0).directory());
        copy.delete("designs", "a.json");
        copy.delete("designs", "a.json");
        assertTrue(copy.list("designs").isEmpty());
    }

    @Test
    public void aStopHalfWayLeavesTheEarlierCopy() throws IOException {
        AppFolder copy = new AppFolder(tmp.getRoot());
        copy.write("designs", "a.json", "whole");
        File part = new File(tmp.getRoot(), "safety-copy/designs/a.json.part");
        Files.write(part.toPath(), "ha".getBytes(StandardCharsets.UTF_8));
        assertEquals("whole", copy.read("designs", "a.json"));
        assertEquals(1, copy.list("designs").size());
    }

    @Test
    public void theSafetyCopyIsNotAWayOut() throws IOException {
        AppFolder copy = new AppFolder(tmp.getRoot());
        copy.makeDir("designs");
        for (String name : new String[] { "..", ".", "", "../x", "a/b", null }) {
            assertThrows(IOException.class, () -> copy.write("designs", name, "x"));
            assertThrows(IOException.class, () -> copy.read("designs", name));
            assertThrows(IOException.class, () -> copy.makeDir(name));
        }
    }
}
