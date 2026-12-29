package br.com.toba.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

/**
 * ⏰ Tela do despertador, por cima do bloqueio. Nativa de propósito: funciona sem internet, sem o
 * site e antes do 1º desbloqueio. Voltar e volume não fazem nada; sair daqui não cala o alarme.
 */
public class WakeActivity extends Activity {
    static volatile boolean visible = false;
    static volatile boolean inGame = false;
    private static final String[] LINES = {
            "O boleto não vai se pagar sozinho. 💸",
            "O gato já acordou e tá te julgando. 🐈",
            "Mais 5 minutinhos é o golpe mais velho do mundo. 🪤",
            "Levanta que o café não se coa sozinho. ☕",
            "Teu travesseiro já pediu demissão. 🛌",
    };

    private final Handler handler = new Handler(Looper.getMainLooper());
    private LinearLayout root;
    private TextView clock, sound;
    private WakeGame game;
    private boolean finished = false;

    static Intent intent(Context c) {
        return new Intent(c, WakeActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        setShowWhenLocked(true);
        setTurnScreenOn(true);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(0xFF0D1117);
        getWindow().setNavigationBarColor(0xFF0D1117);
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setBackgroundColor(0xFF0D1117);
        int p = dp(20);
        root.setPadding(p, dp(28), p, p);
        setContentView(root);
        showRing();
    }

    // Tocou de novo (fim da soneca) com a tela ainda aberta
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (game == null) showRing();
    }

    @Override
    protected void onResume() {
        super.onResume();
        visible = true;
        handler.removeCallbacks(tick);
        handler.post(tick);
        if (game != null) game.resume();
    }

