package dev.nerdwatch.android;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.webkit.CookieManager;
import android.webkit.URLUtil;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;

/**
 * Casca nativa do nerd-watch: o servidor (desktop ou caseiro) é que serve o app, então aqui só há um WebView, a
 * tela de endereço do servidor e o que o navegador comum não faz bem: tela cheia em paisagem, tela sempre ligada
 * durante o vídeo e retomada sem pedir gesto.
 */
public class MainActivity extends Activity {
    private static final String PREFS = "nerd-watch";
    private static final String KEY_SERVER = "server";
    private static final String ACTION_CHANGE_SERVER = "dev.nerdwatch.android.CHANGE_SERVER";

    private SharedPreferences prefs;
    private WebView web;
    private String server;
    private View customView;
    private WebChromeClient.CustomViewCallback customCallback;
    private int previousOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        server = prefs.getString(KEY_SERVER, null);
        if (server == null || ACTION_CHANGE_SERVER.equals(getIntent().getAction())) showSetup(null);
        else showWeb();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (ACTION_CHANGE_SERVER.equals(intent.getAction())) showSetup(null);
    }

    private void showSetup(String error) {
        destroyWeb();
        setContentView(R.layout.setup);
        TextView message = findViewById(R.id.message);
        EditText url = findViewById(R.id.url);
        Button connect = findViewById(R.id.connect);
        if (error != null) {
            ((TextView) findViewById(R.id.title)).setText(R.string.error_title);
            message.setText(error);
        }
        if (server != null) url.setText(server);
        Runnable submit = () -> {
            String normalized = ServerUrl.normalize(url.getText().toString());
            if (normalized == null) {
                url.setError(getString(R.string.setup_invalid));
                return;
            }
            server = normalized;
            prefs.edit().putString(KEY_SERVER, normalized).apply();
            showWeb();
        };
        connect.setOnClickListener(v -> submit.run());
        url.setOnEditorActionListener((v, actionId, event) -> {
            if (actionId != EditorInfo.IME_ACTION_GO) return false;
            submit.run();
            return true;
        });
    }

    private void showError(String detail) {
        showSetup(detail);
        Button retry = findViewById(R.id.connect);
        retry.setText(R.string.error_retry);
        retry.setOnClickListener(v -> showWeb());
        Button change = findViewById(R.id.secondary);
        change.setVisibility(View.VISIBLE);
        change.setOnClickListener(v -> showSetup(null));
    }

    private void showWeb() {
        destroyWeb();
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.nw_bg));
        setContentView(web, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " NerdWatchAndroid/" + BuildConfig.VERSION_NAME);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.setDownloadListener((downloadUrl, userAgent, disposition, mime, length) -> download(downloadUrl, userAgent, disposition, mime));
        web.loadUrl(server);
    }

    private void destroyWeb() {
        if (web == null) return;
        ((ViewGroup) web.getParent()).removeView(web);
        web.destroy();
        web = null;
    }

    private void download(String url, String userAgent, String disposition, String mime) {
        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
        request.setMimeType(mime);
        request.addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url));
        request.addRequestHeader("User-Agent", userAgent);
        request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
        request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, URLUtil.guessFileName(url, disposition, mime));
        ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(request);
        Toast.makeText(this, R.string.download_started, Toast.LENGTH_SHORT).show();
    }

    @Override
    public void onBackPressed() {
        if (customView != null) {
            exitFullscreenVideo();
        } else if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        destroyWeb();
        super.onDestroy();
    }

    private void enterFullscreenVideo(View view, WebChromeClient.CustomViewCallback callback) {
        if (customView != null) {
            callback.onCustomViewHidden();
            return;
        }
        customView = view;
        customCallback = callback;
        previousOrientation = getRequestedOrientation();
        // Paisagem pelo sensor: o vídeo preenche a TV ao espelhar a tela do Android (Smart View / Transmitir).
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        ((FrameLayout) getWindow().getDecorView()).addView(view, new FrameLayout.LayoutParams(-1, -1));
    }

    private void exitFullscreenVideo() {
        if (customView == null) return;
        ((FrameLayout) getWindow().getDecorView()).removeView(customView);
        customView = null;
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
        setRequestedOrientation(previousOrientation);
        if (customCallback != null) customCallback.onCustomViewHidden();
        customCallback = null;
    }

    private final class Chrome extends WebChromeClient {
        @Override
        public void onShowCustomView(View view, CustomViewCallback callback) {
            enterFullscreenVideo(view, callback);
        }

        @Override
        public void onHideCustomView() {
            exitFullscreenVideo();
        }
    }

    private final class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            String target = request.getUrl().toString();
            if (!request.isForMainFrame() || ServerUrl.sameOrigin(server, target)) return false;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl()));
            } catch (ActivityNotFoundException ignored) {
                // Sem app para o link: segue sem abrir, melhor que sair do servidor.
            }
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) showError(error.getDescription() + "\n" + server);
        }
    }
}
