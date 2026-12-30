package br.com.toba.app;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * v3.33 (APK 4.8): 💬 a boca do Cloba no Toba Launcher. Só conta e frase: sem tela, sem Context.
 * - lines(): o que ele fala no cartão da home, cada frase com número que o Toba tem de verdade e de hoje.
 *   Dado velho ou faltando = a frase não existe. Nada de remédio, dinheiro ou peso: a home fica à vista.
 * - open(): o recado de quando um app vigiado abre.
 */
final class LauncherTalk {
    private static final long STEPS_OLD_MS = 45 * 60000L; // passo conta rápido: mais velho que isso não vira "faltam X"
    private static final Locale BR = new Locale("pt", "BR");

    private LauncherTalk() {}

    /** Uma frase do Cloba. key não muda enquanto o assunto é o mesmo (os números dentro dela mudam). */
    static final class Line {
        final String key, text, page;

        Line(String key, String text, String page) {
            this.key = key;
            this.text = text;
            this.page = page;
        }
    }

    private static String num(long n) {
        return String.format(BR, "%,d", n);
    }

    static String time(long sec) {
        return sec < 60 ? "menos de 1 min" : LauncherLogic.span(sec);
    }

    /* mine = passos lidos pelo próprio APK: { date, n, at }. phone = segundos de celular hoje (-1 = não sei). */
    static List<Line> lines(JSONObject data, JSONObject mine, JSONObject sky, long phone, String today, int nowMin, int bed, Set<String> queued, long now) {
        List<Line> out = new ArrayList<>();
        steps(out, data.optJSONObject("steps"), mine, today, nowMin, now);
        protein(out, data, today, nowMin, queued);
        event(out, data, today, nowMin);
        int open = LauncherLogic.openTasks(data, today, queued);
        JSONArray all = data.optJSONArray("tasks");
        boolean any = false;
        for (int i = 0; all != null && i < all.length(); i++) any |= all.optJSONObject(i) != null && today.equals(all.optJSONObject(i).optString("date"));
        if (open == 0 && any) out.add(new Line("tasks", "Zerou as tarefas de hoje. Nunca foi sorte 🙏", "TobaRoutine/TobaRoutine-Rotina.html"));
        else if (open == 1) out.add(new Line("tasks", "Falta 1 tarefa pra zerar o dia. Bora? 👊", "TobaRoutine/TobaRoutine-Rotina.html"));
        else if (open > 1) out.add(new Line("tasks", "Faltam " + open + " tarefas pra zerar o dia. Uma de cada vez 👊", "TobaRoutine/TobaRoutine-Rotina.html"));
        JSONObject g = data.optJSONObject("garden");
        int thirsty = g != null && today.equals(g.optString("date")) ? g.optInt("water") : 0;
        if (thirsty > 0) out.add(new Line("garden", thirsty == 1 ? "Tem 1 planta com sede te esperando 🌵" : "Tem " + thirsty + " plantas com sede te esperando 🌵", "TobaRoutine/TobaRoutine-Garden.html"));
        sky(out, sky, today, nowMin);
        if (phone >= 7200) out.add(new Line("phone", LauncherLogic.span(phone) + " de celular hoje. O Gon e o Killua tão melhor que tu 🐈", "TobaRoutine/TobaRoutine-Screen.html"));
        int left = Math.floorMod(bed - nowMin, 1440);
        if (left <= 150) out.add(new Line("bed", "Cama em " + LauncherLogic.span(left * 60L) + ". Vai desacelerando 😴", "TobaHealth/TobaHealth-Boss.html"));
        return out;
    }