    @Override
    protected void onPause() {
        visible = false;
        handler.removeCallbacks(tick);
        if (game != null) game.pause();
        super.onPause();
    }

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            if (clock != null) clock.setText(Wake.clock(System.currentTimeMillis()));
            // parou de tocar por outro motivo (desistiu, soneca pelo tempo): fecha
            if (!finished && !Wake.ringing(WakeActivity.this)) {
                finish();
                return;
            }
            showSound();
            handler.postDelayed(this, game == null ? 1000 : 250);
        }
    };

    /* ---------------- Telas ---------------- */

    private void showRing() {
        JSONObject ring = Wake.ring(this);
        if (ring == null) {
            finish();
            return;
        }
        closeGame();
        root.removeAllViews();
        root.setGravity(Gravity.CENTER);
        bright(true);
        boolean test = ring.optBoolean("test");
        text(test ? "🧪 TESTE" : "⏰ ACORDA!", 18, 0xFFE3B341, true);
        clock = text(Wake.clock(System.currentTimeMillis()), 84, Color.WHITE, true);
        String label = ring.optString("label");
        if (!label.isEmpty()) text(label, 20, Color.WHITE, true);
        TextView line = text(LINES[(int) (Math.abs(ring.optLong("startedAt") / 1000) % LINES.length)], 16, 0xFFB1BAC4, false);
        margin(line, 8, 40);
        int step = Wake.step(ring), total = Wake.games(ring).length();
        String name = Wake.games(ring).optString(step);
        button(WakeGame.title(name), 0xFF238636, 22, 72, v -> showGame(name));
        TextView hint = text(total == 1 ? "O alarme só cala quando tu terminar."
                : step == 0 ? "São " + total + " desafios. Só cala no último. 😈" : "Já foi " + step + " de " + total + ". Continua daí.", 14, 0xFF8B949E, false);
        margin(hint, 6, 26);
        int left = Wake.snoozesLeft(this);
        if (left > 0) {
            button("😴 Soneca de " + Wake.snoozeMin(this) + " min (" + (left == 1 ? "última" : "restam " + left) + ")", 0xFF30363D, 16, 54, v -> {
                if (Wake.snooze(this, System.currentTimeMillis())) {
                    WakeService.refresh(this);
                    finish();
                }
            });
        }
        if (test) button("Sair do teste", 0xFF30363D, 16, 54, v -> {
            if (Wake.quitTest(this, System.currentTimeMillis())) {
                WakeService.refresh(this);
                finish();
            }
        });
    }

    // Tocando = tela no brilho máximo, mesmo com o celular no mínimo de madrugada. No desafio volta pro teu.
    private void bright(boolean on) {
        WindowManager.LayoutParams p = getWindow().getAttributes();
        p.screenBrightness = on ? 1f : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
        getWindow().setAttributes(p);
    }

    private void showSound() {
        if (game == null || sound == null) return;
        long left = WakeLogic.quietLeft(SystemClock.elapsedRealtime(), WakeService.lastTouch, WakeService.lastProgress, WakeService.grace);
        String t = left > 10_000 ? "🔉 Abaixei o som pra tu pensar" : left > 0 ? "🔉 Mexe aí, ou o som volta em " + (left / 1000 + 1) : "🔊 Parou? Então volta o barulho!";
        if (!t.contentEquals(sound.getText())) {
            sound.setText(t);
            sound.setTextColor(left > 10_000 ? 0xFF8B949E : left > 0 ? 0xFFE3B341 : 0xFFFF7B72);
        }
    }

    private void showGame(String name) {
        closeGame();
        touched(true);
        bright(false);
        JSONObject ring = Wake.ring(this);
        int step = Wake.step(ring), total = Wake.games(ring).length();
        root.removeAllViews();
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        clock = text(Wake.clock(System.currentTimeMillis()), 24, 0xFF8B949E, true);
        if (total > 1) text("Desafio " + (step + 1) + " de " + total, 14, 0xFF8B949E, true);
        text(WakeGame.title(name), 22, WakeGame.color(name), true);
        TextView progress = text("", 16, 0xFFE3B341, true);
        margin(progress, 4, 2);
        sound = text("", 13, 0xFF8B949E, false);
        margin(sound, 0, 10);
        game = WakeGame.create(this, name, Wake.level(this), new WakeGame.Listener() {
            @Override
            public void progress(String t) {
                if (!t.contentEquals(progress.getText())) touched(true); // andou: o som baixo ganha mais tempo
                progress.setText(t);
            }

            @Override
            public void active() {
                touched(false);
            }

            @Override
            public void done() {
                if (Wake.nextStep(WakeActivity.this)) showStep();
                else finishRing();
            }

            @Override
            public void lost() {
                Wake.lostCode(WakeActivity.this);
                showStep();
            }
        });
        WakeService.grace = game.grace();
        inGame = true;
        WakeService.poke();
        showSound();
        root.addView(game.view(), new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1));
        if (visible) game.resume();
    }

    private void showStep() {
        JSONObject ring = Wake.ring(this);
        if (ring == null) finish();
        else showGame(Wake.games(ring).optString(Wake.step(ring)));
    }

    private void finishRing() {
        if (finished) return;
        finished = true;
        boolean check = Wake.config(this).optBoolean("check");
        int checkMin = Wake.clamp(Wake.config(this).optInt("checkMin", 5), 5, 15);
        JSONObject ring = Wake.ring(this);
        boolean test = ring != null && ring.optBoolean("test");
        Wake.done(this, System.currentTimeMillis());
        WakeService.refresh(this);
        closeGame();
        root.removeAllViews();
        root.setGravity(Gravity.CENTER);
        clock = null;
        text("🏆", 72, Color.WHITE, true);
        text("Tá de pé! Bom dia, parça.", 26, Color.WHITE, true);
        TextView t = text(check && !test ? "Daqui a " + checkMin + " min eu confiro se tu não voltou pra cama. 👀" : "Nunca foi sorte. Foi despertador. 🙏", 16, 0xFFB1BAC4, false);
        margin(t, 8, 40);
        button("Bora 👊", 0xFF238636, 20, 64, v -> finish());
        handler.postDelayed(this::finish, 20_000);
    }

    private void closeGame() {
        if (game != null) game.close();
        game = null;
        sound = null;
        inGame = false;
    }

    private void touched(boolean progress) {
        WakeService.touched(progress);
    }

    @Override
    protected void onDestroy() {
        closeGame();
        super.onDestroy();
    }

    /* ---------------- Sem fuga ---------------- */

    @Override
    @SuppressWarnings({"deprecation", "MissingSuperCall"})
    public void onBackPressed() {
        // voltar não cala despertador
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        if (k == KeyEvent.KEYCODE_VOLUME_DOWN || k == KeyEvent.KEYCODE_VOLUME_UP || k == KeyEvent.KEYCODE_VOLUME_MUTE) return true;
        return super.dispatchKeyEvent(e);
    }

    // Na telinha de jogo, encostar já conta como "tá fazendo": o som abaixa pra pensar
    @Override
    public boolean dispatchTouchEvent(MotionEvent e) {
        if (game != null) touched(false);
        return super.dispatchTouchEvent(e);
    }

    /* ---------------- Peças ---------------- */

    private TextView text(String s, int sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        root.addView(t, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        return t;
    }

    private void margin(View v, int top, int bottom) {
        LinearLayout.LayoutParams p = (LinearLayout.LayoutParams) v.getLayoutParams();
        p.topMargin = dp(top);
        p.bottomMargin = dp(bottom);
    }

    private void button(String s, int color, int sp, int height, View.OnClickListener click) {
        Button b = WakeGame.button(this, s, color, sp);
        b.setOnClickListener(click);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(height));
        p.topMargin = dp(10);
        root.addView(b, p);
    }

    private int dp(float v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
