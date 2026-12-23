package io.github.pitchybird.game;

import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // The system back button walks the app's own history (close a dialog, pause, go home) before leaving.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView web = getBridge().getWebView();
                if (web.canGoBack()) web.goBack();
                else moveTaskToBack(true);
            }
        });
    }

    @Override
    protected void load() {
        super.load();
        getBridge().getWebView().addJavascriptInterface(new Screen(), "PitchyScreen");
    }

    // Reported to the page directly, so that the microphone surely closes in the background (see away.js).
    @Override
    public void onStop() {
        tell("pitchy-away");
        super.onStop();
    }

    @Override
    public void onStart() {
        super.onStart();
        tell("pitchy-back");
    }

    private void tell(String event) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        getBridge().getWebView().evaluateJavascript("window.dispatchEvent(new Event('" + event + "'))", null);
    }

    /** Lets a round keep the screen on: nobody touches it while playing the violin. */
    private class Screen {

        @JavascriptInterface
        public void keepOn(boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
    }
}
