package com.arvind.copperline;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Full-screen host for the game page that ships inside the app. No internet permission: it runs offline. */
public class MainActivity extends Activity {
  private WebView web;
  private Pad pad;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    if (Build.VERSION.SDK_INT >= 28) {
      WindowManager.LayoutParams p = getWindow().getAttributes();
      p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
      getWindow().setAttributes(p);
    }
    pad = new Pad(this);
    web = new WebView(this);
    web.addJavascriptInterface(pad, "CopperPad"); // only the page inside the app is ever loaded
    web.setBackgroundColor(0xFF17120F);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setVerticalScrollBarEnabled(false);
    web.setHorizontalScrollBarEnabled(false);
    web.setLongClickable(false);
    web.setOnLongClickListener(v -> true);
    web.setHapticFeedbackEnabled(false);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setTextZoom(100);
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onConsoleMessage(ConsoleMessage m) {
        Log.i("Copperline", m.messageLevel() + " " + m.message() + " @" + m.lineNumber());
        return true;
      }
    });
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
        recreate(); // the phone ran out of graphics memory: reload instead of crashing
        return true;
      }
      @Override public void onPageFinished(WebView v, String url) { Log.i("Copperline", "page ready"); }
    });
    web.setOnCapturedPointerListener((v, e) -> pad.captured(e));
    pad.onPlaying = this::pointer;
    setContentView(web);
    web.loadUrl("file:///android_asset/index.html");
    web.requestFocus();
  }

  /** While the game is played, a controller that also is a mouse must not push a pointer about. */
  private void pointer() {
    boolean want = pad.wantsPointer() && pad.isPlaying() && hasWindowFocus();
    if (want && !web.hasPointerCapture()) web.requestPointerCapture(); else if (!want && web.hasPointerCapture()) web.releasePointerCapture();
  }

  private void hideBars() {
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      WindowInsetsController c = getWindow().getInsetsController();
      if (c != null) {
        c.hide(WindowInsets.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
      }
    } else {
      getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
          | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
          | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
  }

  @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) { hideBars(); pointer(); } else pad.release(); }
  @Override protected void onPause() { pad.release(); web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); hideBars(); }
  @Override protected void onDestroy() { pad.close(); web.destroy(); super.onDestroy(); }

  @Override public boolean dispatchKeyEvent(android.view.KeyEvent e) { return pad.key(e) || super.dispatchKeyEvent(e); }
  @Override public boolean dispatchTouchEvent(android.view.MotionEvent e) { return pad.touch(e, Math.max(1, web.getWidth()), Math.max(1, web.getHeight())) || super.dispatchTouchEvent(e); }
  @Override public boolean dispatchGenericMotionEvent(android.view.MotionEvent e) { return pad.motion(e) || super.dispatchGenericMotionEvent(e); }

  @Override public void onBackPressed() {
    if (android.os.SystemClock.uptimeMillis() - pad.lastEvent < 700) { Log.i("Copperline", "back from the controller ignored"); return; }
    web.evaluateJavascript("window.onAppBack?window.onAppBack():1", r -> { if ("1".equals(r)) finish(); });
  }
}
