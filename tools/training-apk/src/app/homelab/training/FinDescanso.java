package app.homelab.training;

import android.app.Notification;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.MediaPlayer;
import android.os.VibrationEffect;
import android.os.Vibrator;

/** Suena al acabar el descanso. */
public class FinDescanso extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        Descanso.canales(c);
        Descanso.avisos(c).cancel(1);
        if (Descanso.avisos(c).areNotificationsEnabled()) {
            Descanso.avisos(c).notify(2, new Notification.Builder(c, Descanso.FIN).setSmallIcon(R.drawable.aviso).setColor(0xFF7CC0F5).setContentTitle("¡A por la siguiente!").setContentText(i.getStringExtra("t"))
                    .setCategory(Notification.CATEGORY_ALARM).setAutoCancel(true).setTimeoutAfter(60000).setContentIntent(Descanso.abrir(c)).build());
            return;
        }
        // Sin permiso de avisos: que pite y vibre igual.
        c.getSystemService(Vibrator.class).vibrate(VibrationEffect.createWaveform(Descanso.VIBRA, -1), Descanso.sonido());
        MediaPlayer m = MediaPlayer.create(c.getApplicationContext(), R.raw.pitido, Descanso.sonido(), 0);
        if (m == null) return;
        PendingResult r = goAsync();
        m.setOnCompletionListener(x -> { x.release(); if (r != null) r.finish(); });
        m.start();
    }
}
