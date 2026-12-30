package br.com.toba.app;

import android.app.AlarmManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Set;

/**
 * v2.82 (APK 4.3): 📱 Toba Launcher. Tudo o que a tela inicial guarda, em SharedPreferences
 * próprias ("toba_launcher"). Nada disso vai pro banco do site nem pra nuvem:
 * - favs: ["pacote/classe#usuário"] favoritos, na ordem da tela
 * - drain: { pacote: true|false } apps que sugam escolhidos na mão (ausente = palpite do LauncherLogic)
 * - cfg: { slots: [3 ids de LauncherLogic.TILES], sec, bed: "23:30", wake: "06:00" } (bed/wake só valem sem o 👿 Boss do Sono)
 * - data: { tasks, meals, garden, diet, sleep } o que o site mandou (launcher-feed.js); é só cópia pra mostrar
 * - bites: [{ slotId, date, at }] refeições marcadas aqui esperando o site gravar no TOBA_DIET_DB
 * - brake: { date, saved, opened } · grants: { pacote: até quando (ms) } · put: última vez do "Larguei o celular"
 * - talk: { pacote: true|false } apps vigiados escolhidos na mão (💬 recado ao abrir, v3.33)
 * - said: { date, apps: { pacote: { opens, sec } } } quando o Cloba falou de cada app hoje
 * - steps: { date, n, at } passos de hoje lidos do Health Connect pelo próprio APK
 * - hidden: { pacote: true } apps escondidos da lista (a busca ainda acha)
 * - weather: última previsão (LauncherWeather) · askedPlace: já pediu a localização uma vez
 * - lockKey: cena que o Toba pôs na tela de bloqueio (LauncherLock)
 * - boots: aberturas seguidas que não chegaram a ficar de pé (ver HomeActivity)
 */
final class LauncherStore {
    static final String KEY_FAVS = "favs";
    static final String KEY_DRAIN = "drain";
    static final String KEY_HIDDEN = "hidden";
    static final String KEY_TALK = "talk";
    static final String KEY_SAID = "said";
    static final String KEY_STEPS = "steps";
    static final String KEY_CFG = "cfg";
    static final String KEY_DATA = "data";
    static final String KEY_BITES = "bites";
    static final String KEY_BRAKE = "brake";
    static final String KEY_GRANTS = "grants";
    private static final Object LOCK = new Object();

    private LauncherStore() {}

