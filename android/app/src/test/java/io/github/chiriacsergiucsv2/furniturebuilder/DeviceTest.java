package io.github.chiriacsergiucsv2.furniturebuilder;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.content.Intent;
import android.content.IntentSender;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.Looper;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import org.json.JSONException;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowWebView;

/** The one screen and its plugin on simulated Android versions: the oldest supported and a recent one (ADR-322). */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = { 26, 35 })
public class DeviceTest {

    private static final String PNG = "content://other.app/plan";

    /** A call from the page that keeps its answer. */
    private static final class Call extends PluginCall {

        JSObject answer;
        String error;

        Call(JSObject data) {
            super(null, "Device", "1", "test", data);
        }

        @Override
        public void resolve(JSObject data) {
            answer = data;
        }

        @Override
        public void resolve() {
            answer = new JSObject();
        }

        @Override
        public void reject(String message, String code, Exception e, JSObject data) {
            error = message == null ? "" : message;
        }
    }

    private interface Method {
        void run(PluginCall call);
    }

    private ActivityController<MainActivity> screen;

    private DevicePlugin open(Intent intent, Bundle state) {
        screen = Robolectric.buildActivity(MainActivity.class, intent);
        screen.create(state).start().resume();
        return (DevicePlugin) screen.get().getBridge().getPlugin("Device").getInstance();
    }

    private DevicePlugin open() {
        return open(new Intent(Intent.ACTION_MAIN), null);
    }

    private static Call ask(Method method, JSObject data) {
        Call call = new Call(data);
        method.run(call);
        for (int i = 0; i < 200 && call.answer == null && call.error == null; i++) {
            shadowOf(Looper.getMainLooper()).idle();
            try {
                Thread.sleep(10);
            } catch (InterruptedException e) {
                throw new AssertionError(e);
            }
        }
        assertTrue("answered", call.answer != null || call.error != null);
        return call;
    }

    private static JSObject with(String... pairs) {
        JSObject o = new JSObject();
        for (int i = 0; i < pairs.length; i += 2) o.put(pairs[i], pairs[i + 1]);
        return o;
    }

    /** A phone's WebView, as new as the app needs. */
    @Before
    public void webView() {
        PackageInfo info = new PackageInfo();
        info.packageName = "com.google.android.webview";
        info.versionName = "140.0.1.2";
        shadowOf(RuntimeEnvironment.getApplication().getPackageManager()).installPackage(info);
        ShadowWebView.setCurrentWebViewPackage(info);
    }

    @After
    public void close() {
        if (screen != null) screen.pause().stop().destroy();
    }

    @Test
    public void startsAndKnowsWhetherAndroidBroughtItBack() {
        assertEquals(false, ask(open()::startState, new JSObject()).answer.getBool("restored"));
        close();
        assertEquals(true, ask(open(null, new Bundle())::startState, new JSObject()).answer.getBool("restored"));
    }

    @Test
    public void takesBackOnlyWhileThePageHasSomethingToClose() {
        DevicePlugin device = open();
        assertFalse(screen.get().getOnBackPressedDispatcher().hasEnabledCallbacks());
        ask(device::setBackHandled, new JSObject().put("on", true));
        assertTrue(screen.get().getOnBackPressedDispatcher().hasEnabledCallbacks());
        screen.get().getOnBackPressedDispatcher().onBackPressed();
        assertFalse(screen.get().isFinishing());
        ask(device::setBackHandled, new JSObject().put("on", false));
        assertFalse(screen.get().getOnBackPressedDispatcher().hasEnabledCallbacks());
    }

