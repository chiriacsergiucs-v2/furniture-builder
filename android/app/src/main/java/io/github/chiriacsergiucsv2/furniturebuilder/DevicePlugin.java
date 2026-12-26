package io.github.chiriacsergiucsv2.furniturebuilder;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.HapticFeedbackConstants;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.content.IntentCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * What the page cannot do by itself in a WebView: save, share and print files, keep a backup folder, take files and
 * links from other apps, follow Android's Back, give touch feedback and hide the system bars. It holds no furniture
 * logic. Its TypeScript side is packages/android-bridge.
 */
@CapacitorPlugin(name = "Device")
public class DevicePlugin extends Plugin {

    /** The largest file taken from another app: above the page's own import limit, which gives its own message. */
    static final int MAX_INCOMING_BYTES = 32 * 1024 * 1024;

    /** The address the page uses for the backup folder inside the app. */
    static final String SAFETY_COPY = "app:safety-copy";

    /** Files and folders, one at a time and beside Capacitor's own thread, so Back never waits for a slow folder. */
    private static final ExecutorService files = Executors.newSingleThreadExecutor();
    private OutgoingFiles outgoing;
    private BackupFolder safetyCopy;
    private FolderAccess folders;
    private OnBackPressedCallback back;
    /** The share or open call whose chooser is up, and what hears the user's choice. Main thread only. */
    private PluginCall choosing;
    private BroadcastReceiver choice;
    /** A choice is a broadcast: it may arrive just after the chooser's own result. */
    private static final long CHOICE_WAIT_MS = 1000;
    /** Kept while its print dialog is open: a WebView without a holder is collected and prints blank pages. */
    private WebView printView;

    @Override
    public void load() {
        outgoing = new OutgoingFiles(getContext().getCacheDir());
        File pictures = getContext().getExternalFilesDir(Environment.DIRECTORY_PICTURES);
        files.execute(() -> {
            long now = System.currentTimeMillis();
            outgoing.clearOld(now);
            // Photos taken for the app: it stored its own copy of each.
            if (pictures != null) OutgoingFiles.removeOlder(pictures, now - 24 * 60 * 60 * 1000L);
        });
        folders = new FolderAccess(getContext().getContentResolver());
        safetyCopy = new AppFolder(getContext().getFilesDir());
        back = new OnBackPressedCallback(false) {
            @Override
            public void handleOnBackPressed() {
                notifyListeners("back", new JSObject());
            }
        };
        getActivity().getOnBackPressedDispatcher().addCallback(getActivity(), back);
    }

    @PluginMethod
    public void startState(PluginCall call) {
        boolean restored = getActivity() instanceof MainActivity main && main.isRestored();
        call.resolve(new JSObject().put("restored", restored));
    }

    // ---- Back --------------------------------------------------------------------------------------------------------

