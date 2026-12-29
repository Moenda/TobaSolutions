package br.com.toba.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.PowerManager;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Random;

/**
 * ⏰ Despertador com desafio (v2.68, APK 4.2). Aqui mora a configuração, o estado e a agenda.
 *
 * Fica no armazenamento "protegido do aparelho" (não no TobaStore): é o único que dá pra ler
 * ANTES da 1ª vez que a pessoa desbloqueia o celular. Se ele reiniciar de madrugada (atualização
 * da Samsung), o alarme toca mesmo assim. Por isso também a tela do desafio é nativa e não o site.
 *
 * config = { alarms: [{ id, on, time: "06:00", days: ["MO"...] (vazio = uma vez só), label, skip? "AAAA-MM-DD" }],
 *            game: conta|carneiro|chacoalhar|sequencia|sorteio, level: 1..3, snoozeMax: 0..3, snoozeMin: 1..15,
 *            volume: 50..100, sound: sirene|bip|celular, check: bool,
 *            (rodada 2, tudo opcional) games: ["conta"...] (quais entram no sorteio; manda no game), count: 1..3 desafios seguidos,
 *            codeOn: bool, quiet: mudo|baixinho|medio, rampS: 0..300, flash: bool, boost: bool (ausente = true), checkMin: 5..15 }
 * code   = texto do código de barras/QR escolhido (chave própria: o site nunca manda nem apaga sem querer)
 * state  = { next?: { id, at, test? }                 próximo toque agendado
 *            ring?: { id, at, startedAt, game, games, step, label, snoozes, autos, test, snoozeAt? }   tocando ou na soneca
 *            check?: { at, asked }                    "tá acordado mesmo?"
 *            oldVol?: n, log: [{ at, id, game, doneAt?, snoozes, missed? }] }
 *
 * Um alarme do sistema por vez (setAlarmClock: fura a economia de bateria e mostra o ⏰ na barra),
 * sempre o próximo evento. Tocando, o WakeService deixa outro 90 s na frente: se o Android matar o
 * app no meio, ele volta a tocar.
 */
final class Wake {
    static final String TAG = "TobaWake";
    static final String ACTION_FIRE = "br.com.toba.app.WAKE_FIRE";
    static final String ACTION_AWAKE = "br.com.toba.app.WAKE_AWAKE";
    static final long MIN = 60_000L;
    static final long RING_MS = 15 * MIN;      // toca direto até aqui sem ninguém mexer
    static final long AUTO_PAUSE_MS = 5 * MIN; // aí respira e volta
    static final int AUTO_MAX = 4;             // e desiste depois de tantas voltas
    static final long LATE_BOOT_MS = 60 * MIN; // celular estava desligado na hora: ainda toca
    static final long LATE_MS = 3 * MIN;
    static final long CHECK_MS = 5 * MIN;
    static final long CHECK_WAIT_MS = 3 * MIN;
    private static final String PREFS = "toba_wake";
    private static final int CODE = 9100;
    private static final int LOG_MAX = 40;
    private static final String[] GAMES = {"conta", "carneiro", "chacoalhar", "sequencia", "memoria"};
    private static final Object LOCK = new Object();

    private Wake() {}

    /* ---------------- Guardar ---------------- */

