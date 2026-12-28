package app.homelab.training;

import static org.junit.Assert.*;
import static org.robolectric.Shadows.shadowOf;

import android.app.*;
import android.content.*;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.webkit.*;
import java.io.ByteArrayInputStream;
import java.util.*;
import org.junit.*;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.annotation.Config;

@RunWith(RobolectricTestRunner.class) @Config(sdk = {30, 34, 36})
public class AppTest {
    Principal abrir() { return Robolectric.buildActivity(Principal.class).setup().get(); }
    void espera(Principal p) { shadowOf(p.getMainLooper()).idle(); }

    static WebResourceRequest pide(String u, boolean principal) { return new WebResourceRequest() {
        public Uri getUrl() { return Uri.parse(u); } public boolean isForMainFrame() { return principal; } public boolean isRedirect() { return false; }
        public boolean hasGesture() { return false; } public String getMethod() { return "GET"; } public Map<String, String> getRequestHeaders() { return new HashMap<>(); } }; }

    /** Android lo dibuja de verdad: hay corazón morado, mancuerna clara y nada transparente. Con -Dicono=<png> guarda la imagen. */
    @Test @Config(sdk = 34) @org.robolectric.annotation.GraphicsMode(org.robolectric.annotation.GraphicsMode.Mode.NATIVE) public void elIconoSeDibuja() throws Exception {
        android.content.pm.PackageManager pm = RuntimeEnvironment.getApplication().getPackageManager(); ApplicationInfo yo = RuntimeEnvironment.getApplication().getApplicationInfo();
        assertEquals("César Health", yo.loadLabel(pm).toString());
        android.graphics.drawable.AdaptiveIconDrawable d = (android.graphics.drawable.AdaptiveIconDrawable) RuntimeEnvironment.getApplication().getDrawable(R.mipmap.icono);
        assertNotNull(d.getMonochrome());
        android.graphics.Bitmap b = android.graphics.Bitmap.createBitmap(432, 432, android.graphics.Bitmap.Config.ARGB_8888); d.setBounds(0, 0, 432, 432); d.draw(new android.graphics.Canvas(b));
        assertTrue(android.graphics.Color.red(b.getPixel(216, 210)) > 200); assertTrue(android.graphics.Color.blue(b.getPixel(216, 150)) > 230);
        if (System.getProperty("icono") != null) try (java.io.OutputStream o = new java.io.FileOutputStream(System.getProperty("icono"))) { b.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, o); }
    }

    @Test public void abreTraining() {
        Principal p = abrir();
        assertEquals("https://cesar-solla.pages.dev/control/entreno/", shadowOf(p.web).getLastLoadedUrl());
        assertTrue(p.web.getSettings().getJavaScriptEnabled() && p.web.getSettings().getDomStorageEnabled());
        assertFalse(p.web.getSettings().getAllowFileAccess());
    }

    @Test public void dentroSoloEntraTraining() {
        Principal p = abrir(); Principal.Cliente c = p.new Cliente();
        assertFalse(c.shouldOverrideUrlLoading(null, pide("https://cesar-solla.pages.dev/control/login?app=entreno", true)));
        assertTrue(c.shouldOverrideUrlLoading(null, pide("https://accounts.google.com/o/oauth2/v2/auth?x=1", true)));
        Intent i = shadowOf(p).getNextStartedActivity(); assertEquals(Intent.ACTION_VIEW, i.getAction()); assertEquals("accounts.google.com", i.getData().getHost());
        for (String malo : new String[]{"https://cesar-solla.pages.dev.malo.com/", "https://cesar-solla.pages.dev@malo.com/", "http://cesar-solla.pages.dev/", "https://cesar-solla.pages.dev:8443/"}) { assertTrue(malo, c.shouldOverrideUrlLoading(null, pide(malo, true))); assertNotNull(shadowOf(p).getNextStartedActivity()); }
        assertTrue(c.shouldOverrideUrlLoading(null, pide("intent://x#Intent;end", true))); assertNull(shadowOf(p).getNextStartedActivity());
        assertTrue(c.shouldOverrideUrlLoading(null, pide("https://malo.com/", false))); assertNull(shadowOf(p).getNextStartedActivity());
    }

    @Test public void sinRedLaPrimeraVezLoDice() {
        Principal p = abrir(); Principal.Cliente c = p.new Cliente();
        c.onReceivedError(p.web, pide("https://cesar-solla.pages.dev/x.js", false), null); assertNull(shadowOf(p.web).getLastLoadDataWithBaseURL());
        c.onReceivedError(p.web, pide(Principal.INICIO, true), null); assertTrue(shadowOf(p.web).getLastLoadDataWithBaseURL().data.contains("Sin conexión"));
    }

    @Test public void siLaPaginaMuereVuelveAAbrirse() {
        Principal p = abrir(); WebView vieja = p.web;
        assertTrue(p.new Cliente().onRenderProcessGone(vieja, null)); assertNotSame(vieja, p.web); assertEquals(Principal.INICIO, shadowOf(p.web).getLastLoadedUrl());
    }

    @Test public void elDescansoPitaAunqueLaAppNoEsteDelante() {
        Principal p = abrir(); NotificationManager nm = p.getSystemService(NotificationManager.class); AlarmManager am = p.getSystemService(AlarmManager.class);
        long antes = System.currentTimeMillis();
        p.new Puente().descanso(90, "Bench Press, serie 2"); espera(p);
        assertEquals("Descanso", shadowOf(shadowOf(nm).getNotification(1)).getContentTitle());
        org.robolectric.shadows.ShadowAlarmManager.ScheduledAlarm a = shadowOf(am).getNextScheduledAlarm();
        assertNotNull(a); assertTrue(Math.abs(a.getTriggerAtMs() - antes - 90000) < 5000);
        new FinDescanso().onReceive(p, shadowOf(a.operation).getSavedIntent());
        Notification n = shadowOf(nm).getNotification(2);
        assertNull(shadowOf(nm).getNotification(1)); assertEquals("Bench Press, serie 2", shadowOf(n).getContentText());
        NotificationChannel c = nm.getNotificationChannel(n.getChannelId());
        assertEquals(NotificationManager.IMPORTANCE_HIGH, c.getImportance()); assertTrue(c.shouldVibrate() && c.getSound() != null);
        assertEquals(android.media.AudioAttributes.USAGE_ALARM, c.getAudioAttributes().getUsage());
    }

    @Test public void soloHayUnDescansoYSePuedeSaltar() {
        Principal p = abrir(); AlarmManager am = p.getSystemService(AlarmManager.class);
        p.new Puente().descanso(90, "A"); p.new Puente().descanso(120, "B"); espera(p); assertEquals(1, shadowOf(am).getScheduledAlarms().size());
        p.new Puente().cancelar(); espera(p);
        assertEquals(0, shadowOf(am).getScheduledAlarms().size()); assertNull(shadowOf(p.getSystemService(NotificationManager.class)).getNotification(1));
    }

    @Test public void sinPermisoDeAvisosNoFalla() {
        Principal p = abrir(); shadowOf(p.getSystemService(NotificationManager.class)).setNotificationsEnabled(false);
        new FinDescanso().onReceive(p, new Intent().putExtra("t", "x"));
        assertTrue(shadowOf(p.getSystemService(android.os.Vibrator.class)).isVibrating());
    }

    @Test public void actualizarAbreLaConfirmacionDelSistema() throws Exception {
        Principal p = abrir(); byte[] apk = new byte[200000]; new Random(1).nextBytes(apk);
        Instalar.empezar(p, new ByteArrayInputStream(apk)); espera(p);
        List<PackageInstaller.SessionInfo> l = p.getPackageManager().getPackageInstaller().getAllSessions();
        assertEquals(1, l.size()); assertEquals("app.homelab.training", l.get(0).getAppPackageName());
        while (shadowOf(p).getNextStartedActivity() != null) { }
        new Instalar().onReceive(p, new Intent().putExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_PENDING_USER_ACTION).putExtra(Intent.EXTRA_INTENT, new Intent("confirmar.prueba")));
        assertEquals("confirmar.prueba", shadowOf(p).getNextStartedActivity().getAction());
        new Instalar().onReceive(p, new Intent().putExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE_ABORTED)); espera(p);
        assertTrue(shadowOf(p.web).getLastEvaluatedJavascript().contains("falloInstalar(true)"));
    }

    @Test public void pideElPermisoDeInstalar() {
        Principal p = abrir(); p.new Puente().pedirPermiso(); espera(p);
        assertEquals("package:app.homelab.training", shadowOf(p).getNextStartedActivity().getDataString());
    }

    @Test public void eligeFicherosYElTemaCambiaLasBarras() {
        Principal p = abrir(); Uri[][] r = {null};
        assertTrue(p.new Ventanas().onShowFileChooser(p.web, u -> r[0] = u, null));
        p.onActivityResult(7, Activity.RESULT_OK, new Intent().setData(Uri.parse("content://x/libra.csv"))); assertEquals("content://x/libra.csv", r[0][0].toString());
        assertNull(Principal.elegidos(Activity.RESULT_CANCELED, null));
        p.new Puente().tema(false); espera(p); assertEquals(p.getColor(R.color.fondo_dia), p.getWindow().getStatusBarColor());
    }

    @Test public void atrasNoCierraLaApp() { Principal p = abrir(); p.onBackPressed(); espera(p); assertFalse(p.isFinishing()); }
}
