package com.nudge.app;

import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ScreenTimePlugin.class);
        registerPlugin(OcrPlugin.class);
        registerPlugin(StepSensorPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // It's an app, not a web page: no pinch zoom, no zoom buttons, no sideways overscroll glow.
        WebView web = getBridge().getWebView();
        WebSettings s = web.getSettings();
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.setHorizontalScrollBarEnabled(false);
    }
}
