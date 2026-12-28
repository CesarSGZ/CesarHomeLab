package app.homelab.training;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Baja e instala una versión nueva. Android solo la acepta si es esta misma app y lleva la misma firma. */
public class Instalar extends BroadcastReceiver {
    /** Siempre de la misma dirección y con la sesión del dueño: la página no elige qué se instala. */
    static void bajar(Context c, String cookie) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(Principal.CASA + "/control/entreno/Training.apk").openConnection();
        h.setInstanceFollowRedirects(false);
        h.setUseCaches(false);
        h.setConnectTimeout(15000);
        h.setReadTimeout(30000);
        if (cookie != null) h.setRequestProperty("Cookie", cookie);
        try {
            if (h.getResponseCode() != 200) throw new IOException("respuesta " + h.getResponseCode());
            try (InputStream i = h.getInputStream()) { empezar(c, i); }
        } finally { h.disconnect(); }
    }

    static void empezar(Context c, InputStream apk) throws IOException {
        PackageInstaller pi = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams q = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        q.setAppPackageName(c.getPackageName());
        int id = pi.createSession(q);
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (OutputStream o = s.openWrite("training", 0, -1)) {
                byte[] b = new byte[65536];
                for (int n; (n = apk.read(b)) > 0; ) o.write(b, 0, n);
                s.fsync(o);
            } catch (IOException e) { s.abandon(); throw e; }
            // El sistema rellena este aviso con el resultado: por eso tiene que ser modificable.
            int f = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            s.commit(PendingIntent.getBroadcast(c, 3, new Intent(c, Instalar.class), f).getIntentSender());
        }
    }

    @Override public void onReceive(Context c, Intent i) {
        int r = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (r == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirmar = i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirmar != null) c.startActivity(confirmar.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } else if (r != PackageInstaller.STATUS_SUCCESS) Principal.falloInstalar(r == PackageInstaller.STATUS_FAILURE_ABORTED);
    }
}
