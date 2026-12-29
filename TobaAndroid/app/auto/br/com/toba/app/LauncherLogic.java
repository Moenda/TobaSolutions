package br.com.toba.app;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/** v2.82 (APK 4.3): 📱 regras puras do Toba Launcher (sem tela, sem Context). */
final class LauncherLogic {
    static final int NIGHT_BEFORE = 30; // mesma regra do 📵 do Boss do Sono: celular fora 30 min antes de deitar
    static final int NIGHT_SEC = 20;    // à noite o freio é mais comprido
    static final int GRANT_MIN = 10;    // "Só 10 minutinhos"
    static final int MAX_FAVS = 5;
    private static final int DUE_AHEAD = 45;   // refeição/tarefa "da vez": até 45 min antes (dietCurrentSlot)
    private static final int DUE_BEHIND = 240; // passou de 4 h: não fica cobrando na cara
    private static final long SLEEP_OLD_MS = 14L * 86400000L;

    // Palpite inicial; segurar o app na lista muda na hora
    private static final Set<String> DRAINS = new HashSet<>(Arrays.asList(
            "com.google.android.youtube", "com.instagram.android", "com.instagram.barcelona", "com.zhiliaoapp.musically",
            "com.ss.android.ugc.trill", "com.facebook.katana", "com.facebook.lite", "com.twitter.android", "com.reddit.frontpage",
            "com.kwai.video", "com.snapchat.android", "com.pinterest", "tv.twitch.android.app"));

    private LauncherLogic() {}

    /** Uma refeição ou tarefa que o site mandou. */
    static final class Item {
        boolean meal;
        String id, date, time, name, sub, emoji;
    }

    static JSONObject cfg(JSONObject saved) throws JSONException {
        int sec = saved.optInt("sec", 10);
        return new JSONObject()
                .put("sec", sec == 5 || sec == 20 ? sec : 10)
                .put("bed", minutes(saved.optString("bed")) >= 0 ? saved.optString("bed") : "23:30")
                .put("wake", minutes(saved.optString("wake")) >= 0 ? saved.optString("wake") : "06:00");
    }

    // "23:30" -> 1410; torto = -1
    static int minutes(String hhmm) {
        if (hhmm == null || !hhmm.matches("([01]\\d|2[0-3]):[0-5]\\d")) return -1;
        return Integer.parseInt(hhmm.substring(0, 2)) * 60 + Integer.parseInt(hhmm.substring(3));
    }

    // Hora de deitar e de acordar: Boss do Sono (se o site mandou faz pouco), senão a dos ajustes
    static String[] hours(JSONObject data, JSONObject cfg, long now) {
        JSONObject s = data.optJSONObject("sleep");
        String bed = cfg.optString("bed", "23:30"), wake = cfg.optString("wake", "06:00");
        if (s != null && now - s.optLong("at") < SLEEP_OLD_MS) {
            if (minutes(s.optString("bed")) >= 0) bed = s.optString("bed");
            if (minutes(s.optString("wake")) >= 0) wake = s.optString("wake");
        }
        return new String[] {bed, wake};
    }

    static boolean isNight(int nowMin, int bed, int wake) {
        int start = Math.floorMod(bed - NIGHT_BEFORE, 1440);
        return start <= wake ? nowMin >= start && nowMin < wake : nowMin >= start || nowMin < wake;
    }

    // "cama em 20 minutos" / "hora de estar na cama"
    static String bedText(int nowMin, int bed) {
        int left = Math.floorMod(bed - nowMin, 1440);
        if (left == 0 || left > NIGHT_BEFORE) return "já era pra tá na cama";
        return "cama em " + left + (left == 1 ? " minuto" : " minutos");
    }

    static Item item(JSONObject x, boolean meal) {
        Item it = new Item();
        it.meal = meal;
        it.id = x.optString("id");
        it.date = x.optString("date");
        it.time = x.optString("time");
        it.name = x.optString("name");
        it.sub = x.optString("sub");
        it.emoji = x.optString("emoji", meal ? "🍴" : "✅");
        return it;
    }

    private static boolean open(JSONObject x, String today, Set<String> queued) {
        return x != null && today.equals(x.optString("date")) && !x.optBoolean("done")
                && !queued.contains(x.optString("id") + "|" + x.optString("date"));
    }

    /* Cartão da vez: o último com hora que já deu (45 min de folga, até 4 h atrás); senão o próximo
     * do dia; senão uma tarefa de hoje sem hora. null = nada aberto. */
    static Item current(JSONObject data, String today, int nowMin, Set<String> queued) {
        Item due = null, next = null, loose = null;
        int dueAt = -1, nextAt = 9999;
        for (String key : new String[] {"meals", "tasks"}) {
            JSONArray list = data.optJSONArray(key);
            for (int i = 0; list != null && i < list.length(); i++) {
                JSONObject x = list.optJSONObject(i);
                if (!open(x, today, queued)) continue;
                int at = minutes(x.optString("time"));
                boolean meal = key.equals("meals");
                if (at < 0) {
                    if (loose == null) loose = item(x, meal);
                } else if (at <= nowMin + DUE_AHEAD) {
                    if (at >= nowMin - DUE_BEHIND && at > dueAt) {
                        dueAt = at;
                        due = item(x, meal);
                    }
                } else if (at < nextAt) {
                    nextAt = at;
                    next = item(x, meal);
                }
            }
        }
        return due != null ? due : next != null ? next : loose;
    }

    // "Almoço em 2 min", "Almoço agora", "Almoço às 12:30"
    static String title(Item it, int nowMin) {
        int at = minutes(it.time);
        if (at < 0) return it.name;
        int left = at - nowMin;
        if (left > 60) return it.name + " às " + it.time;
        if (left > 0) return it.name + " em " + left + " min";
        return left > -30 ? it.name + " agora" : it.name + " era " + it.time;
    }

    // Tarefas de hoje abertas; -1 = o site não mandou nada de hoje
    static int openTasks(JSONObject data, String today, Set<String> queued) {
        JSONArray list = data.optJSONArray("tasks");
        if (!knows(data, "taskDays", today)) return -1;
        int n = 0;
        for (int i = 0; list != null && i < list.length(); i++) if (open(list.optJSONObject(i), today, queued)) n++;
        return n;
    }

    static boolean knows(JSONObject data, String key, String today) {
        JSONArray days = data.optJSONArray(key);
        for (int i = 0; days != null && i < days.length(); i++) if (today.equals(days.optString(i))) return true;
        return false;
    }

    static boolean drains(JSONObject picked, String pkg, boolean game) {
        return picked.has(pkg) ? picked.optBoolean(pkg) : game || DRAINS.contains(pkg);
    }

    static String fold(String s) {
        return Normalizer.normalize(s == null ? "" : s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT).trim();
    }

    static char letter(String name) {
        String f = fold(name);
        char ch = f.isEmpty() ? '#' : Character.toUpperCase(f.charAt(0));
        return ch >= 'A' && ch <= 'Z' ? ch : '#';
    }

    static String span(long sec) {
        long min = sec / 60;
        if (min < 60) return min + " min";
        return min / 60 + "h" + String.format(Locale.ROOT, "%02d", min % 60);
    }

    // O que dava pra ter feito com esse tempo
    static String instead(long sec) {
        long min = sec / 60;
        if (min < 15) return "";
        if (min < 30) return "Dava um café coado, com calma.";
        if (min < 50) return "Dava uma bike curtinha.";
        return "Dava " + min / 25 + " episódios ou uma bike inteira.";
    }
}
