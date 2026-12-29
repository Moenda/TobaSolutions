package br.com.toba.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.Random;

/** ⏰ Os desafios do despertador: 🧮 conta, 🐑 pular carneiro, 📳 chacoalhar, 🧠 sequência, 🃏 memória e 📷 código. */
abstract class WakeGame {
    interface Listener {
        void progress(String text);

        void active();

        void done();

        void lost(); // 📷 perdeu o código
    }

    static final int CARD = 0xFF161B22, GREEN = 0xFF238636, RED = 0xFFF85149, GOLD = 0xFFE3B341, GRAY = 0xFF30363D;

    final Context c;
    final Listener out;
    final int level;
    final Random rnd = new Random();
    final Handler handler = new Handler(Looper.getMainLooper());

    WakeGame(Context c, int level, Listener out) {
        this.c = c;
        this.level = level;
        this.out = out;
    }

    abstract View view();

    void resume() {
    }

    void pause() {
    }

    // Acabou de vez: nada atrasado (carta virando, botão aparecendo) pode mexer na próxima tela
    void close() {
        pause();
        handler.removeCallbacksAndMessages(null);
    }

    static WakeGame create(Context c, String name, int level, Listener out) {
        switch (name) {
            case "carneiro":
                return new SheepGame(c, level, out);
            case "chacoalhar":
                return new Shake(c, level, out);
            case "sequencia":
                return new Simon(c, level, out);
            case "memoria":
                return new Memory(c, level, out);
            case "codigo":
                return new CodeGame(c, level, out);
            case "perdido":
                return new Sums(c, 3, 8, out);
            default:
                return new Sums(c, level, out);
        }
    }

    static String title(String name) {
        switch (name) {
            case "carneiro":
                return "🐑 Pular carneiro";
            case "chacoalhar":
                return "📳 Chacoalhar";
            case "sequencia":
                return "🧠 Repetir a sequência";
            case "memoria":
                return "🃏 Jogo da memória";
            case "codigo":
                return "📷 Achar o código";
            case "perdido":
                return "🧮 Maratona de contas";
            default:
                return "🧮 Fazer conta";
        }
    }

    // As mesmas cores da página do Despertador
    static int color(String name) {
        switch (name) {
            case "carneiro":
                return 0xFF3FB950;
            case "chacoalhar":
                return 0xFFFF9F43;
            case "sequencia":
                return 0xFFC084FC;
            case "memoria":
                return 0xFFFF6B9D;
            case "codigo":
                return 0xFF2DD4BF;
            default:
                return 0xFF58A6FF;
        }
    }

    // Quanto dá pra ficar parado pensando antes do som voltar
    long grace() {
        return 30_000L;
    }

    int dp(float v) {
        return Math.round(v * c.getResources().getDisplayMetrics().density);
    }

