package app.homelab.training;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;

/** El descanso: cuenta atrás en las notificaciones y pitido al acabar, aunque el móvil esté bloqueado. */
final class Descanso {
    static final String CUENTA = "cuenta", FIN = "fin";
    static final long[] VIBRA = {0, 250, 120, 250, 120, 400};

    static AudioAttributes sonido() { return new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(); }

    static NotificationManager avisos(Context c) { return c.getSystemService(NotificationManager.class); }

    static void canales(Context c) {
        NotificationChannel a = new NotificationChannel(CUENTA, "Cuenta atrás del descanso", NotificationManager.IMPORTANCE_LOW);
        a.setShowBadge(false);
        NotificationChannel b = new NotificationChannel(FIN, "Fin del descanso", NotificationManager.IMPORTANCE_HIGH);
        b.setSound(Uri.parse("android.resource://" + c.getPackageName() + "/" + R.raw.pitido), sonido());
        b.enableVibration(true);
        b.setVibrationPattern(VIBRA);
        b.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        avisos(c).createNotificationChannel(a);
        avisos(c).createNotificationChannel(b);
    }

    static PendingIntent abrir(Context c) { return PendingIntent.getActivity(c, 1, new Intent(c, Principal.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); }

    static PendingIntent fin(Context c, String t) { return PendingIntent.getBroadcast(c, 2, new Intent(c, FinDescanso.class).putExtra("t", t), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); }

    static void empezar(Context c, int segundos, String siguiente) {
        long ms = Math.max(1, Math.min(segundos, 1800)) * 1000L, cuando = System.currentTimeMillis() + ms;
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent p = fin(c, siguiente);
        avisos(c).cancel(2);
        if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cuando, p);
        else am.setAlarmClock(new AlarmManager.AlarmClockInfo(cuando, abrir(c)), p);
        avisos(c).notify(1, new Notification.Builder(c, CUENTA).setSmallIcon(R.drawable.aviso).setColor(0xFF7CC0F5).setContentTitle("Descanso").setContentText("Luego: " + siguiente)
                .setWhen(cuando).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true).setOngoing(true).setTimeoutAfter(ms).setContentIntent(abrir(c)).build());
    }

    static void cancelar(Context c) {
        c.getSystemService(AlarmManager.class).cancel(fin(c, ""));
        avisos(c).cancel(1);
        avisos(c).cancel(2);
    }
}