    static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences("toba_launcher", Context.MODE_PRIVATE);
    }

    static JSONObject obj(Context c, String key) {
        try {
            return new JSONObject(prefs(c).getString(key, "{}"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    static JSONArray arr(Context c, String key) {
        try {
            return new JSONArray(prefs(c).getString(key, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    static void put(Context c, String key, Object json) {
        prefs(c).edit().putString(key, json.toString()).commit();
    }

    /* ---------------- Ligar, desligar, voltar pro launcher antigo ---------------- */

    private static ComponentName home(Context c) {
        return new ComponentName(c, HomeActivity.class);
    }

    // A HomeActivity nasce DESLIGADA no manifest: instalar o APK não muda a tela inicial de ninguém.
    static boolean isOn(Context c) {
        return c.getPackageManager().getComponentEnabledSetting(home(c)) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED;
    }

    static void setOn(Context c, boolean on) {
        prefs(c).edit().putInt("boots", 0).commit();
        c.getPackageManager().setComponentEnabledSetting(home(c),
                on ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                PackageManager.DONT_KILL_APP);
        LauncherLock.sync(c); // desligou: a tela de bloqueio volta a ser a do celular
    }

    static JSONObject cfg(Context c) {
        try {
            return LauncherLogic.cfg(obj(c, KEY_CFG));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    // Só os campos que vieram mudam (site velho não conhece os novos)
    static void saveCfg(Context c, JSONObject in) throws JSONException {
        JSONObject all = obj(c, KEY_CFG);
        Iterator<String> keys = in.keys();
        while (keys.hasNext()) {
            String k = keys.next();
            all.put(k, in.get(k));
        }
        put(c, KEY_CFG, LauncherLogic.cfg(all));
        LauncherLock.sync(c);
    }

    static boolean isDefault(Context c) {
        ResolveInfo r = c.getPackageManager().resolveActivity(
                new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY);
        return r != null && r.activityInfo != null && c.getPackageName().equals(r.activityInfo.packageName);
    }

    /* ---------------- Dados do site ---------------- */

    // O site manda só os pedaços que aquela página sabe calcular: junta por cima do que já tinha.
    static boolean mergeData(Context c, String json) {
        synchronized (LOCK) {
            try {
                JSONObject in = new JSONObject(json);
                JSONObject data = obj(c, KEY_DATA);
                Iterator<String> keys = in.keys();
                while (keys.hasNext()) {
                    String k = keys.next();
                    data.put(k, in.get(k));
                }
                put(c, KEY_DATA, data);
                return true;
            } catch (JSONException e) {
                return false;
            }
        }
    }

    // Marca na cópia e põe na fila certa. Quem grava no banco é o site, quando abrir.
    static void done(Context c, LauncherLogic.Item it, long at) {
        synchronized (LOCK) {
            JSONObject data = obj(c, KEY_DATA);
            JSONArray list = data.optJSONArray(it.meal ? "meals" : "tasks");
            try {
                for (int i = 0; list != null && i < list.length(); i++) {
                    JSONObject x = list.optJSONObject(i);
                    if (x != null && it.id.equals(x.optString("id")) && it.date.equals(x.optString("date"))) x.put("done", true);
                }
                put(c, KEY_DATA, data);
                if (it.meal) {
                    JSONArray bites = arr(c, KEY_BITES);
                    bites.put(new JSONObject().put("slotId", it.id).put("date", it.date).put("at", at));
                    put(c, KEY_BITES, bites);
                }
            } catch (JSONException ignored) {
                // chaves fixas
            }
        }
        if (it.meal) return;
        TobaStore.addDoneTask(c, it.id, it.date, at);
        TobaStore.removeTaskAlerts(c, it.id, it.date, null);
        Alarms.scheduleTaskAlerts(c);
        Notifier.cancel(c, Notifier.taskNotifId(it.id, it.date));
    }

    // keys: ["slotId|AAAA-MM-DD"] que o site já resolveu no banco
    static void ackBites(Context c, JSONArray keys) {
        synchronized (LOCK) {
            Set<String> ok = new HashSet<>();
            for (int i = 0; i < keys.length(); i++) ok.add(keys.optString(i));
            JSONArray keep = new JSONArray();
            JSONArray list = arr(c, KEY_BITES);
            for (int i = 0; i < list.length(); i++) {
                JSONObject b = list.optJSONObject(i);
                if (b != null && !ok.contains(b.optString("slotId") + "|" + b.optString("date"))) keep.put(b);
            }
            put(c, KEY_BITES, keep);
        }
    }

    // "id|dia" já marcado aqui e ainda na fila (o site pode mandar uma cópia de antes da marcação)
    static Set<String> queued(Context c) {
        Set<String> out = new HashSet<>();
        JSONArray t = TobaStore.getArray(c, TobaStore.KEY_TASK_DONE);
        for (int i = 0; i < t.length(); i++) {
            JSONObject x = t.optJSONObject(i);
            if (x != null) out.add(x.optString("taskId") + "|" + x.optString("date"));
        }
        JSONArray b = arr(c, KEY_BITES);
        for (int i = 0; i < b.length(); i++) {
            JSONObject x = b.optJSONObject(i);
            if (x != null) out.add(x.optString("slotId") + "|" + x.optString("date"));
        }
        return out;
    }

    /* ---------------- Favoritos e apps que sugam ---------------- */

    static List<String> favs(Context c) {
        List<String> out = new ArrayList<>();
        JSONArray a = arr(c, KEY_FAVS);
        for (int i = 0; i < a.length(); i++) out.add(a.optString(i));
        return out;
    }

    static void setFavs(Context c, List<String> favs) {
        put(c, KEY_FAVS, new JSONArray(favs));
    }

    static void setDrain(Context c, String pkg, boolean on) {
        mark(c, KEY_DRAIN, pkg, on);
    }

    static void mark(Context c, String key, String pkg, boolean on) {
        try {
            put(c, key, obj(c, key).put(pkg, on));
        } catch (JSONException ignored) {
            // chave fixa
        }
    }

    /* ---------------- Freio ---------------- */

    static JSONObject brakeToday(Context c) {
        JSONObject b = obj(c, KEY_BRAKE);
        return LocalDate.now().toString().equals(b.optString("date")) ? b : new JSONObject();
    }

    static void brakeCount(Context c, String what) {
        try {
            JSONObject b = brakeToday(c);
            b.put("date", LocalDate.now().toString());
            b.put(what, b.optInt(what) + 1);
            put(c, KEY_BRAKE, b);
        } catch (JSONException ignored) {
            // chave fixa
        }
    }

    // 💬 O que o Cloba já falou hoje de cada app vigiado
    static JSONObject said(Context c, String pkg) {
        JSONObject s = obj(c, KEY_SAID), apps = s.optJSONObject("apps");
        return !LocalDate.now().toString().equals(s.optString("date")) || apps == null ? null : apps.optJSONObject(pkg);
    }

    static void setSaid(Context c, String pkg, long opens, long sec) {
        try {
            JSONObject s = obj(c, KEY_SAID);
            String today = LocalDate.now().toString();
            if (!today.equals(s.optString("date")) || s.optJSONObject("apps") == null) s = new JSONObject().put("date", today).put("apps", new JSONObject());
            s.getJSONObject("apps").put(pkg, LauncherTalk.said(opens, sec));
            put(c, KEY_SAID, s);
        } catch (JSONException ignored) {
            // chaves fixas
        }
    }

    static void grant(Context c, String pkg, long until) {
        try {
            put(c, KEY_GRANTS, new JSONObject().put(pkg, until));
        } catch (JSONException ignored) {
            // chave fixa
        }
    }

    static boolean granted(Context c, String pkg, long now) {
        long until = obj(c, KEY_GRANTS).optLong(pkg);
        return now < until && until - now <= 11 * 60000L; // relógio voltou no tempo não vira passe livre
    }

    // Próximo despertador: o do Toba manda (v2.86); sem ele, o de qualquer outro app. 0 = nenhum
    static long nextAlarm(Context c) {
        JSONObject toba = Wake.state(c).optJSONObject("next");
        if (toba != null && toba.optLong("at") > System.currentTimeMillis()) return toba.optLong("at");
        AlarmManager am = c.getSystemService(AlarmManager.class);
        AlarmManager.AlarmClockInfo next = am == null ? null : am.getNextAlarmClock();
        return next == null ? 0 : next.getTriggerTime();
    }

    static JSONObject status(Context c) {
        JSONObject o = new JSONObject();
        try {
            o.put("on", isOn(c));
            o.put("isDefault", isDefault(c));
            o.put("usage", ScreenReader.granted(c));
            o.put("cfg", cfg(c));
            JSONArray tiles = new JSONArray(); // o que cabe nos 3 quadrados (desde o APK 4.5)
            for (String[] t : LauncherLogic.TILES) tiles.put(new JSONObject().put("id", t[0]).put("emoji", t[1]).put("name", t[2]));
            o.put("tiles", tiles);
            JSONObject b = brakeToday(c);
            o.put("saved", b.optInt("saved"));
            o.put("opened", b.optInt("opened"));
            o.put("put", prefs(c).getLong("put", 0));
            o.put("crashed", prefs(c).getBoolean("crashed", false));
        } catch (JSONException ignored) {
            // chaves fixas
        }
        return o;
    }
}