    static GradientDrawable box(Context c, int color) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(14 * c.getResources().getDisplayMetrics().density);
        return g;
    }

    static Button button(Context c, String s, int color, int sp) {
        Button b = new Button(c);
        b.setText(s);
        b.setAllCaps(false);
        b.setTextSize(sp);
        b.setTextColor(Color.WHITE);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setStateListAnimator(null);
        b.setPadding(0, 0, 0, 0);
        b.setBackground(box(c, color));
        return b;
    }

    LinearLayout column() {
        LinearLayout l = new LinearLayout(c);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER_HORIZONTAL);
        return l;
    }

    TextView label(LinearLayout parent, String s, int sp, int color) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        parent.addView(t, new LinearLayout.LayoutParams(-1, -2));
        return t;
    }

    /* ---------------- 🧮 Conta (teclado próprio: o do celular não abre na tela bloqueada) ---------------- */

    static final class Sums extends WakeGame {
        private final int rounds;
        private int ok = 0;
        WakeLogic.Sum sum;
        private String typed = "";
        private TextView question, answer, note;

        Sums(Context c, int level, Listener out) {
            this(c, level, WakeLogic.sumRounds(level), out);
        }

        Sums(Context c, int level, int rounds, Listener out) {
            super(c, level, out);
            this.rounds = rounds;
        }

        @Override
        View view() {
            LinearLayout l = column();
            question = label(l, "", 42, Color.WHITE);
            answer = label(l, "", 42, GOLD);
            note = label(l, " ", 15, RED);
            String[][] keys = {{"1", "2", "3"}, {"4", "5", "6"}, {"7", "8", "9"}, {"⌫", "0", "OK"}};
            for (String[] row : keys) {
                LinearLayout r = new LinearLayout(c);
                for (String k : row) {
                    Button b = button(c, k, "OK".equals(k) ? GREEN : GRAY, 26);
                    b.setOnClickListener(v -> press(k));
                    LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -1, 1);
                    p.setMargins(dp(5), dp(5), dp(5), dp(5));
                    r.addView(b, p);
                }
                l.addView(r, new LinearLayout.LayoutParams(-1, 0, 1));
            }
            next();
            return l;
        }

        private void next() {
            sum = WakeLogic.sum(level, rnd);
            typed = "";
            question.setText(sum.text);
            answer.setText("?");
            out.progress("Acertos: " + ok + " de " + rounds);
        }

        void press(String k) {
            out.active();
            if ("⌫".equals(k)) {
                if (!typed.isEmpty()) typed = typed.substring(0, typed.length() - 1);
            } else if ("OK".equals(k)) {
                if (typed.isEmpty()) return;
                boolean right = Integer.parseInt(typed) == sum.answer;
                if (right && ++ok >= rounds) {
                    out.done();
                    return;
                }
                note.setText(right ? "Boa! Mais uma." : "Era " + sum.answer + ". Toma outra. 😈");
                note.setTextColor(right ? 0xFF3FB950 : RED);
                next();
                return;
            } else if (typed.length() < 5) {
                typed += k;
            }
            answer.setText(typed.isEmpty() ? "?" : typed);
        }
    }

    /* ---------------- 🐑 Pular carneiro ---------------- */

    static final class SheepGame extends WakeGame {
        private Field field;

        SheepGame(Context c, int level, Listener out) {
            super(c, level, out);
        }

        @Override
        View view() {
            field = new Field(c);
            return field;
        }

        @Override
        void resume() {
            if (field == null) return;
            field.last = 0;
            field.running = true;
            field.postInvalidateOnAnimation();
        }

        @Override
        void pause() {
            if (field != null) field.running = false;
        }

        final class Field extends View {
            WakeLogic.Sheep sim;
            boolean running = false;
            long last = 0;
            private boolean over = false;
            private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            private final RectF r = new RectF();

            Field(Context c) {
                super(c);
                setBackground(box(c, 0xFF12203A));
                setClipToOutline(true);
            }

            private float unit() {
                return Math.min(dp(64), getWidth() / 5f);
            }

            @Override
            public boolean onTouchEvent(MotionEvent e) {
                if (e.getActionMasked() == MotionEvent.ACTION_DOWN && sim != null) {
                    out.active();
                    sim.jump();
                }
                return true;
            }

            @Override
            protected void onDraw(Canvas g) {
                if (getWidth() == 0) return;
                float u = unit();
                if (sim == null) {
                    sim = new WakeLogic.Sheep(level, getWidth() / u, rnd);
                    say();
                }
                long now = SystemClock.elapsedRealtime();
                if (running && last > 0 && !over) {
                    // passos curtos: celular engasgado não atravessa a cerca
                    float left = Math.min(0.1f, (now - last) / 1000f);
                    while (left > 0) {
                        if (sim.step(Math.min(left, 0.016f)) != 0) say();
                        left -= 0.016f;
                    }
                }
                last = now;
                paint(g, u);
                if (sim.won() && !over) {
                    over = true;
                    handler.post(out::done);
                }
                if (running && !over) postInvalidateOnAnimation();
            }

            private void say() {
                out.progress((sim.hurt > 0 ? "Tropeçou! −2 🤕  " : "") + "Carneiros: " + sim.score + " de " + sim.goal);
            }

            private void paint(Canvas g, float u) {
                float w = getWidth(), h = getHeight(), ground = h * 0.68f;
                p.setStyle(Paint.Style.FILL);
                // lua e estrelas
                p.setColor(0xFFF0E6B8);
                g.drawCircle(w * 0.8f, h * 0.16f, u * 0.45f, p);
                p.setColor(0x88FFFFFF);
                for (int i = 0; i < 14; i++) g.drawCircle((i * 97 % 100) / 100f * w, (i * 53 % 45) / 100f * h, dp(1.4f), p);
                // chão
                p.setColor(0xFF1F6F3A);
                g.drawRect(0, ground, w, h, p);
                p.setColor(0xFF2EA043);
                g.drawRect(0, ground, w, ground + dp(6), p);
                // cercas
                p.setColor(0xFFC08A4E);
                for (float f : sim.fence) {
                    float x = f * u, fw = WakeLogic.Sheep.FENCE_W * u, top = ground - 0.8f * u;
                    g.drawRect(x, top, x + fw * 0.45f, ground, p);
                    g.drawRect(x + fw * 0.75f, top, x + fw * 1.2f, ground, p);
                    g.drawRect(x - fw * 0.4f, top + u * 0.15f, x + fw * 1.6f, top + u * 0.27f, p);
                    g.drawRect(x - fw * 0.4f, top + u * 0.45f, x + fw * 1.6f, top + u * 0.57f, p);
                }
                sheep(g, u, ground);
                p.setTextAlign(Paint.Align.CENTER);
                p.setTypeface(Typeface.DEFAULT_BOLD);
                p.setTextSize(dp(18));
                p.setColor(0xDDFFFFFF);
                g.drawText("Toca pra pular a cerca", w / 2, ground + (h - ground) * 0.55f, p);
            }

            private void sheep(Canvas g, float u, float ground) {
                float x = WakeLogic.Sheep.X * u - u * 0.15f, base = ground - sim.y * u;
                boolean hurt = sim.hurt > 0;
                p.setColor(0xFF2B2B33);
                float swing = sim.y > 0 ? u * 0.12f : (float) Math.sin(last / 60.0) * u * 0.08f;
                for (int i = 0; i < 4; i++) {
                    float lx = x + u * (0.12f + i * 0.17f) + (i % 2 == 0 ? swing : -swing);
                    g.drawRect(lx, base - u * 0.22f, lx + u * 0.08f, base, p);
                }
                p.setColor(hurt ? 0xFFFFB3AD : 0xFFF5F5F5);
                float[][] wool = {{0.18f, 0.42f, 0.2f}, {0.4f, 0.5f, 0.24f}, {0.62f, 0.42f, 0.2f}, {0.4f, 0.33f, 0.22f}};
                for (float[] b : wool) g.drawCircle(x + b[0] * u, base - b[1] * u, b[2] * u, p);
                p.setColor(0xFF2B2B33);
                r.set(x + u * 0.66f, base - u * 0.66f, x + u * 0.98f, base - u * 0.34f);
                g.drawOval(r, p);
                p.setColor(Color.WHITE);
                g.drawCircle(x + u * 0.87f, base - u * 0.54f, u * 0.05f, p);
            }
        }
    }

    /* ---------------- 📳 Chacoalhar ---------------- */

    static final class Shake extends WakeGame implements SensorEventListener {
        private final int goal;
        private int n = 0;
        private long lastHit = 0;
        private TextView big;

        Shake(Context c, int level, Listener out) {
            super(c, level, out);
            goal = level >= 3 ? 90 : level == 2 ? 60 : 35;
        }

        @Override
        View view() {
            LinearLayout l = column();
            l.setGravity(Gravity.CENTER);
            l.setBackground(box(c, CARD));
            label(l, "📱💥", 60, Color.WHITE);
            big = label(l, String.valueOf(goal), 96, GOLD);
            label(l, "Chacoalha com vontade!", 18, Color.WHITE);
            label(l, "Segura firme. A tela é cara. 😂", 14, 0xFF8B949E);
            out.progress("Faltam " + goal);
            return l;
        }

        @Override
        void resume() {
            SensorManager sm = c.getSystemService(SensorManager.class);
            Sensor s = sm == null ? null : sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
            if (s != null) sm.registerListener(this, s, SensorManager.SENSOR_DELAY_GAME);
        }

        @Override
        void pause() {
            SensorManager sm = c.getSystemService(SensorManager.class);
            if (sm != null) sm.unregisterListener(this);
        }

        @Override
        public void onSensorChanged(SensorEvent e) {
            force(e.values[0], e.values[1], e.values[2], SystemClock.elapsedRealtime());
        }

        void force(float x, float y, float z, long now) {
            double g = Math.sqrt(x * x + y * y + z * z);
            if (n >= goal || g < 20 || now - lastHit < 160) return; // parado = 9,8
            lastHit = now;
            n++;
            out.active();
            big.setText(String.valueOf(goal - n));
            out.progress("Faltam " + (goal - n));
            if (n >= goal) out.done();
        }

        @Override
        public void onAccuracyChanged(Sensor s, int a) {
        }
    }

    /* ---------------- 🧠 Sequência ---------------- */

    static final class Simon extends WakeGame {
        private static final int[] COLORS = {0xFF2EA043, 0xFFDA3633, 0xFF1F6FEB, 0xFFD29922};
        private static final int ROUNDS = 3;
        private final Button[] pads = new Button[4];
        int[] seq = new int[0];
        private int round = 0, at = 0;
        boolean open = false; // vez da pessoa
        private boolean paused = true;
        private TextView note;

        Simon(Context c, int level, Listener out) {
            super(c, level, out);
        }

        @Override
        View view() {
            LinearLayout l = column();
            note = label(l, " ", 18, Color.WHITE);
            for (int row = 0; row < 2; row++) {
                LinearLayout r = new LinearLayout(c);
                for (int k = 0; k < 2; k++) {
                    int i = row * 2 + k;
                    pads[i] = button(c, "", COLORS[i], 20);
                    pads[i].setAlpha(0.35f);
                    pads[i].setContentDescription(new String[] {"Verde", "Vermelho", "Azul", "Amarelo"}[i]);
                    pads[i].setOnClickListener(v -> press(i));
                    LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -1, 1);
                    p.setMargins(dp(8), dp(8), dp(8), dp(8));
                    r.addView(pads[i], p);
                }
                l.addView(r, new LinearLayout.LayoutParams(-1, 0, 1));
            }
            return l;
        }

        @Override
        void resume() {
            paused = false;
            deal("Olha bem...");
        }

        @Override
        void pause() {
            paused = true;
            open = false;
            handler.removeCallbacksAndMessages(null);
        }

        private void deal(String msg) {
            open = false;
            at = 0;
            seq = new int[2 + level + round];
            for (int i = 0; i < seq.length; i++) seq[i] = rnd.nextInt(4);
            note.setText(msg);
            out.progress("Rodada " + (round + 1) + " de " + ROUNDS);
            for (int i = 0; i < seq.length; i++) {
                int pad = seq[i];
                handler.postDelayed(() -> flash(pad, 380), 900 + i * 600L);
            }
            handler.postDelayed(() -> {
                open = true;
                note.setText("Tua vez! Repete.");
                out.active();
            }, 900 + seq.length * 600L);
        }

        private void flash(int i, long ms) {
            pads[i].setAlpha(1f);
            handler.postDelayed(() -> pads[i].setAlpha(0.35f), ms);
        }

        void press(int i) {
            if (!open || paused) return;
            out.active();
            flash(i, 150);
            if (seq[at] != i) {
                deal("Errou! Olha outra... 😈");
                return;
            }
            if (++at < seq.length) return;
            if (++round >= ROUNDS) {
                open = false;
                out.done();
                return;
            }
            deal("Boa! Agora maior...");
        }
    }

    /* ---------------- 🃏 Memória ---------------- */

    static final class Memory extends WakeGame {
        private static final String[] FACES = {"🐑", "☕", "🐈", "🍌", "🚀", "💩", "🦖", "🍕"};
        private static final int BACK = 0xFF3A2233;
        private final int pairs;
        final int[] faces;
        private final Button[] cards;
        private int open = -1, found = 0;
        private boolean wait = false;

        Memory(Context c, int level, Listener out) {
            super(c, level, out);
            pairs = level >= 3 ? 8 : level == 2 ? 6 : 4;
            faces = new int[pairs * 2];
            cards = new Button[faces.length];
            for (int i = 0; i < faces.length; i++) faces[i] = i / 2;
            for (int i = faces.length - 1; i > 0; i--) {
                int k = rnd.nextInt(i + 1), t = faces[i];
                faces[i] = faces[k];
                faces[k] = t;
            }
        }

        @Override
        View view() {
            LinearLayout l = column();
            int cols = pairs == 6 ? 3 : pairs == 4 ? 2 : 4;
            for (int i = 0; i < cards.length; i += cols) {
                LinearLayout r = new LinearLayout(c);
                for (int k = 0; k < cols; k++) {
                    int n = i + k;
                    cards[n] = button(c, "", BACK, 34);
                    cards[n].setContentDescription("Carta " + (n + 1));
                    cards[n].setOnClickListener(v -> press(n));
                    LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -1, 1);
                    p.setMargins(dp(5), dp(5), dp(5), dp(5));
                    r.addView(cards[n], p);
                }
                l.addView(r, new LinearLayout.LayoutParams(-1, 0, 1));
            }
            say();
            return l;
        }

        private void say() {
            out.progress("Pares: " + found + " de " + pairs);
        }

        private void face(int n, boolean up, int color) {
            cards[n].setText(up ? FACES[faces[n]] : "");
            cards[n].setBackground(box(c, color));
        }

        void press(int n) {
            out.active();
            if (wait || n == open || cards[n].getText().length() > 0) return;
            face(n, true, 0xFF1C2A44);
            if (open < 0) {
                open = n;
                return;
            }
            int first = open;
            open = -1;
            if (faces[first] == faces[n]) {
                face(first, true, 0xFF1F6F3A);
                face(n, true, 0xFF1F6F3A);
                found++;
                say();
                if (found >= pairs) out.done();
                return;
            }
            wait = true;
            handler.postDelayed(() -> {
                face(first, false, BACK);
                face(n, false, BACK);
                wait = false;
            }, 800);
        }
    }

    /* ---------------- 📷 Código longe da cama ---------------- */

    static final class CodeGame extends WakeGame {
        private static final long LOST_MS = 45_000L;
        private WakeScanner scanner;
        private TextView note;
        private Button lost;
        private boolean over = false;

        CodeGame(Context c, int level, Listener out) {
            super(c, level, out);
        }

        @Override
        long grace() {
            return 60_000L; // tempo de andar até lá
        }

        @Override
        View view() {
            LinearLayout l = column();
            note = label(l, "Levanta e vai até o teu código.", 18, Color.WHITE);
            scanner = new WakeScanner(c, this::read, this::broken);
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, 0, 1);
            p.setMargins(0, dp(12), 0, dp(12));
            l.addView(scanner, p);
            Button light = button(c, "🔦 Luz", GRAY, 16);
            light.setOnClickListener(v -> {
                out.active();
                scanner.toggleLight();
            });
            l.addView(light, new LinearLayout.LayoutParams(-1, dp(52)));
            lost = button(c, "Perdi o código (faz 8 contas brabas)", GRAY, 15);
            lost.setVisibility(View.INVISIBLE);
            lost.setOnClickListener(v -> out.lost());
            LinearLayout.LayoutParams q = new LinearLayout.LayoutParams(-1, dp(52));
            q.topMargin = dp(8);
            l.addView(lost, q);
            handler.postDelayed(() -> lost.setVisibility(View.VISIBLE), LOST_MS);
            out.progress("Aponta a câmera nele");
            return l;
        }

        void read(String code) {
            if (over) return;
            if (code.equals(Wake.code(c))) {
                over = true;
                out.done();
            } else {
                note.setText("Esse não é o teu código, espertão. 😈");
            }
        }

        void broken() {
            note.setText("A câmera não abriu.");
            lost.setVisibility(View.VISIBLE);
        }

        @Override
        void resume() {
            if (scanner != null) scanner.start();
        }

        @Override
        void pause() {
            if (scanner != null) scanner.stop();
        }
    }
}