    private static SharedPreferences prefs(Context c) {
        return c.createDeviceProtectedStorageContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static JSONObject read(Context c, String key) {
        try {
            return new JSONObject(prefs(c).getString(key, "{}"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    static JSONObject config(Context c) {
        return read(c, "config");
    }

    static JSONObject state(Context c) {
        return read(c, "state");
    }

    private static void saveState(Context c, JSONObject s) {
        prefs(c).edit().putString("state", s.toString()).commit();
    }

    static JSONObject ring(Context c) {
        return state(c).optJSONObject("ring");
    }

    // Tocando agora (e não na soneca)
    static boolean ringing(Context c) {
        JSONObject r = ring(c);
        return r != null && r.optLong("snoozeAt", 0) == 0;
    }

    /** Vem do site. Só aceita o que dá pra agendar: hora torta = não salva nada e o site avisa. */
    static boolean setConfig(Context c, String json, long now) {
        synchronized (LOCK) {
            try {
                JSONObject cfg = new JSONObject(json);
                JSONArray alarms = cfg.optJSONArray("alarms");
                if (alarms == null) return false;
                for (int i = 0; i < alarms.length(); i++) {
                    JSONObject a = alarms.optJSONObject(i);
                    if (a == null || a.optString("id").isEmpty() || !WakeLogic.validTime(a.optString("time"))) return false;
                }
                prefs(c).edit().putString("config", cfg.toString()).commit();
                JSONObject s = state(c);
                s.remove("next");
                plan(c, s, now);
                return true;
            } catch (JSONException e) {
                return false;
            }
        }
    }

    /* ---------------- Agenda ---------------- */

    // Refaz o próximo toque e arma o alarme do sistema. Quem chama segura o LOCK.
    private static void plan(Context c, JSONObject s, long now) {
        try {
            JSONObject next = s.optJSONObject("next");
            boolean test = next != null && next.optBoolean("test") && next.optLong("at") > now;
            if (!test) {
                JSONObject best = null;
                JSONArray alarms = config(c).optJSONArray("alarms");
                for (int i = 0; alarms != null && i < alarms.length(); i++) {
                    JSONObject a = alarms.optJSONObject(i);
                    if (a == null || !a.optBoolean("on")) continue;
                    long at = WakeLogic.nextAt(a.optString("time"), a.optJSONArray("days"), a.optString("skip"), now);
                    if (at > 0 && (best == null || at < best.optLong("at"))) {
                        best = new JSONObject().put("id", a.optString("id")).put("at", at);
                    }
                }
                if (best == null) s.remove("next");
                else s.put("next", best);
            }
        } catch (JSONException e) {
            Log.e(TAG, "plan", e);
        }
        saveState(c, s);
        arm(c, s, now);
    }

    private static void arm(Context c, JSONObject s, long now) {
        long at = Long.MAX_VALUE;
        JSONObject next = s.optJSONObject("next");
        if (next != null) at = next.optLong("at");
        JSONObject ring = s.optJSONObject("ring");
        if (ring != null) {
            long snooze = ring.optLong("snoozeAt", 0);
            at = Math.min(at, snooze > 0 ? snooze : now + 90_000L); // tocando = rede de segurança
        }
        JSONObject check = s.optJSONObject("check");
        if (check != null) at = Math.min(at, check.optLong("at"));

        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        PendingIntent pi = PendingIntent.getBroadcast(c, CODE,
                new Intent(c, WakeReceiver.class).setAction(ACTION_FIRE),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (at == Long.MAX_VALUE) {
            am.cancel(pi);
            return;
        }
        at = Math.max(at, now + 500);
        try {
            PendingIntent show = PendingIntent.getActivity(c, CODE,
                    new Intent(c, MainActivity.class)
                            .putExtra(MainActivity.EXTRA_URL, BuildConfig.START_URL + "TobaHealth/TobaHealth-Despertador.html")
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP),
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, show), pi);
        } catch (SecurityException e) {
            // tiraram o "Alarmes e lembretes" do Toba: pelo menos chega perto (o site mostra o aviso)
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }

    // Tocando: empurra a rede de segurança pra frente
    static void keepAlive(Context c, long now) {
        synchronized (LOCK) {
            arm(c, state(c), now);
        }
    }

    /**
     * Chegou a hora de alguma coisa, ou o celular ligou / o app abriu / o relógio mudou.
     * late = quanto atraso ainda vale tocar. Devolve true se é pra estar tocando agora.
     */
    static boolean wakeUp(Context c, long now, long late) {
        synchronized (LOCK) {
            JSONObject s = state(c);
            try {
                JSONObject next = s.optJSONObject("next");
                if (next != null && next.optLong("at") <= now + 1000) {
                    JSONObject a = alarm(c, next.optString("id"));
                    boolean test = next.optBoolean("test");
                    long at = next.optLong("at");
                    s.remove("next");
                    if (!test && a != null && isOnce(a)) turnOff(c, a.optString("id"));
                    JSONObject cur = s.optJSONObject("ring");
                    boolean busy = cur != null && cur.optLong("snoozeAt", 0) == 0 && !cur.optBoolean("test");
                    if (now - at > late) {
                        if (!test) addLog(s, new JSONObject().put("at", at).put("id", next.optString("id")).put("missed", 1));
                    } else if (!busy) {
                        s.remove("check");
                        s.put("ring", newRing(c, next.optString("id"), a == null ? "" : a.optString("label"), at, now, test));
                    }
                }
                JSONObject ring = s.optJSONObject("ring");
                if (ring != null) {
                    long snooze = ring.optLong("snoozeAt", 0);
                    if (snooze > 0 && snooze <= now + 1000) {
                        ring.remove("snoozeAt");
                        ring.put("step", 0); // dormiu de novo: começa os desafios do zero
                        ring.put("startedAt", now);
                    }
                    // celular passou horas desligado no meio do toque: já era
                    if (now - Math.max(ring.optLong("startedAt"), snooze) > 2 * LATE_BOOT_MS) giveUp(s, ring);
                }
                JSONObject check = s.optJSONObject("check");
                if (check != null && check.optLong("at") <= now + 1000) {
                    if (!check.optBoolean("asked") && now - check.optLong("at") > LATE_BOOT_MS) {
                        s.remove("check"); // celular passou horas desligado: não pergunta mais
                    } else if (!check.optBoolean("asked")) {
                        check.put("asked", true).put("at", now + CHECK_WAIT_MS);
                        WakeNotice.askAwake(c);
                    } else {
                        s.remove("check");
                        WakeNotice.cancelAsk(c);
                        if (now - check.optLong("at") <= LATE_BOOT_MS && s.optJSONObject("ring") == null) {
                            s.put("ring", newRing(c, check.optString("id"), "Dormiu de novo, né? 👀", now, now, false));
                        }
                    }
                }
            } catch (JSONException e) {
                Log.e(TAG, "wakeUp", e);
            }
            plan(c, s, now);
            return ringing(c);
        }
    }

    private static JSONObject newRing(Context c, String id, String label, long at, long now, boolean test) throws JSONException {
        JSONArray games = pickGames(c, Math.random());
        return new JSONObject().put("id", id).put("label", label).put("at", at).put("startedAt", now)
                .put("game", games.optString(0)).put("games", games).put("step", 0)
                .put("snoozes", 0).put("autos", 0).put("test", test);
    }

    private static String pickGame(Context c) {
        String g = config(c).optString("game", "sorteio");
        boolean known = false;
        for (String x : GAMES) known |= x.equals(g);
        if (!known) g = GAMES[(int) (Math.random() * GAMES.length)];
        return "chacoalhar".equals(g) && !hasShake(c) ? "conta" : g; // sem sensor ninguém ia conseguir desligar
    }

    // Os desafios da manhã, na ordem: 1 a 3 do sorteio (sem repetir enquanto der) e o código por último, longe da cama
    private static JSONArray pickGames(Context c, double seed) {
        JSONObject cfg = config(c);
        List<String> pool = new ArrayList<>();
        JSONArray want = cfg.optJSONArray("games");
        for (String g : GAMES) {
            boolean on = false;
            for (int i = 0; want != null && i < want.length(); i++) on |= g.equals(want.optString(i));
            if (on && (!"chacoalhar".equals(g) || hasShake(c))) pool.add(g);
        }
        if (pool.isEmpty()) pool.add(pickGame(c));
        Collections.shuffle(pool, new Random(Double.doubleToLongBits(seed)));
        JSONArray out = new JSONArray();
        int count = clamp(cfg.optInt("count", 1), 1, 3);
        for (int i = 0; i < count; i++) out.put(pool.get(i % pool.size()));
        if (cfg.optBoolean("codeOn") && !code(c).isEmpty() && canCamera(c)) out.put("codigo");
        return out;
    }

    /* ---------------- Desafios em fila ---------------- */

    static JSONArray games(JSONObject ring) {
        JSONArray l = ring == null ? null : ring.optJSONArray("games");
        return l != null && l.length() > 0 ? l : new JSONArray().put(ring == null ? "conta" : ring.optString("game", "conta"));
    }

    static int step(JSONObject ring) {
        return ring == null ? 0 : clamp(ring.optInt("step"), 0, games(ring).length() - 1);
    }

    // Passou de um. true = ainda tem outro (e o próximo fica guardado: sair da tela não perde o que já fez)
    static boolean nextStep(Context c) {
        synchronized (LOCK) {
            JSONObject s = state(c);
            JSONObject r = s.optJSONObject("ring");
            if (r == null || step(r) + 1 >= games(r).length()) return false;
            try {
                r.put("step", step(r) + 1);
            } catch (JSONException e) {
                return false;
            }
            saveState(c, s);
            return true;
        }
    }

    // Perdeu o código (ou a câmera não abriu): troca por uma maratona de contas. Nunca deixar sem saída.
    static void lostCode(Context c) {
        synchronized (LOCK) {
            JSONObject s = state(c);
            JSONObject r = s.optJSONObject("ring");
            if (r == null) return;
            try {
                JSONArray l = games(r);
                l.put(step(r), "perdido");
                r.put("games", l);
            } catch (JSONException e) {
                return;
            }
            saveState(c, s);
        }
    }

    static String code(Context c) {
        return prefs(c).getString("code", "");
    }

    static void saveCode(Context c, String code) {
        prefs(c).edit().putString("code", code == null ? "" : code).commit();
    }

    static boolean canCamera(Context c) {
        return c.checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
    }

    static boolean hasShake(Context c) {
        SensorManager sm = c.getSystemService(SensorManager.class);
        return sm != null && sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER) != null;
    }

    private static boolean isOnce(JSONObject a) {
        JSONArray d = a.optJSONArray("days");
        return d == null || d.length() == 0;
    }

    private static JSONObject alarm(Context c, String id) {
        JSONArray l = config(c).optJSONArray("alarms");
        for (int i = 0; l != null && i < l.length(); i++) {
            JSONObject a = l.optJSONObject(i);
            if (a != null && id.equals(a.optString("id"))) return a;
        }
        return null;
    }

    private static void turnOff(Context c, String id) throws JSONException {
        JSONObject cfg = config(c);
        JSONArray l = cfg.optJSONArray("alarms");
        for (int i = 0; l != null && i < l.length(); i++) {
            if (id.equals(l.getJSONObject(i).optString("id"))) l.getJSONObject(i).put("on", false);
        }
        prefs(c).edit().putString("config", cfg.toString()).commit();
    }

    /* ---------------- Soneca, desligar, desistir ---------------- */

    static int snoozesLeft(Context c) {
        JSONObject r = ring(c);
        return r == null ? 0 : Math.max(0, clamp(config(c).optInt("snoozeMax", 1), 0, 3) - r.optInt("snoozes"));
    }

    static int snoozeMin(Context c) {
        return clamp(config(c).optInt("snoozeMin", 5), 1, 15);
    }

    static int level(Context c) {
        return clamp(config(c).optInt("level", 2), 1, 3);
    }

    static boolean snooze(Context c, long now) {
        synchronized (LOCK) {
            if (!ringing(c) || snoozesLeft(c) <= 0) return false;
            JSONObject s = state(c);
            JSONObject r = s.optJSONObject("ring");
            try {
                r.put("snoozes", r.optInt("snoozes") + 1).put("snoozeAt", now + snoozeMin(c) * MIN);
            } catch (JSONException e) {
                return false;
            }
            plan(c, s, now);
            return true;
        }
    }

    // 15 min tocando sem ninguém: respira 5 e volta; na 4ª volta desiste
    static void autoPause(Context c, long now) {
        synchronized (LOCK) {
            JSONObject s = state(c);
            JSONObject r = s.optJSONObject("ring");
            if (r == null) return;
            try {
                int autos = r.optInt("autos") + 1;
                if (autos >= AUTO_MAX || r.optBoolean("test")) {
                    giveUp(s, r);
                    if (!r.optBoolean("test")) WakeNotice.missed(c, r.optLong("at"));
                } else {
                    r.put("autos", autos).put("snoozeAt", now + AUTO_PAUSE_MS);
                }
            } catch (JSONException e) {
                Log.e(TAG, "autoPause", e);
            }
            plan(c, s, now);
        }
    }

    private static void giveUp(JSONObject s, JSONObject r) throws JSONException {
        s.remove("ring");
        if (!r.optBoolean("test")) {
            addLog(s, new JSONObject().put("at", r.optLong("at")).put("id", r.optString("id"))
                    .put("game", r.optString("game")).put("snoozes", r.optInt("snoozes")).put("missed", 1));
        }
    }

    // Terminou o desafio
    static void done(Context c, long now) {
        synchronized (LOCK) {
            JSONObject s = state(c);
            JSONObject r = s.optJSONObject("ring");
            if (r == null) return;
            s.remove("ring");
            try {
                if (!r.optBoolean("test")) {
                    addLog(s, new JSONObject().put("at", r.optLong("at")).put("id", r.optString("id"))
                            .put("game", r.optString("game")).put("doneAt", now).put("snoozes", r.optInt("snoozes")));
                    if (config(c).optBoolean("check")) {
                        s.put("check", new JSONObject().put("id", r.optString("id")).put("at", now + clamp(config(c).optInt("checkMin", 5), 5, 15) * MIN).put("asked", false));
                    }
                }
            } catch (JSONException e) {
                Log.e(TAG, "done", e);
            }
            plan(c, s, now);
        }
    }

    // Só pro modo teste: dá pra sair sem fazer o desafio
    static boolean quitTest(Context c, long now) {
        synchronized (LOCK) {
            JSONObject s = state(c);
            JSONObject r = s.optJSONObject("ring");
            if (r == null || !r.optBoolean("test")) return false;
            s.remove("ring");
            plan(c, s, now);
            return true;
        }
    }

    static void awake(Context c, long now) {
        synchronized (LOCK) {
            JSONObject s = state(c);
            s.remove("check");
            WakeNotice.cancelAsk(c);
            plan(c, s, now);
        }
    }

    static boolean test(Context c, int seconds, long now) {
        synchronized (LOCK) {
            JSONObject s = state(c);
            if (s.optJSONObject("ring") != null) return false;
            JSONObject next = s.optJSONObject("next");
            long at = now + Math.max(1, seconds) * 1000L;
            // nunca deixar um teste passar na frente do alarme de verdade
            if (next != null && !next.optBoolean("test") && next.optLong("at") <= at + 2 * MIN) return false;
            try {
                s.put("next", new JSONObject().put("id", "teste").put("at", at).put("test", true));
            } catch (JSONException e) {
                return false;
            }
            plan(c, s, now);
            return true;
        }
    }

    private static void addLog(JSONObject s, JSONObject entry) throws JSONException {
        JSONArray old = s.optJSONArray("log");
        JSONArray out = new JSONArray().put(entry);
        for (int i = 0; old != null && i < old.length() && out.length() < LOG_MAX; i++) out.put(old.get(i));
        s.put("log", out);
    }

    // Volume do alarme de antes do toque (guardado: se o app morrer no meio, ainda volta)
    static void rememberVolume(Context c, int vol) {
        synchronized (LOCK) {
            JSONObject s = state(c);
            if (s.has("oldVol")) return;
            try {
                s.put("oldVol", vol);
            } catch (JSONException ignored) {
                return;
            }
            saveState(c, s);
        }
    }

    static int takeOldVolume(Context c) {
        synchronized (LOCK) {
            JSONObject s = state(c);
            int v = s.optInt("oldVol", -1);
            if (v >= 0) {
                s.remove("oldVol");
                saveState(c, s);
            }
            return v;
        }
    }

    /* ---------------- Pro site ---------------- */

    static JSONObject status(Context c) {
        JSONObject o = new JSONObject();
        try {
            JSONObject s = state(c);
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            PowerManager pm = c.getSystemService(PowerManager.class);
            o.put("config", config(c));
            o.put("next", s.opt("next"));
            o.put("ring", s.opt("ring"));
            o.put("log", s.optJSONArray("log") == null ? new JSONArray() : s.optJSONArray("log"));
            o.put("exact", Alarms.canExact(c));
            o.put("notif", Notifier.canPost(c) && WakeNotice.channelOk(c));
            o.put("full", Build.VERSION.SDK_INT < 34 || (nm != null && nm.canUseFullScreenIntent()));
            o.put("battery", pm != null && pm.isIgnoringBatteryOptimizations(c.getPackageName()));
            o.put("silence", nm != null && nm.getCurrentInterruptionFilter() == NotificationManager.INTERRUPTION_FILTER_NONE);
            o.put("shake", hasShake(c));
            o.put("v", 2); // APK 4.4: vários desafios, código, som baixo, lanterna, reforço
            o.put("code", !code(c).isEmpty());
            o.put("camera", canCamera(c));
            o.put("samsung", "samsung".equals(Build.MANUFACTURER.toLowerCase(Locale.ROOT)));
        } catch (JSONException e) {
            Log.e(TAG, "status", e);
        }
        return o;
    }

    static int clamp(int v, int lo, int hi) {
        return Math.max(lo, Math.min(hi, v));
    }

    static String clock(long at) {
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(at);
        return String.format(Locale.ROOT, "%02d:%02d", cal.get(Calendar.HOUR_OF_DAY), cal.get(Calendar.MINUTE));
    }
}
