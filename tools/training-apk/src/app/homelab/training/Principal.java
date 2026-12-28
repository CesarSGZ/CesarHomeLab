package app.homelab.training;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Una sola pantalla: Training, el mismo de la web. Aquí solo está lo que un navegador no puede hacer. */
public class Principal extends Activity {
    static final String CASA = "https://cesar-solla.pages.dev", INICIO = CASA + "/control/entreno/";
    static Principal viva;
    WebView web;
    ValueCallback<Uri[]> ficheros;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        viva = this;
        Descanso.canales(this);
        montar();
    }

    void montar() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fondo));
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        WebSettings a = web.getSettings();
        a.setJavaScriptEnabled(true);
        a.setDomStorageEnabled(true);
        a.setAllowFileAccess(false);
        a.setAllowContentAccess(false);
        a.setMediaPlaybackRequiresUserGesture(false);
        a.setTextZoom(100);
        web.setWebViewClient(new Cliente());
        web.setWebChromeClient(new Ventanas());
        web.addJavascriptInterface(new Puente(), "Android");
        setContentView(web);
        web.loadUrl(INICIO);
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.atras ? window.atras() : false", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    // La sesión se guarda en cuanto se sale: así no la pide otra vez si el sistema cierra la app.
    @Override protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); }

    @Override protected void onDestroy() { if (viva == this) viva = null; web.destroy(); super.onDestroy(); }

    @Override protected void onActivityResult(int q, int r, Intent d) {
        super.onActivityResult(q, r, d);
        if (q != 7 || ficheros == null) return;
        ficheros.onReceiveValue(elegidos(r, d));
        ficheros = null;
    }

    static Uri[] elegidos(int r, Intent d) {
        if (r != RESULT_OK || d == null) return null;
        if (d.getClipData() == null) return d.getData() == null ? null : new Uri[]{d.getData()};
        Uri[] l = new Uri[d.getClipData().getItemCount()];
        for (int i = 0; i < l.length; i++) l[i] = d.getClipData().getItemAt(i).getUri();
        return l;
    }

    static boolean esCasa(Uri u) { return "https".equals(u.getScheme()) && Uri.parse(CASA).getAuthority().equals(u.getAuthority()); }

    static void falloInstalar(boolean cancelada) {
        Principal p = viva;
        if (p != null) p.runOnUiThread(() -> p.web.evaluateJavascript("window.falloInstalar && window.falloInstalar(" + cancelada + ")", null));
    }

    class Puente {
        @JavascriptInterface public int version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (android.content.pm.PackageManager.NameNotFoundException e) { return 0; }
        }
        @JavascriptInterface public boolean puedeInstalar() { return getPackageManager().canRequestPackageInstalls(); }
        @JavascriptInterface public void pedirPermiso() { runOnUiThread(() -> startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())))); }
        @JavascriptInterface public void actualizar() {
            String cookie = CookieManager.getInstance().getCookie(INICIO);
            new Thread(() -> { try { Instalar.bajar(Principal.this, cookie); } catch (Exception e) { falloInstalar(false); } }).start();
        }
        @JavascriptInterface public void tema(boolean noche) {
            runOnUiThread(() -> {
                int c = getColor(noche ? R.color.fondo : R.color.fondo_dia);
                getWindow().setStatusBarColor(c);
                getWindow().setNavigationBarColor(c);
                web.setBackgroundColor(c);
                getWindow().getDecorView().setSystemUiVisibility(noche ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
            });
        }
        @JavascriptInterface public void descanso(int segundos, String siguiente) {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0) requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1);
                Descanso.empezar(Principal.this, segundos, siguiente);
            });
        }
        @JavascriptInterface public void cancelar() { runOnUiThread(() -> Descanso.cancelar(Principal.this)); }
    }

    class Ventanas extends WebChromeClient {
        /** Para traer los CSV de Libra o MyFitnessPal. */
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> r, FileChooserParams q) {
            if (ficheros != null) ficheros.onReceiveValue(null);
            ficheros = r;
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            try { startActivityForResult(i, 7); return true; } catch (ActivityNotFoundException e) { ficheros = null; return false; }
        }
    }

    class Cliente extends WebViewClient {
        /** Lo de fuera (el permiso de Google, enlaces) se abre en el navegador: aquí dentro solo entra Training. */
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
            if (esCasa(q.getUrl())) return false;
            String s = q.getUrl().getScheme();
            if (q.isForMainFrame() && ("https".equals(s) || "http".equals(s))) try { startActivity(new Intent(Intent.ACTION_VIEW, q.getUrl())); } catch (ActivityNotFoundException e) { /* sin navegador */ }
            return true;
        }

        /** Solo pasa sin red y sin haberla abierto nunca: después la página se guarda en el móvil. */
        @Override public void onReceivedError(WebView v, WebResourceRequest q, WebResourceError e) {
            if (!q.isForMainFrame()) return;
            v.loadDataWithBaseURL(INICIO, "<!doctype html><meta name=viewport content='width=device-width'><body style='margin:0;height:100vh;display:grid;place-content:center;text-align:center;background:#121a2a;color:#eef3f8;font:16px sans-serif'><h1 style='font-size:24px'>Sin conexión</h1><p>La primera vez hace falta internet.</p><a href='" + INICIO + "' style='padding:14px;border-radius:14px;background:#4e99d4;color:#0f1a2d;font-weight:700;text-decoration:none'>Reintentar</a>", "text/html", "utf-8", null);
        }

        /** Si Android mata la página por falta de memoria, se vuelve a abrir en vez de cerrarse la app. */
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            v.destroy();
            montar();
            return true;
        }
    }
}
