package io.github.chiriacsergiucsv2.furniturebuilder;

import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import java.util.ArrayDeque;

/** The one screen: the web app from the assets, in Capacitor's WebView, with this app's own {@link DevicePlugin}. */
public class MainActivity extends BridgeActivity {

    /** When the last pages died, newest last: one that dies at every start is not started for ever. */
    private static final ArrayDeque<Long> deaths = new ArrayDeque<>();

    private boolean restored;
    private boolean creating;

    /** Android stopped the app in the background and now brings it back: the page returns to where the user was. */
    boolean isRestored() {
        return restored;
    }

    /** While the screen is being made again: the intent it holds is an old one. */
    boolean isBeingRestored() {
        return creating && restored;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        restored = savedInstanceState != null;
        registerPlugin(DevicePlugin.class);
        creating = true;
        super.onCreate(savedInstanceState);
        creating = false;
        if (getBridge() == null) return; // No WebView on this device: Capacitor shows its own message.
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        getBridge().addWebViewListener(
            new WebViewListener() {
                /**
                 * Android may stop the WebView's process when memory is short, usually while the app is in the
                 * background. The saved work is in storage, so the screen is made again instead of the app closing.
                 */
                @Override
                public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                    long now = SystemClock.elapsedRealtime();
                    deaths.add(now);
                    while (deaths.peek() < now - 60_000) deaths.remove();
                    if (deaths.size() > 3) return false; // Android closes the app.
                    recreate();
                    return true;
                }
            }
        );
    }
}