    private static void steps(List<Line> out, JSONObject site, JSONObject mine, String today, int nowMin, long now) {
        long goal = site == null ? 0 : site.optLong("goal"), n = -1, at = 0;
        if (goal <= 0) return;
        for (JSONObject x : new JSONObject[] {site, mine}) {
            if (x == null || !today.equals(x.optString("date")) || x.optLong("n", -1) < n) continue;
            n = x.optLong("n", -1);
            at = x.optLong("at");
        }
        if (n < 0) return;
        String page = "TobaHealth/TobaHealth-Relogio.html";
        long left = goal - n;
        if (left <= 0) {
            out.add(new Line("steps", "Meta de passos batida: " + num(n) + ". Tá voando 🏆", page));
            return;
        }
        if (now - at > STEPS_OLD_MS) return;
        if (nowMin >= 21 * 60 && left > 3000) out.add(new Line("steps", num(n) + " passos hoje. Amanhã a gente desconta 👟", page));
        else if (nowMin < 10 * 60 && n < goal / 4) out.add(new Line("steps", "Dia novo: " + num(left) + " passos pela frente. Vai de escada 👟", page));
        else if (left <= 4000) out.add(new Line("steps", "Faltam " + num(left) + " passos pra meta. Uns " + Math.max(5, (left + 499) / 500 * 5) + " min de caminhada resolvem 👟", page));
        else out.add(new Line("steps", "Faltam " + num(left) + " passos pra meta. Bora aumentar isso aí 👟", page));
    }

    // Refeição marcada aqui e que o site ainda não gravou também conta
    private static void protein(List<Line> out, JSONObject data, String today, int nowMin, Set<String> queued) {
        JSONObject p = data.optJSONObject("protein");
        JSONObject days = p == null ? null : p.optJSONObject("days");
        double goal = p == null ? 0 : p.optDouble("goal", 0);
        if (goal <= 0 || days == null || !days.has(today)) return;
        double now = days.optDouble(today, 0);
        String late = "", next = "";
        JSONArray meals = data.optJSONArray("meals");
        for (int i = 0; meals != null && i < meals.length(); i++) {
            JSONObject x = meals.optJSONObject(i);
            if (x == null || !today.equals(x.optString("date"))) continue;
            if (queued.contains(x.optString("id") + "|" + today)) {
                now += x.optDouble("p", 0);
                continue;
            }
            if (x.optBoolean("done")) continue;
            int at = LauncherLogic.minutes(x.optString("time"));
            if (at >= 0 && at < nowMin - 60) late = x.optString("name");
            else if (next.isEmpty()) next = x.optString("name");
        }
        String page = "TobaDiet/TobaDiet-Index.html";
        long have = Math.round(now), want = Math.round(goal);
        if (have >= want) out.add(new Line("protein", "Proteína batida: " + have + " g de " + want + ". Monstro 💪", page));
        else if (!late.isEmpty()) out.add(new Line("protein", "Proteína em " + have + " g de " + want + ". Comeu e não marcou: " + late + "? 🍗", page));
        else if (next.isEmpty()) out.add(new Line("protein", "Ainda faltam " + (want - have) + " g de proteína hoje 🍗", page));
        else if (have > 0) out.add(new Line("protein", "Proteína em dia: " + have + " g de " + want + " 💪", page));
    }

    private static void event(List<Line> out, JSONObject data, String today, int nowMin) {
        JSONArray list = data.optJSONArray("events");
        for (int i = 0; list != null && i < list.length(); i++) {
            JSONObject x = list.optJSONObject(i);
            int at = x == null || !today.equals(x.optString("date")) ? -1 : LauncherLogic.minutes(x.optString("time"));
            if (at <= nowMin || at - nowMin > 120) continue;
            out.add(new Line("event", x.optString("name") + " às " + x.optString("time") + ". Já vai se ajeitando " + x.optString("emoji", "📅"), "TobaRoutine/TobaRoutine-Calendar.html"));
            return;
        }
    }