    /** While off, Android handles Back itself, with its own preview of the home screen. */
    @PluginMethod
    public void setBackHandled(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            back.setEnabled(on);
            call.resolve();
        });
    }

    // ---- Files out ---------------------------------------------------------------------------------------------------

    @PluginMethod
    public void beginFile(PluginCall call) {
        try {
            call.resolve(new JSObject().put("id", outgoing.begin(call.getString("name"))));
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void appendFile(PluginCall call) {
        try {
            outgoing.append(call.getString("id"), Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            call.resolve();
        } catch (IOException | IllegalArgumentException e) {
            call.reject(e.getMessage(), e);
        }
    }

    /** Ask where to put the file (any place the user's file apps offer), then write it there. */
    @PluginMethod
    public void saveFile(PluginCall call) {
        try {
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(call.getString("mime", "application/octet-stream"))
                .putExtra(Intent.EXTRA_TITLE, outgoing.file(call.getString("id")).getName());
            startActivityForResult(call, intent, "fileSaved");
        } catch (IOException | ActivityNotFoundException e) {
            call.reject(e.getMessage(), e);
        }
    }

    @ActivityCallback
    private void fileSaved(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri target = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || target == null) {
            outgoing.discard(call.getString("id"));
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        // Android may have ended the app behind its save screen: the file is still written, but the page that asked is gone.
        boolean pageIsGone = !outgoing.madeNow(call.getString("id"));
        // A cloud folder may take seconds: never on the main thread.
        files.execute(() -> {
            try {
                outgoing.copyTo(call.getString("id"), resolver(), target);
                String name = displayName(target);
                if (pageIsGone) {
                    // The app's language, sent when saving started; the phone's own words without it.
                    String said = call.getString("savedText");
                    say(said == null ? getContext().getString(R.string.file_saved, name) : said.replace("{name}", name));
                }
                call.resolve(new JSObject().put("saved", true).put("name", name));
            } catch (IOException | RuntimeException e) {
                deleteQuietly(target);
                if (pageIsGone) say(call.getString("failedText", getContext().getString(R.string.file_not_saved)));
                call.reject(e.getMessage(), e);
            } finally {
                outgoing.discard(call.getString("id"));
            }
        });
    }

    @PluginMethod
    public void shareFile(PluginCall call) {
        try {
            File file = outgoing.file(call.getString("id"));
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND)
                .setType(call.getString("mime", "application/octet-stream"))
                .putExtra(Intent.EXTRA_STREAM, uri)
                .putExtra(Intent.EXTRA_SUBJECT, file.getName())
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(ClipData.newRawUri(file.getName(), uri));
            choose(call, send);
        } catch (IOException | ActivityNotFoundException | IllegalArgumentException e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void shareText(PluginCall call) {
        Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
        try {
            getActivity().startActivity(Intent.createChooser(send, null));
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject(e.getMessage(), e);
        }
    }

    /** Open a file of the app itself (the licence notices) in the phone's own viewer. */
    @PluginMethod
    public void openFile(PluginCall call) {
        try {
            File file = outgoing.file(call.getString("id"));
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent view = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, call.getString("mime", "text/plain"))
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            choose(call, view);
        } catch (IOException | ActivityNotFoundException | IllegalArgumentException e) {
            call.reject(e.getMessage(), e);
        }
    }

    /**
     * Android's chooser for `target`. The call answers `shared: true` only when the user picked an app there; a chooser
     * that closes without a choice answers `shared: false`.
     */
    private void choose(PluginCall call, Intent target) {
        getActivity().runOnUiThread(() -> {
            chosen(false);
            choosing = call;
            String action = getContext().getPackageName() + ".CHOSEN." + call.getString("id");
            BroadcastReceiver heard = new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    if (call == choosing) chosen(true);
                }
            };
            // Mutable: Android adds the chosen app to it. Named package: Android 14 refuses a mutable one without.
            int mutable = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0;
            PendingIntent picked = PendingIntent.getBroadcast(
                getContext(),
                0,
                new Intent(action).setPackage(getContext().getPackageName()),
                mutable | PendingIntent.FLAG_UPDATE_CURRENT
            );
            try {
                ContextCompat.registerReceiver(getContext(), heard, new IntentFilter(action), ContextCompat.RECEIVER_NOT_EXPORTED);
                // Kept only once registered: unregistering any other receiver throws.
                choice = heard;
                startActivityForResult(call, Intent.createChooser(target, null, picked.getIntentSender()), "chooserClosed");
            } catch (RuntimeException e) {
                forgetChoice();
                call.reject(e.getMessage(), e);
            }
        });
    }

    @ActivityCallback
    private void chooserClosed(PluginCall call, ActivityResult result) {
        if (call == null) return;
        // The result code says nothing about a choice: only the broadcast does.
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (call == choosing) chosen(false);
        }, CHOICE_WAIT_MS);
    }

    /** Answer the waiting chooser call, if there is one. */
    private void chosen(boolean shared) {
        PluginCall call = choosing;
        if (call == null) return;
        forgetChoice();
        call.resolve(new JSObject().put("shared", shared));
    }

    private void forgetChoice() {
        choosing = null;
        if (choice != null) getContext().unregisterReceiver(choice);
        choice = null;
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        Uri uri = Uri.parse(call.getString("url", ""));
        if (!"https".equals(uri.getScheme())) {
            call.reject("Only https links are opened.");
            return;
        }
        try {
            // The browser is chosen by a plain https address: this app may itself be the opener of its published pages,
            // and a link out must not come straight back.
            Intent browser = new Intent(Intent.ACTION_VIEW, Uri.fromParts("https", "", null)).addCategory(Intent.CATEGORY_BROWSABLE);
            Intent view = new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE);
            view.setSelector(browser);
            getActivity().startActivity(view);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject(e.getMessage(), e);
        }
    }

    // ---- Print -------------------------------------------------------------------------------------------------------

    /** Print the page as it stands (its print styles apply), or a page of its own from `html`. Resolves when closed. */
    @PluginMethod
    public void print(PluginCall call) {
        String name = OutgoingFiles.safeName(call.getString("name", "Furniture Builder"));
        String html = call.getString("html");
        getActivity().runOnUiThread(() -> {
            if (html == null) {
                startPrint(call, getBridge().getWebView(), name);
                return;
            }
            WebView view = new WebView(getActivity());
            // Text and tables only: no scripts, files or requests.
            view.getSettings().setJavaScriptEnabled(false);
            view.getSettings().setAllowFileAccess(false);
            view.getSettings().setBlockNetworkLoads(true);
            printView = view;
            view.setWebViewClient(
                new WebViewClient() {
                    private boolean started;

                    @Override
                    public void onPageFinished(WebView v, String url) {
                        if (started) return;
                        started = true;
                        startPrint(call, v, name);
                    }

                    /** Without this, Android would end the whole app with the hidden page. */
                    @Override
                    public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                        if (v == printView) printView = null;
                        v.destroy();
                        if (!started) call.reject("The page could not be prepared for printing.");
                        started = true;
                        return true;
                    }
                }
            );
            view.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
        });
    }

    private void startPrint(PluginCall call, WebView view, String name) {
        PrintManager manager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
        if (manager == null) {
            call.reject("This device cannot print.");
            return;
        }
        // The view's own colour fills the margins of every printed page: paper stays white.
        view.setBackgroundColor(Color.WHITE);
        PrintDocumentAdapter page = view.createPrintDocumentAdapter(name);
        PrintAttributes a4 = new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build();
        try {
            manager.print(
                name,
                new ClosingAdapter(page, () -> {
                    if (view == printView) {
                        printView.destroy();
                        printView = null;
                    }
                    ownColour(view);
                    call.resolve();
                }),
                a4
            );
        } catch (RuntimeException e) {
            ownColour(view);
            call.reject(e.getMessage(), e);
        }
    }

    /** After printing the app's own page gets its ground colour back. */
    private void ownColour(WebView view) {
        if (view == getBridge().getWebView()) view.setBackgroundColor(getContext().getColor(R.color.graphite));
    }

    /** Android's own adapter, plus word of when the print screen closed: the page may then drop its print sheet. */
    private static final class ClosingAdapter extends PrintDocumentAdapter {

        private final PrintDocumentAdapter page;
        private final Runnable closed;

        ClosingAdapter(PrintDocumentAdapter page, Runnable closed) {
            this.page = page;
            this.closed = closed;
        }

        @Override
        public void onStart() {
            page.onStart();
        }

        @Override
        public void onLayout(
            PrintAttributes before,
            PrintAttributes after,
            CancellationSignal cancel,
            LayoutResultCallback callback,
            Bundle extras
        ) {
            page.onLayout(before, after, cancel, callback, extras);
        }

        @Override
        public void onWrite(PageRange[] pages, ParcelFileDescriptor to, CancellationSignal cancel, WriteResultCallback callback) {
            page.onWrite(pages, to, cancel, callback);
        }

        @Override
        public void onFinish() {
            page.onFinish();
            closed.run();
        }
    }

    // ---- Files and links in ------------------------------------------------------------------------------------------

    /** A file or text another app handed over. Kept until the page takes it: at a cold start it is not listening yet. */
    @Override
    protected void handleOnNewIntent(Intent intent) {
        // A screen Android brings back starts with the intent it was first opened with: that one was handled then.
        if (getActivity() instanceof MainActivity main && main.isBeingRestored()) return;
        JSObject in = incoming(intent);
        if (in == null) return;
        // Taken: a screen made again must not open it twice.
        getActivity().setIntent(new Intent(Intent.ACTION_MAIN));
        files.execute(() -> {
            // The other app answers for its file's name, perhaps slowly.
            if (in.getString("file") != null) in.put("name", displayName(Uri.parse(in.getString("file"))));
            getActivity().runOnUiThread(() -> notifyListeners("incoming", in, true));
        });
    }

    private JSObject incoming(Intent intent) {
        if (intent == null || intent.getAction() == null) return null;
        // Reopened from Recents: the same intent comes again, and was handled the first time.
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return null;
        Uri uri = null;
        if (Intent.ACTION_VIEW.equals(intent.getAction())) uri = intent.getData();
        else if (Intent.ACTION_SEND.equals(intent.getAction())) {
            uri = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri.class);
            String text = intent.getStringExtra(Intent.EXTRA_TEXT);
            if (uri == null && text != null) return new JSObject().put("text", text);
        }
        if (uri == null) return null;
        if (!ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) {
            // file: could name the app's own data; only the web and sign-in links the manifest lists get here.
            return ContentResolver.SCHEME_FILE.equals(uri.getScheme()) ? null : new JSObject().put("url", uri.toString());
        }
        return new JSObject().put("file", uri.toString());
    }

    @PluginMethod
    public void readIncoming(PluginCall call) {
        Uri uri = Uri.parse(call.getString("file", ""));
        // The app's own provider only holds outgoing files; nothing of it is read back.
        if (!ContentResolver.SCHEME_CONTENT.equals(uri.getScheme()) || (getContext().getPackageName() + ".fileprovider").equals(uri.getAuthority())) {
            call.reject("Not a file from another app.");
            return;
        }
        files.execute(() -> read(call, uri));
    }

    private void read(PluginCall call, Uri uri) {
        try (InputStream in = resolver().openInputStream(uri)) {
            if (in == null) throw new IOException("The file cannot be read.");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[64 * 1024];
            for (int n; (n = in.read(buffer)) > 0;) {
                if (out.size() + n > MAX_INCOMING_BYTES) {
                    call.reject("The file is too large.", "TOO_LARGE");
                    return;
                }
                out.write(buffer, 0, n);
            }
            call.resolve(new JSObject().put("data", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)));
        } catch (OutOfMemoryError e) {
            call.reject("The file is too large.", "TOO_LARGE");
        } catch (IOException | RuntimeException e) {
            // Whatever the other app throws ends here.
            call.reject(e.getMessage(), e);
        }
    }

    // ---- Backup folder -----------------------------------------------------------------------------------------------

    /** `keep`: the automatic backup's folder, remembered; without it the folder is only read once, for a restore. */
    @PluginMethod
    public void pickFolder(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION |
            Intent.FLAG_GRANT_WRITE_URI_PERMISSION |
            Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
        );
        String again = call.getString("uri");
        if (again != null) intent.putExtra(
            DocumentsContract.EXTRA_INITIAL_URI,
            Uri.parse(again)
        );
        try {
            startActivityForResult(call, intent, "folderPicked");
        } catch (ActivityNotFoundException e) {
            call.reject(e.getMessage(), e);
        }
    }

    @ActivityCallback
    private void folderPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri tree = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || tree == null) {
            call.resolve(new JSObject().put("cancelled", true));
            return;
        }
        files.execute(() -> {
            try {
                if (Boolean.TRUE.equals(call.getBoolean("keep", false))) folders.keep(tree, false);
                call.resolve(new JSObject().put("uri", tree.toString()).put("name", folders.name(tree)));
            } catch (RuntimeException e) {
                call.reject(e.getMessage(), e);
            }
        });
    }

    /** The folder is the backup's from now on: the access to the ones before it is given up. */
    @PluginMethod
    public void useFolder(PluginCall call) {
        files.execute(() -> {
            try {
                folders.keep(Uri.parse(call.getString("uri", "")), true);
                call.resolve();
            } catch (RuntimeException e) {
                call.reject(e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void folderAllowed(PluginCall call) {
        String uri = call.getString("uri", "");
        call.resolve(new JSObject().put("allowed", SAFETY_COPY.equals(uri) || folders.allowed(Uri.parse(uri))));
    }

    @PluginMethod
    public void listFolder(PluginCall call) {
        folder(call, (folder) -> {
            JSArray entries = new JSArray();
            for (BackupFolder.Entry e : folder.list(call.getString("dir")))
                entries.put(new JSObject().put("name", e.name()).put("directory", e.directory()).put("size", e.size()));
            return new JSObject().put("entries", entries);
        });
    }

    @PluginMethod
    public void makeFolder(PluginCall call) {
        folder(call, (folder) -> {
            folder.makeDir(call.getString("dir"));
            return new JSObject();
        });
    }

    @PluginMethod
    public void readFolderFile(PluginCall call) {
        folder(call, (folder) -> new JSObject().put("text", folder.read(call.getString("dir"), call.getString("file"))));
    }

    @PluginMethod
    public void writeFolderFile(PluginCall call) {
        folder(call, (folder) -> {
            folder.write(call.getString("dir"), call.getString("file"), call.getString("text", ""));
            return new JSObject();
        });
    }

    @PluginMethod
    public void deleteFolderFile(PluginCall call) {
        folder(call, (folder) -> {
            folder.delete(call.getString("dir"), call.getString("file"));
            return new JSObject();
        });
    }

    private interface FolderWork {
        JSObject on(BackupFolder folder) throws IOException;
    }

    private void folder(PluginCall call, FolderWork work) {
        String uri = call.getString("uri");
        if (uri == null) {
            call.reject("No folder given.");
            return;
        }
        files.execute(() -> {
            try {
                call.resolve(work.on(SAFETY_COPY.equals(uri) ? safetyCopy : folders.open(Uri.parse(uri))));
            } catch (IOException | RuntimeException e) {
                call.reject(e.getMessage() == null ? "The folder cannot be used." : e.getMessage(), e);
            }
        });
    }

    // ---- Feel and screen ---------------------------------------------------------------------------------------------

    /** Android's own feedback, so the user's system setting for touch feedback decides. */
    @PluginMethod
    public void haptic(PluginCall call) {
        int kind = hapticConstant(call.getString("kind", "tick"));
        getActivity().runOnUiThread(() -> {
            getBridge().getWebView().performHapticFeedback(kind);
            call.resolve();
        });
    }

    static int hapticConstant(String kind) {
        boolean r = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R;
        switch (kind) {
            case "confirm":
                return r ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.VIRTUAL_KEY;
            case "reject":
                return r ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS;
            case "press":
                return HapticFeedbackConstants.LONG_PRESS;
            default:
                return HapticFeedbackConstants.CLOCK_TICK;
        }
    }

    /** Full screen: the system bars go, and a swipe from the edge shows them for a moment. */
    @PluginMethod
    public void setFullScreen(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(
                getActivity().getWindow(),
                getActivity().getWindow().getDecorView()
            );
            bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (on) bars.hide(WindowInsetsCompat.Type.systemBars());
            else bars.show(WindowInsetsCompat.Type.systemBars());
            call.resolve();
        });
    }

    /** The app is leaving the screen, and may be stopped without another word: the page writes what waits. */
    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        notifyListeners("pause", new JSObject());
    }

    @Override
    protected void handleOnDestroy() {
        if (printView != null) printView.destroy();
        printView = null;
        forgetChoice();
        super.handleOnDestroy();
    }

    // ---- Shared ------------------------------------------------------------------------------------------------------

    private void say(String text) {
        Context app = getContext().getApplicationContext();
        new Handler(Looper.getMainLooper()).post(() -> Toast.makeText(app, text, Toast.LENGTH_LONG).show());
    }

    private ContentResolver resolver() {
        return getContext().getContentResolver();
    }

    private String displayName(Uri uri) {
        try (Cursor c = resolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (RuntimeException e) {
            // A provider without names: the last part of the address will do.
        }
        String last = uri.getLastPathSegment();
        return last == null ? "file" : last;
    }

    /** A save that failed half way leaves no broken file behind. */
    private void deleteQuietly(Uri uri) {
        try {
            DocumentsContract.deleteDocument(resolver(), uri);
        } catch (IOException | RuntimeException e) {
            // The place does not allow it.
        }
    }
}
