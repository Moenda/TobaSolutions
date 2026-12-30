package br.com.toba.app;

import android.app.WallpaperManager;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Point;
import android.hardware.display.DisplayManager;
import android.util.Log;
import android.view.Display;

import org.json.JSONObject;

import java.time.LocalTime;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * v2.86 (APK 4.4): 🔒 a tela de bloqueio usa a mesma cena do Toba Launcher e muda de luz junto.
 * Só mexe na tela de BLOQUEIO (FLAG_LOCK). O papel de parede do celular nunca é trocado: desligar
 * limpa o do bloqueio e o Android volta a mostrar o papel de parede do celular nela.
 */
final class LauncherLock {
    private static final String KEY = "lockKey"; // cena + luz + tamanho que já está lá
    private static final ExecutorService WORKER = Executors.newSingleThreadExecutor();

    private LauncherLock() {}

    static boolean wanted(JSONObject cfg) {
        return cfg.optBoolean("lock") && !cfg.optString("bg").equals("meu");
    }

    // Chamado quando a home aparece, quando um ajuste muda e na hora de trocar a luz
    static void sync(Context context) {
        Context c = context.getApplicationContext();
        WORKER.execute(() -> syncNow(c));
    }

    static void syncNow(Context c) {
        try {
            WallpaperManager wm = WallpaperManager.getInstance(c);
            JSONObject cfg = LauncherStore.cfg(c);
            String had = LauncherStore.prefs(c).getString(KEY, "");
            if (!wanted(cfg) || !LauncherStore.isOn(c)) {
                if (!had.isEmpty()) {
                    wm.clear(WallpaperManager.FLAG_LOCK);
                    LauncherStore.prefs(c).edit().remove(KEY).commit();
                }
                return;
            }
            LocalTime t = LocalTime.now();
            int now = t.getHour() * 60 + t.getMinute();
            String[] h = LauncherLogic.hours(LauncherStore.obj(c, LauncherStore.KEY_DATA), cfg, System.currentTimeMillis());
            int bed = LauncherLogic.minutes(h[0]), wake = LauncherLogic.minutes(h[1]);
            Alarms.scheduleLauncherLight(c, System.currentTimeMillis() + LauncherLogic.nextLight(now, bed, wake) * 60000L);
            Point size = size(c);
            int light = LauncherLogic.light(now, bed, wake);
            String key = cfg.optString("pal") + (cfg.optString("pal").equals(HomeScene.MUSHROOMS) ? "3d" : "") + light + "x" + size.x + "x" + size.y;
            if (key.equals(had)) return;
            Bitmap b = HomeScene.scene(c, size.x, size.y, cfg.optString("pal"), light);
            wm.setBitmap(b, null, false, WallpaperManager.FLAG_LOCK);
            b.recycle();
            LauncherStore.prefs(c).edit().putString(KEY, key).commit();
        } catch (Exception | OutOfMemoryError e) {
            Log.w("Toba", "Tela de bloqueio não trocou", e);
        }
    }

    @SuppressWarnings("deprecation")
    private static Point size(Context c) {
        Point p = new Point();
        Display d = c.getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY);
        d.getRealSize(p);
        return p.x <= p.y ? p : new Point(p.y, p.x);
    }
}