    // Só o que falta do dia: chuva provável ou calorão
    private static void sky(List<Line> out, JSONObject w, String today, int nowMin) {
        LauncherWeather.Hour wet = null, hot = null;
        for (int h = nowMin / 60 + 1; h < 24; h++) {
            LauncherWeather.Hour x = LauncherWeather.hour(w, today, h);
            if (x == null) continue;
            if (wet == null && x.prob >= 55) wet = x;
            if (x.temp >= 32 && (hot == null || x.temp > hot.temp)) hot = x;
        }
        if (wet != null) out.add(new Line("rain", "Cara de chuva lá pelas " + wet.hour + "h. Leva o guarda-chuva ☔", ""));
        if (hot != null) out.add(new Line("hot", "Vai bater " + hot.temp + "° às " + hot.hour + "h. Bebe água, pai 💧", ""));
    }

    // A frase de antes, com o número de agora; assunto que acabou = a próxima da roda
    static Line pick(List<Line> lines, String key, int turn) {
        for (Line l : lines) if (l.key.equals(key)) return l;
        return lines.isEmpty() ? null : lines.get(Math.floorMod(turn, lines.size()));
    }

    // Voltou pra home: o assunto seguinte ao que tava
    static Line next(List<Line> lines, String key) {
        for (int i = 0; i < lines.size(); i++) if (lines.get(i).key.equals(key)) return lines.get((i + 1) % lines.size());
        return lines.isEmpty() ? null : lines.get(0);
    }

    /* ---------------- App vigiado abrindo ---------------- */

    /* said = { opens, sec } da última vez que ele falou desse app hoje. Fala na 3ª abertura ou com 15 min;
     * depois, a cada 3 aberturas ou 15 min a mais. Toda vez vira papel de parede. De noite não perdoa. */
    static boolean speaks(JSONObject said, long opens, long sec, boolean night) {
        if (night) return true;
        long was = said == null ? 0 : said.optLong("opens"), had = said == null ? 0 : said.optLong("sec");
        return opens - was >= 3 || sec / 900 > had / 900;
    }

    static JSONObject said(long opens, long sec) throws JSONException {
        return new JSONObject().put("opens", opens).put("sec", sec);
    }

    // opens já conta esta abertura. O tom sobe com o vício
    static String open(String app, long opens, long sec, boolean night) {
        String t = time(sec), n = opens + "ª vez";
        if (night) return opens < 2 && sec < 60 ? app + " a essa hora? Já era pra tá dormindo 😴" : n + " hoje, " + t + " de " + app + ". Já era pra tá dormindo 😴";
        if (opens < 2) return "Já deu " + t + " de " + app + " hoje, pai 👀";
        String[] say;
        if (sec >= 3600 || opens >= 15) {
            say = new String[] {"Eita, " + opens + " vezes hoje... Já deu " + t + " de " + app + ", pai 😬",
                    n + ", " + t + " de " + app + ". Eles tão te pagando? 💸",
                    n + ", " + t + " de " + app + ". O Gon tá te julgando 🐈",
                    t + " de " + app + " em " + opens + " idas. Tu queria mesmo ou foi o dedo? 🤨"};
        } else if (sec >= 1800 || opens >= 8) {
            say = new String[] {"Opa, " + opens + " vezes hoje. Já deu " + t + " de " + app + " 👀",
                    n + ", " + t + " de " + app + ". Foi tu ou foi o dedo sozinho? 🤨",
                    n + " hoje, " + t + " de " + app + ". Era isso que tu queria agora?"};
        } else {
            say = new String[] {n + " hoje. " + app + " tá em " + t + " 👀",
                    "De novo, pai? " + n + ", " + t + " de " + app + " 😌"};
        }
        return say[(int) Math.floorMod(opens / 3 + 3, (long) say.length)];
    }

    // Voltou de um app vigiado: quanto foi essa ida e quanto já deu no dia
    static String back(String app, long sec, long total) {
        String tail = total - sec < 60 ? "" : ", " + LauncherLogic.span(total) + " no dia";
        return "Voltou! Foram " + LauncherLogic.span(sec) + " de " + app + tail + (sec >= 1800 ? " 😬" : " 👀");
    }
}
