package br.com.toba.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.drawable.Icon;

/** ⏰ Notificações do despertador. A de toque é muda: quem faz barulho é o WakeService. */
final class WakeNotice {
    static final String CH_RING = "despertador";
    static final String CH_ASK = "despertador_check";
    static final int RING_ID = 9100;
    private static final int ASK_ID = 9101;
    private static final int MISSED_ID = 9102;

    private WakeNotice() {}

    static void channels(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        NotificationChannel ring = new NotificationChannel(CH_RING, "Despertador", NotificationManager.IMPORTANCE_HIGH);
        ring.setDescription("Abre a tela do desafio quando o despertador toca. Não desligue.");
        ring.setSound(null, null);
        ring.enableVibration(false);
        ring.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ring);
        NotificationChannel ask = new NotificationChannel(CH_ASK, "Tá acordado mesmo?", NotificationManager.IMPORTANCE_HIGH);
        ask.setDescription("Confere, uns minutos depois, se tu não voltou pra cama");
        nm.createNotificationChannel(ask);
    }

    static boolean channelOk(Context c) {
        channels(c);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = nm == null ? null : nm.getNotificationChannel(CH_RING);
        return ch != null && ch.getImportance() >= NotificationManager.IMPORTANCE_HIGH;
    }

    static Notification ring(Context c, String label) {
        channels(c);
        PendingIntent open = PendingIntent.getActivity(c, RING_ID, WakeActivity.intent(c),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(c, CH_RING)
                .setSmallIcon(R.drawable.ic_stat_toba)
                .setColor(0xFFE3B341)
                .setContentTitle("⏰ Acorda, parça!")
                .setContentText(label == null || label.isEmpty() ? "Toca aqui e faz o desafio pra calar" : label)
                .setCategory(Notification.CATEGORY_ALARM)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setContentIntent(open)
                .setFullScreenIntent(open, true)
                .build();
    }

    static void askAwake(Context c) {
        channels(c);
        PendingIntent yes = PendingIntent.getBroadcast(c, ASK_ID,
                new Intent(c, WakeReceiver.class).setAction(Wake.ACTION_AWAKE),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        post(c, ASK_ID, new Notification.Builder(c, CH_ASK)
                .setSmallIcon(R.drawable.ic_stat_toba)
                .setColor(0xFFE3B341)
                .setContentTitle("👀 Tá acordado mesmo?")
                .setContentText("Responde em 3 min ou eu toco de novo.")
                .setCategory(Notification.CATEGORY_ALARM)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setContentIntent(yes)
                .addAction(new Notification.Action.Builder(
                        Icon.createWithResource(c, R.drawable.ic_stat_toba), "Tô de pé 👊", yes).build())
                .build());
    }

    static void cancelAsk(Context c) {
        Notifier.cancel(c, ASK_ID);
    }

    static void missed(Context c, long at) {
        channels(c);
        post(c, MISSED_ID, new Notification.Builder(c, CH_ASK)
                .setSmallIcon(R.drawable.ic_stat_toba)
                .setColor(0xFFF85149)
                .setContentTitle("😴 O alarme das " + Wake.clock(at) + " passou batido")
                .setContentText("Tocou várias vezes e ninguém fez o desafio.")
                .setAutoCancel(true)
                .build());
    }

    private static void post(Context c, int id, Notification n) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.notify(id, n);
    }
}
