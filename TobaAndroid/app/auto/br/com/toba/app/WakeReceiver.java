package br.com.toba.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * ⏰ Despertador: hora de tocar, celular ligou (mesmo antes de desbloquear), app atualizado,
 * relógio ou fuso mudou. Sempre a mesma pergunta: "é pra estar tocando agora?".
 */
public class WakeReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        String action = intent.getAction() == null ? "" : intent.getAction();
        long now = System.currentTimeMillis();
        if (Wake.ACTION_AWAKE.equals(action)) {
            Wake.awake(c, now);
            return;
        }
        boolean boot = Intent.ACTION_LOCKED_BOOT_COMPLETED.equals(action) || Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action);
        // no toque em si o Android pode atrasar: até 1 h ainda vale acordar a pessoa
        long late = boot || Wake.ACTION_FIRE.equals(action) ? Wake.LATE_BOOT_MS : Wake.LATE_MS;
        if (Wake.wakeUp(c, now, late)) WakeService.start(c);
    }
}