    @Test
    public void sharesAFileTheReceiverMayRead() throws JSONException {
        // An installed app holds its own signature permission for private receivers; Robolectric grants it on no SDK here.
        shadowOf(RuntimeEnvironment.getApplication())
            .grantPermissions(RuntimeEnvironment.getApplication().getPackageName() + ".DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION");
        DevicePlugin device = open();
        String id = ask(device::beginFile, with("name", "parts.csv")).answer.getString("id");
        assertNull(ask(device::appendFile, with("id", id, "data", Base64.getEncoder().encodeToString("a;b".getBytes()))).error);
        // The call answers only once the user picked an app in the chooser.
        Call shared = new Call(with("id", id, "mime", "text/csv"));
        device.shareFile(shared);
        shadowOf(Looper.getMainLooper()).idle();
        Intent chooser = shadowOf(screen.get()).getNextStartedActivityForResult().intent;
        assertNull(shared.answer);
        // Android 15 carries the same sender under a newer name.
        IntentSender picked = chooser.getParcelableExtra(Intent.EXTRA_CHOSEN_COMPONENT_INTENT_SENDER);
        if (picked == null) picked = chooser.getParcelableExtra("android.intent.extra.CHOOSER_RESULT_INTENT_SENDER");
        assertNotNull(picked);
        try {
            picked.sendIntent(screen.get(), 0, null, null, null);
        } catch (IntentSender.SendIntentException e) {
            throw new AssertionError(e);
        }
        shadowOf(Looper.getMainLooper()).idle();
        assertEquals(true, shared.answer.getBool("shared"));
        assertEquals(Intent.ACTION_CHOOSER, chooser.getAction());
        Intent send = chooser.getParcelableExtra(Intent.EXTRA_INTENT);
        Uri file = send.getParcelableExtra(Intent.EXTRA_STREAM);
        assertEquals("text/csv", send.getType());
        assertEquals("content", file.getScheme());
        assertTrue((send.getFlags() & Intent.FLAG_GRANT_READ_URI_PERMISSION) != 0);
        assertEquals(file, send.getClipData().getItemAt(0).getUri());
        // The same provider takes a photo the camera app makes for a picture field (it keeps its paths from its first use).
        File dir = screen.get().getExternalFilesDir(Environment.DIRECTORY_PICTURES);
        Uri photo = FileProvider.getUriForFile(screen.get(), screen.get().getPackageName() + ".fileprovider", new File(dir, "a.jpg"));
        assertEquals("content", photo.getScheme());
        // A chooser closed without a choice is not a share. Kept in this test: FileProvider keeps its roots between tests.
        String again = ask(device::beginFile, with("name", "parts.csv")).answer.getString("id");
        assertNull(ask(device::appendFile, with("id", again, "data", Base64.getEncoder().encodeToString("a;b".getBytes()))).error);
        Call closed = new Call(with("id", again, "mime", "text/csv"));
        device.shareFile(closed);
        shadowOf(Looper.getMainLooper()).idle();
        Intent second = shadowOf(screen.get()).getNextStartedActivityForResult().intent;
        shadowOf(screen.get()).receiveResult(second, Activity.RESULT_CANCELED, null);
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(2));
        assertEquals(false, closed.answer.getBool("shared"));
        assertNotNull(ask(device::shareFile, with("id", "../../x", "mime", "text/csv")).error);
    }

    @Test
    public void asksWhereToSave() {
        DevicePlugin device = open();
        String id = ask(device::beginFile, with("name", "parts.csv")).answer.getString("id");
        device.saveFile(new Call(with("id", id, "mime", "text/csv")));
        shadowOf(Looper.getMainLooper()).idle();
        Intent picker = shadowOf(screen.get()).getNextStartedActivityForResult().intent;
        assertEquals(Intent.ACTION_CREATE_DOCUMENT, picker.getAction());
        assertEquals("parts.csv", picker.getStringExtra(Intent.EXTRA_TITLE));
    }

    @Test
    public void opensOnlyWebLinksAndInTheBrowser() {
        DevicePlugin device = open();
        for (String url : new String[] { "", "http://x.test", "file:///data/x", "javascript:1", "intent://x" }) {
            assertNotNull(url, ask(device::openUrl, with("url", url)).error);
            assertNull(url, shadowOf(screen.get()).getNextStartedActivity());
        }
        ask(device::openUrl, with("url", "https://x.test/a#b"));
        Intent view = shadowOf(screen.get()).getNextStartedActivity();
        assertEquals("https://x.test/a#b", view.getDataString());
        assertEquals("https", view.getSelector().getScheme());
    }

    @Test
    public void readsAFileFromAnotherAppButNeverItsOwnOrAPath() throws JSONException {
        DevicePlugin device = open();
        byte[] bytes = "{\"ș\":1}".getBytes(StandardCharsets.UTF_8);
        shadowOf(screen.get().getContentResolver()).registerInputStream(Uri.parse(PNG), new ByteArrayInputStream(bytes));
        String data = ask(device::readIncoming, with("file", PNG)).answer.getString("data");
        assertEquals(new String(bytes, StandardCharsets.UTF_8), new String(Base64.getDecoder().decode(data), StandardCharsets.UTF_8));
        String own = "content://" + screen.get().getPackageName() + ".fileprovider/outgoing/x";
        for (String uri : new String[] { own, "file:///data/data/x", "" }) assertNotNull(
            uri,
            ask(device::readIncoming, with("file", uri)).error
        );
    }

    @Test
    public void aHandedOverFileIsTakenOnce() {
        Intent send = new Intent(Intent.ACTION_SEND).setType("application/json").putExtra(Intent.EXTRA_STREAM, Uri.parse(PNG));
        open(send, null);
        // The screen made again (a turn of the phone, a stopped WebView) finds a plain start.
        assertEquals(Intent.ACTION_MAIN, screen.get().getIntent().getAction());
    }

    @Test
    public void aScreenAndroidBringsBackDoesNotTakeItsFirstFileAgain() {
        Intent send = new Intent(Intent.ACTION_SEND).setType("application/json").putExtra(Intent.EXTRA_STREAM, Uri.parse(PNG));
        open(send, new Bundle());
        assertEquals(Intent.ACTION_SEND, screen.get().getIntent().getAction());
        // One handed over afterwards is a new one.
        screen.newIntent(send);
        assertEquals(Intent.ACTION_MAIN, screen.get().getIntent().getAction());
    }

    @Test
    public void whatAnotherAppThrowsDoesNotEndThisOne() {
        DevicePlugin device = open();
        shadowOf(screen.get().getContentResolver()).registerInputStreamSupplier(Uri.parse(PNG), () -> {
            throw new IllegalStateException("broken");
        });
        assertNotNull(ask(device::readIncoming, with("file", PNG)).error);
    }

    @Test
    public void theSafetyCopyAnswersThroughThePlugin() throws JSONException {
        DevicePlugin device = open();
        String uri = DevicePlugin.SAFETY_COPY;
        assertEquals(true, ask(device::folderAllowed, with("uri", uri)).answer.getBool("allowed"));
        assertNull(ask(device::makeFolder, with("uri", uri, "dir", "designs")).error);
        assertNull(ask(device::writeFolderFile, with("uri", uri, "dir", "designs", "file", "a.json", "text", "{}")).error);
        assertEquals("{}", ask(device::readFolderFile, with("uri", uri, "dir", "designs", "file", "a.json")).answer.getString("text"));
        assertEquals(1, ask(device::listFolder, with("uri", uri, "dir", "designs")).answer.getJSONArray("entries").length());
        assertNotNull(ask(device::readFolderFile, with("uri", uri, "dir", "..", "file", "x")).error);
        // A folder nobody chose.
        assertEquals(false, ask(device::folderAllowed, with("uri", "content://x/tree/y")).answer.getBool("allowed"));
        assertNotNull(ask(device::listFolder, with("uri", "content://x/tree/y")).error);
    }

    @Test
    public void fullScreenAndFeedbackAnswer() {
        DevicePlugin device = open();
        assertNull(ask(device::setFullScreen, new JSObject().put("on", true)).error);
        assertNull(ask(device::setFullScreen, new JSObject().put("on", false)).error);
        for (String kind : new String[] { "tick", "press", "confirm", "reject" }) assertNull(
            ask(device::haptic, with("kind", kind)).error
        );
    }
}
