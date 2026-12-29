package br.com.toba.app;

import org.json.JSONArray;

import java.util.Calendar;
import java.util.Locale;
import java.util.Random;

/** ⏰ Contas puras do despertador (sem tela nem sistema): próxima hora, contas de cabeça e o pulo do carneiro. */
final class WakeLogic {
    private static final String[] DAY_CODES = {"SU", "MO", "TU", "WE", "TH", "FR", "SA"};

    private WakeLogic() {}

    static boolean validTime(String t) {
        return t != null && t.matches("([01]\\d|2[0-3]):[0-5]\\d");
    }

    // Próximo toque depois de agora. days vazio = o próximo HH:MM que vier. skip = dia pra pular.
    static long nextAt(String time, JSONArray days, String skip, long now) {
        if (!validTime(time)) return -1;
        boolean once = days == null || days.length() == 0;
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(now);
        for (int i = 0; i < 15; i++) {
            // hora refeita todo dia: somar 24 h erraria no horário de verão
            cal.set(Calendar.HOUR_OF_DAY, Integer.parseInt(time.substring(0, 2)));
            cal.set(Calendar.MINUTE, Integer.parseInt(time.substring(3)));
            cal.set(Calendar.SECOND, 0);
            cal.set(Calendar.MILLISECOND, 0);
            long at = cal.getTimeInMillis();
            if (at > now && (once || has(days, DAY_CODES[cal.get(Calendar.DAY_OF_WEEK) - 1]))
                    && !iso(cal).equals(skip)) return at;
            cal.add(Calendar.DAY_OF_MONTH, 1);
        }
        return -1;
    }

    private static boolean has(JSONArray l, String v) {
        for (int i = 0; i < l.length(); i++) if (v.equals(l.optString(i))) return true;
        return false;
    }

    static String iso(Calendar cal) {
        return String.format(Locale.ROOT, "%04d-%02d-%02d", cal.get(Calendar.YEAR),
                cal.get(Calendar.MONTH) + 1, cal.get(Calendar.DAY_OF_MONTH));
    }

    /* ---------------- 🔉 Som durante o desafio ---------------- */

    static final long STUCK_MS = 120_000L; // só esbarrando na tela, sem avançar: o som volta
    private static final long RISE_MS = 10_000L;

    // Quanto tempo de som baixo ainda resta (0 ou menos = já devia estar subindo)
    static long quietLeft(long now, long touch, long progress, long grace) {
        return touch <= 0 ? 0 : Math.min(touch + grace, progress + STUCK_MS) - now;
    }

    /** Volume de 0 a 1. Mexendo no desafio = quiet. Parou = sobe em 10 s até o talo. Sem desafio = subida normal. */
    static float gain(long now, long since, long rampMs, boolean inGame, long touch, long progress, long grace, float quiet) {
        if (inGame && touch > 0) {
            long left = quietLeft(now, touch, progress, grace);
            return left > 0 ? quiet : Math.min(1f, quiet + (1 - quiet) * -left / RISE_MS);
        }
        return rampMs <= 0 ? 1f : Math.min(1f, 0.2f + 0.8f * (now - since) / rampMs);
    }

    static float quietGain(String name) {
        return "mudo".equals(name) ? 0f : "medio".equals(name) ? 0.18f : 0.06f;
    }

    /* ---------------- 🧮 Conta ---------------- */

    static final class Sum {
        final String text;
        final int answer;

        Sum(String text, int answer) {
            this.text = text;
            this.answer = answer;
        }
    }

    static Sum sum(int level, Random r) {
        if (level <= 1) {
            int a = 12 + r.nextInt(48), b = 13 + r.nextInt(37);
            return new Sum(a + " + " + b, a + b);
        }
        if (level == 2) {
            int a = 3 + r.nextInt(7), b = 4 + r.nextInt(6), k = 11 + r.nextInt(29);
            return new Sum(a + " × " + b + " + " + k, a * b + k);
        }
        int a = 13 + r.nextInt(17), b = 6 + r.nextInt(4), k = 17 + r.nextInt(60);
        return new Sum(a + " × " + b + " − " + k, a * b - k);
    }

    static int sumRounds(int level) {
        return level >= 3 ? 4 : 3;
    }

    /* ---------------- 🐑 Pular carneiro ---------------- */

    /**
     * Medidas em "carneiros" (1 = largura dele). Só apertar sem parar não ganha: o pulo passa pouco
     * da cerca, o espaço entre elas varia e cada tropeço tira 2 pontos.
     */
    static final class Sheep {
        static final float X = 1.2f, W = 0.5f, FENCE_W = 0.22f, FENCE_H = 0.95f;
        static final float VY = 6.6f, G = 14f;
        final int goal;
        final float speed;
        final float width;
        float y = 0, vy = 0, hurt = 0;
        int score = 0;
        final float[] fence = new float[3];
        final boolean[] passed = new boolean[3];
        private final Random rnd;

        Sheep(int level, float width, Random rnd) {
            this.goal = level >= 3 ? 16 : level == 2 ? 11 : 7;
            this.speed = level >= 3 ? 4.6f : level == 2 ? 3.9f : 3.2f;
            this.width = width;
            this.rnd = rnd;
            for (int i = 0; i < fence.length; i++) fence[i] = (i == 0 ? width + 1.5f : fence[i - 1] + gap());
        }

        private float gap() {
            return speed * (1.25f + rnd.nextFloat() * 1.1f);
        }

        boolean jump() {
            if (y > 0 || hurt > 0) return false;
            vy = VY;
            y = 0.001f;
            return true;
        }

        // 1 = pulou uma cerca, -1 = tropeçou, 0 = nada
        int step(float dt) {
            int event = 0;
            if (hurt > 0) hurt = Math.max(0, hurt - dt);
            if (y > 0) {
                y += vy * dt;
                vy -= G * dt;
                if (y <= 0) {
                    y = 0;
                    vy = 0;
                }
            }
            float last = 0;
            for (float f : fence) last = Math.max(last, f);
            for (int i = 0; i < fence.length; i++) {
                fence[i] -= speed * dt;
                boolean over = fence[i] < X + W && fence[i] + FENCE_W > X;
                if (!passed[i] && over && y < FENCE_H) {
                    passed[i] = true;
                    hurt = 0.7f;
                    score = Math.max(0, score - 2);
                    event = -1;
                } else if (!passed[i] && fence[i] + FENCE_W <= X) {
                    passed[i] = true;
                    score += 1;
                    event = 1;
                }
                if (fence[i] < -1) {
                    fence[i] = Math.max(width + 0.5f, last + gap());
                    last = fence[i];
                    passed[i] = false;
                }
            }
            return event;
        }

        boolean won() {
            return score >= goal;
        }
    }
}
