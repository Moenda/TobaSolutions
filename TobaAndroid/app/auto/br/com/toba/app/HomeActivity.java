package br.com.toba.app;

import android.app.Activity;
import android.app.AlarmManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.LauncherApps;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorMatrix;
import android.graphics.ColorMatrixColorFilter;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.net.Uri;
import android.animation.ValueAnimator;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.UserHandle;
import android.provider.Settings;
import android.text.Editable;
import android.text.TextUtils;
import android.text.TextWatcher;
import android.view.GestureDetector;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.widget.BaseAdapter;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * v2.82 (APK 4.3): 📱 Toba Launcher, a tela inicial. Tudo NATIVO e nada aqui depende do site abrir
 * (ele só manda uma cópia dos números, LauncherStore.KEY_DATA) nem da internet (só o clima usa, LauncherWeather).
 *
 * Regra nº 1: é a tela inicial do celular de alguém. Nunca pode prender a pessoa:
 * - nasce desligada no manifest; liga/desliga pelo site (TobaBridge.launcherOn);
 * - 3 aberturas seguidas que caem antes de 4 s = se desliga sozinha e o Android volta pro outro launcher;
 * - segurar o fundo sempre oferece "Voltar pro launcher antigo";
 * - app dormindo à noite some da vista, mas continua na lista, com freio. Telefone nunca tem freio.
 */
public class HomeActivity extends Activity {
    private static final int WHITE = 0xFFEFF7F3, SOFT = 0xB3FFFFFF, GREEN = 0xFF36C98F, PURPLE = 0xFF6B5ACD, RAIN = 0xFF7CC4FF, CORAL = 0xFFF0A080;
    private static final android.animation.TimeInterpolator SOFT_STOP = new android.view.animation.DecelerateInterpolator(2f);
    private static final int MAX_BOOTS = 3;
    static final int TIME_NOTIF = 3010;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private HomeScene scene;
    private LinearLayout home;
    private Letters letters;
    private LinearLayout dock;      // o Cloba, flutuando em cima da fileira de baixo
    private LauncherMedia media;
    private LauncherWeather weather;
    private JSONObject cfg = new JSONObject();
    private Map<String, Long> use;  // uso de 30 dias, só com "mais usados primeiro" ligado
    private FrameLayout overlay;   // lista de apps, freio, menu ou "larguei o celular"
    private String overlayKind = "";
    private AppList appList;
    private List<LauncherApp> apps = new ArrayList<>();
    private LauncherLogic.Item pending; // marcado na tela, ainda dá pra desfazer
    private GestureDetector gestures;
    private int topInset, bottomInset;
    private boolean night, resumed;
    private int brakeRun = 0;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(null); // sempre do zero: a home não tem estado pra restaurar
        SharedPreferences p = LauncherStore.prefs(this);
        int boots = p.getInt("boots", 0) + 1;
        if (boots > MAX_BOOTS) {
            p.edit().putBoolean("crashed", true).commit();
            LauncherStore.setOn(this, false);
            Toast.makeText(this, "O Toba Launcher engasgou e se desligou. Voltando pro outro.", Toast.LENGTH_LONG).show();
            startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
            return;
        }
        p.edit().putInt("boots", boots).commit();

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 29) getWindow().setNavigationBarContrastEnforced(false);

        root = new FrameLayout(this);
        root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        scene = new HomeScene(this);
        root.addView(scene, new FrameLayout.LayoutParams(-1, -1));
        home = new LinearLayout(this);
        home.setOrientation(LinearLayout.VERTICAL);
        home.setClipToPadding(false); // a fileira de baixo passa por baixo das letras
        root.addView(home, new FrameLayout.LayoutParams(-1, -1));
        overlay = new FrameLayout(this);
        overlay.setVisibility(View.GONE);
        overlay.setClickable(true);
        root.addView(overlay, new FrameLayout.LayoutParams(-1, -1));
        dock = new LinearLayout(this);
        dock.setOrientation(LinearLayout.VERTICAL);
        root.addView(dock, new FrameLayout.LayoutParams(-2, -2, Gravity.END | Gravity.BOTTOM));
        root.setClipChildren(false); // a onda das letras sai da faixa delas
        letters = new Letters(this);
        root.addView(letters, new FrameLayout.LayoutParams(dp(40), -1, Gravity.END));
        root.setOnApplyWindowInsetsListener((v, in) -> {
            boolean moved = topInset != in.getSystemWindowInsetTop() || bottomInset != in.getSystemWindowInsetBottom();
            topInset = in.getSystemWindowInsetTop();
            bottomInset = in.getSystemWindowInsetBottom();
            if (moved) handler.post(() -> { // a altura que sobra mudou: o clima refaz a conta se cabe
                if (resumed) render();
            });
            home.setPadding(dp(26), topInset + dp(26), dp(48), Math.min(bottomInset, dp(48)) + dp(16));
            placeDock();
            overlay.setPadding(0, topInset, 0, bottomInset);
            return in;
        });
        setContentView(root);

        gestures = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            @Override
            public boolean onFling(MotionEvent a, MotionEvent b, float vx, float vy) {
                if (a == null || !overlayKind.isEmpty() || a.getX() > root.getWidth() - dp(44)) return false;
                if (Math.abs(vy) < Math.abs(vx) * 1.4f || Math.abs(b.getY() - a.getY()) < dp(70)) return false;
                if (vy < 0) showApps((char) 0, true);
                else openNotifications();
                return true;
            }
        });
        home.setOnLongClickListener(v -> {
            showHomeMenu();
            return true;
        });

        media = new LauncherMedia(this, handler, () -> {
            if (resumed) render();
        });
        weather = new LauncherWeather(this, handler, () -> {
            if (resumed) render();
        });
        LauncherApps la = getSystemService(LauncherApps.class);
        if (la != null) la.registerCallback(packages, handler);
        loadApps();
        render();
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent e) {
        if (gestures != null && gestures.onTouchEvent(e)) {
            // virou gesto: o toque não pode também abrir o app que estava embaixo do dedo
            MotionEvent cancel = MotionEvent.obtain(e);
            cancel.setAction(MotionEvent.ACTION_CANCEL);
            super.dispatchTouchEvent(cancel);
            cancel.recycle();
            return true;
        }
        return super.dispatchTouchEvent(e);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        closeOverlay(); // apertou Home estando na home
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (root == null) return;
        resumed = true;
        learn();
        cfg = LauncherStore.cfg(this);
        if (cfg.optBoolean("media")) media.start();
        orderApps();
        if (cfg.optBoolean("weather")) weather.refresh();
        LauncherLock.sync(this);
        IntentFilter f = new IntentFilter(Intent.ACTION_TIME_TICK);
        f.addAction(Intent.ACTION_TIME_CHANGED);
        f.addAction(Intent.ACTION_TIMEZONE_CHANGED);
        f.addAction(AlarmManager.ACTION_NEXT_ALARM_CLOCK_CHANGED);
        registerReceiver(clock, f); // só avisos do próprio sistema
        render();
        handler.postDelayed(healthy, 4000);
    }

    @Override
    protected void onPause() {
        if (root != null) {
            resumed = false;
            handler.removeCallbacks(healthy);
            // saiu da tela sem cair: também conta como abertura boa
            LauncherStore.prefs(this).edit().putInt("boots", 0).apply();
            media.stop();
            weather.stop();
            unregisterReceiver(clock);
            commitPending();
        }
        super.onPause();
    }

    @Override
    protected void onStop() {
        super.onStop();
        // "larguei o celular" fica: apagar a tela é justamente o esperado
        if (root != null && !overlayKind.equals("put")) closeOverlay();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        LauncherApps la = getSystemService(LauncherApps.class);
        if (la != null && root != null) la.unregisterCallback(packages);
        super.onDestroy();
    }

    @Override
    @SuppressWarnings({"deprecation", "MissingSuperCall"})
    public void onBackPressed() {
        closeOverlay(); // na home, voltar não faz nada
    }

    private final Runnable healthy = () -> LauncherStore.prefs(this).edit().putInt("boots", 0).putBoolean("crashed", false).apply();

    private final BroadcastReceiver clock = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
            if (cfg.optBoolean("weather")) weather.refresh();
            render();
        }
    };

    private final LauncherApps.Callback packages = new LauncherApps.Callback() {
        @Override
        public void onPackageRemoved(String p, UserHandle u) {
            reload();
        }

        @Override
        public void onPackageAdded(String p, UserHandle u) {
            reload();
        }

        @Override
        public void onPackageChanged(String p, UserHandle u) {
            reload();
        }

        @Override
        public void onPackagesAvailable(String[] p, UserHandle u, boolean r) {
            reload();
        }

        @Override
        public void onPackagesUnavailable(String[] p, UserHandle u, boolean r) {
            reload();
        }
    };

    private void reload() {
        handler.removeCallbacks(reloadNow);
        handler.postDelayed(reloadNow, 400); // atualização da loja manda vários avisos seguidos
    }

    private final Runnable reloadNow = () -> {
        LauncherApp.forgetIcons();
        loadApps();
        render();
        if (overlayKind.equals("apps") && appList != null) appList.filter("");
    };

    private void loadApps() {
        apps = LauncherApp.load(this);
        if (!LauncherStore.prefs(this).contains(LauncherStore.KEY_FAVS) && !apps.isEmpty()) {
            LauncherStore.setFavs(this, LauncherApp.firstFavs(this, apps));
        }
        orderApps();
    }

    // Escondidos saem das letras; com "mais usados primeiro" a conta do uso roda fora da tela
    private void orderApps() {
        cfg = LauncherStore.cfg(this);
        boolean byUse = cfg.optBoolean("byUse");
        LauncherApp.sort(apps, byUse ? use : null);
        List<LauncherApp> seen = new ArrayList<>();
        for (LauncherApp a : apps) if (!hidden(a)) seen.add(a);
        letters.setApps(seen);
        if (!byUse || use != null) return;
        use = new HashMap<>();
        new Thread(() -> {
            Map<String, Long> month = ScreenReader.month(this);
            handler.post(() -> {
                use = month;
                LauncherApp.sort(apps, use);
            });
        }).start();
    }

    private boolean hidden(LauncherApp a) {
        return LauncherStore.obj(this, LauncherStore.KEY_HIDDEN).optBoolean(a.pkg);
    }

    private LauncherApp find(String key) {
        for (LauncherApp a : apps) if (a.key.equals(key)) return a;
        return null;
    }

    private boolean drains(LauncherApp a) {
        if (a.free(this)) return false;
        return LauncherLogic.drains(LauncherStore.obj(this, LauncherStore.KEY_DRAIN), a.pkg, a.game);
    }

    // 💬 App que o Cloba vigia: recado ao abrir, sem segurar ninguém
    private boolean watched(LauncherApp a) {
        return !a.free(this) && LauncherLogic.watched(LauncherStore.obj(this, LauncherStore.KEY_TALK), LauncherStore.obj(this, LauncherStore.KEY_DRAIN), a.pkg, a.game);
    }

    /* ---------------- 💬 O que o Cloba sabe do dia ---------------- */

    private Map<String, long[]> usage; // uso de hoje, relido toda vez que a home volta. null = ainda lendo (ou sem acesso)
    private String usageDay = "";
    private LauncherApp waiting;       // abriu antes da leitura acabar: o recado sai assim que ela chegar
    private LauncherApp out;           // app vigiado que saiu daqui, pra contar a volta
    private long outSec;
    private String backLine = "";
    private String lineKey = "";
    private boolean turn;              // voltou pra home: a próxima frase é outra

    private void learn() {
        turn = true;
        backLine = "";
        usage = null;
        String day = LocalDate.now().toString();
        LauncherApp from = out;
        long had = outSec;
        out = null;
        new Thread(() -> {
            Map<String, long[]> u = ScreenReader.today(this);
            handler.post(() -> {
                usage = u;
                usageDay = day;
                LauncherApp late = waiting;
                waiting = null;
                if (u == null) return;
                if (late != null) {
                    remark(late);
                    return;
                }
                long[] x = from == null ? null : u.get(from.pkg);
                if (x != null && x[0] - had >= 60) backLine = LauncherTalk.back(from.name, x[0] - had, x[0]);
                if (resumed) render();
            });
        }).start();
        JSONObject s = LauncherStore.obj(this, LauncherStore.KEY_STEPS);
        if (Build.VERSION.SDK_INT < 34 || (day.equals(s.optString("date")) && Math.abs(System.currentTimeMillis() - s.optLong("at")) < 600000L)) return;
        HealthReader.stepsToday(this, n -> handler.post(() -> {
            try {
                LauncherStore.put(this, LauncherStore.KEY_STEPS, new JSONObject().put("date", day).put("n", n).put("at", System.currentTimeMillis()));
            } catch (JSONException ignored) {
                // chaves fixas
            }
            if (resumed) render();
        }));
    }

    // O recado sai junto com o app: nada de espera
    private void remark(LauncherApp a) {
        if (usage == null) {
            waiting = a;
            return;
        }
        if (!usageDay.equals(LocalDate.now().toString())) return;
        long[] u = usage.getOrDefault(a.pkg, new long[2]);
        out = a;
        outSec = u[0];
        long opens = u[1] + 1;
        if (!LauncherTalk.speaks(LauncherStore.said(this, a.pkg), opens, u[0], night)) return;
        LauncherStore.setSaid(this, a.pkg, opens, u[0]);
        Toast.makeText(getApplicationContext(), LauncherTalk.open(a.name, opens, u[0], night), Toast.LENGTH_LONG).show();
    }

    private LauncherTalk.Line line(JSONObject data, String today) {
        if (!backLine.isEmpty()) return new LauncherTalk.Line("back", backLine, "TobaRoutine/TobaRoutine-Screen.html");
        long[] all = usage == null || !usageDay.equals(today) ? null : usage.get(ScreenReader.TOTAL);
        List<LauncherTalk.Line> lines = LauncherTalk.lines(data, LauncherStore.obj(this, LauncherStore.KEY_STEPS), LauncherStore.obj(this, LauncherWeather.KEY),
                all == null ? -1 : all[0], today, nowMin, LauncherLogic.minutes(hours[0]), LauncherStore.queued(this), System.currentTimeMillis());
        LauncherTalk.Line l = turn ? LauncherTalk.next(lines, lineKey) : LauncherTalk.pick(lines, lineKey, 0);
        turn = false;
        if (l != null && resumed) lineKey = l.key; // o desenho de antes de abrir não gasta assunto
        return l;
    }

    /* ================= Tela inicial ================= */

    private int nowMin;
    private String[] hours;

    private void render() {
        if (isFinishing()) return;
        long now = System.currentTimeMillis();
        LocalTime t = LocalTime.now();
        nowMin = t.getHour() * 60 + t.getMinute();
        String today = LocalDate.now().toString();
        JSONObject data = LauncherStore.obj(this, LauncherStore.KEY_DATA);
        cfg = LauncherStore.cfg(this);
        hours = LauncherLogic.hours(data, cfg, now);
        int bed = LauncherLogic.minutes(hours[0]), wake = LauncherLogic.minutes(hours[1]);
        night = LauncherLogic.isNight(nowMin, bed, wake);
        scene.setLight(HomeScene.lightAt(t.getHour(), night), cfg.optString("pal"), cfg.optString("bg").equals("meu"), night);
        placeDock();

        home.removeAllViews();
        boolean clean = !night && cfg.optBoolean("clean");
        if (clean) home.addView(new View(this), new LinearLayout.LayoutParams(-1, 0, 0.45f)); // respiro em cima
        TextView big = text(home, t.format(DateTimeFormatter.ofPattern("HH:mm")), 0, WHITE);
        big.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, 78);
        big.setTypeface(Typeface.create("sans-serif-light", Typeface.NORMAL));
        big.setIncludeFontPadding(false);
        big.setOnClickListener(v -> openAlarm());
        String date = LocalDate.now().format(DateTimeFormatter.ofPattern("EEEE, d 'de' MMMM", new Locale("pt", "BR")));
        TextView sub = text(home, night ? LauncherLogic.bedText(nowMin, bed) : date, 16, SOFT);
        sub.setOnClickListener(v -> openToba("TobaRoutine/TobaRoutine-Calendar.html"));
        margin(sub, 2, 6, 0, 0);
        String song = media.title();
        boolean strip = !night && !clean && cfg.optBoolean("weather") && weatherFits(!song.isEmpty());
        infoLine(data, today, now, strip);

        if (night) nightCard(data);
        else if (shows("card") || pending != null) dayCard(data, today);
        if (strip) weatherStrip(today);

        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, 0, 1);
        lp.topMargin = dp(18);
        lp.rightMargin = dp(clobaRoom()); // o Cloba flutua do lado das últimas linhas
        home.addView(list, lp);
        if (clean) { // a lista ocupa só o que precisa e a sobra vira respiro
            lp.height = -2;
            lp.weight = 0;
            home.addView(new View(this), new LinearLayout.LayoutParams(-1, 0, 1));
        }
        int rowDp = song.isEmpty() ? 58 : 52;
        int slept = 0;
        for (LauncherApp a : apps) if (drains(a)) slept++;
        int shown = 0;
        for (String key : LauncherStore.favs(this)) {
            LauncherApp a = find(key);
            if (a == null || (night && drains(a)) || shown >= (night ? LauncherLogic.MAX_FAVS - 1 : LauncherLogic.MAX_FAVS)) continue;
            shown++;
            View row = row(list, icon(a), a.name, "");
            row.getLayoutParams().height = dp(rowDp);
            row.setOnClickListener(v -> launch(a));
            row.setOnLongClickListener(v -> {
                showAppMenu(a);
                return true;
            });
        }
        if (night && slept > 0) {
            TextView z = text(list, "💤 Os apps que sugam foram dormir. Voltam às " + hours[1] + ".", 15, SOFT);
            margin(z, 0, 14, 0, 0);
            z.setOnClickListener(v -> showApps('*', false));
        }
        if (shown == 0 && !night) text(list, "Segura um app na lista de letras e bota ele aqui.", 15, SOFT);

        if (!song.isEmpty()) mediaRow(song);
        if (night) {
            LinearLayout f = bottomRow();
            f.setGravity(Gravity.CENTER_VERTICAL);
            TextView b = pill(f, "Larguei o celular", PURPLE, WHITE);
            b.setLayoutParams(new LinearLayout.LayoutParams(0, dp(58), 1));
            b.setOnClickListener(v -> showPut());
        } else if (shows("foot")) {
            footer(data, today);
        }
    }

    // Embaixo da data: ⏰ próximo despertador e o próximo evento do Calendar
    private void infoLine(JSONObject data, String today, long now, boolean strip) {
        LinearLayout line = new LinearLayout(this);
        line.setGravity(Gravity.CENTER_VERTICAL);
        line.setMinimumHeight(dp(24));
        home.addView(line, new LinearLayout.LayoutParams(-1, -2));
        margin(line, 2, 0, 0, 14);
        long at = cfg.optBoolean("alarm", true) ? LauncherStore.nextAlarm(this) : 0;
        if (at > 0 && at - now < 86400000L) small(line, "⏰ " + Wake.clock(at), 0).setOnClickListener(v -> openAlarm());
        else if (night && cfg.optBoolean("alarm", true)) small(line, "⏰ sem alarme", 0).setOnClickListener(v -> openAlarm());
        String sky = strip || !cfg.optBoolean("weather") || !LauncherWeather.allowed(this) ? ""
                : LauncherWeather.line(LauncherStore.obj(this, LauncherWeather.KEY), today, LocalDate.now().plusDays(1).toString(), nowMin);
        if (!sky.isEmpty()) small(line, sky, 0).setOnClickListener(v -> showWeather());
        String event = cfg.optBoolean("events", true) ? LauncherLogic.event(data, today, LocalDate.now().plusDays(1).toString(), nowMin) : "";
        if (!event.isEmpty()) small(line, event, 1).setOnClickListener(v -> openToba("TobaRoutine/TobaRoutine-Calendar.html"));
    }

    private TextView small(LinearLayout line, String s, int weight) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextColor(SOFT);
        t.setTextSize(14);
        t.setSingleLine();
        t.setEllipsize(TextUtils.TruncateAt.END);
        t.setPadding(0, dp(7), dp(14), dp(7));
        shade(t);
        line.addView(t, new LinearLayout.LayoutParams(weight > 0 ? 0 : -2, -2, weight));
        return t;
    }

    /* ---------------- 🌦️ Clima: hoje e amanhã ---------------- */

    // Sobrou altura pros apps? Senão o clima vira uma linha embaixo da data
    private boolean weatherFits(boolean song) {
        int all = root.getHeight() > 0 ? root.getHeight() : getResources().getDisplayMetrics().heightPixels;
        float big = Math.max(1, getResources().getConfiguration().fontScale);
        int favs = 0;
        for (String key : LauncherStore.favs(this)) if (find(key) != null) favs++;
        float need = 170 + 40 * big + (shows("card") ? 150 * big : 0) + 94 * big + 18 + Math.min(favs, LauncherLogic.MAX_FAVS) * (song ? 52 : 58)
                + (song ? 66 : 0) + (shows("foot") ? BASE_DP + 8 : 0);
        return dp(need) + topInset + Math.min(bottomInset, dp(48)) <= all;
    }

    private void weatherStrip(String today) {
        JSONObject w = LauncherStore.obj(this, LauncherWeather.KEY);
        boolean on = LauncherWeather.allowed(this);
        LinearLayout box = new LinearLayout(this);
        box.setGravity(Gravity.CENTER_VERTICAL);
        box.setBackground(glass(22));
        box.setPadding(dp(8), dp(10), dp(8), dp(10));
        if (!on || !LauncherWeather.knows(w, today)) {
            if (on && !w.has("at")) return; // ainda buscando pela primeira vez: a tela não pula com aviso
            if (on) return;
            TextView t = text(box, "🌦️  Liga o clima daqui", 15, WHITE);
            t.setGravity(Gravity.CENTER);
            box.setOnClickListener(v -> askPlace());
        } else {
            String tomorrow = LocalDate.now().plusDays(1).toString();
            weatherDay(box, w, "Hoje", today, nowMin);
            if (LauncherWeather.knows(w, tomorrow)) {
                View cut = new View(this);
                cut.setBackgroundColor(0x26FFFFFF);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(Math.max(1, dp(1)), dp(56));
                lp.setMargins(dp(4), 0, dp(4), 0);
                box.addView(cut, lp);
                weatherDay(box, w, "Amanhã", tomorrow, -1);
            }
            box.setOnClickListener(v -> showWeather());
        }
        home.addView(box, new LinearLayout.LayoutParams(-1, -2));
        margin(box, 0, 10, 0, 0);
    }

    // Um dia em 4 colunas: hora, céu e temperatura. A hora que já passou fica apagadinha
    private void weatherDay(LinearLayout box, JSONObject w, String name, String date, int nowMin) {
        LinearLayout col = column(box);
        TextView head = text(col, name, 12, SOFT);
        head.setPadding(dp(6), 0, 0, dp(3));
        LinearLayout line = new LinearLayout(this);
        col.addView(line, new LinearLayout.LayoutParams(-1, -2));
        StringBuilder say = new StringBuilder(name).append(": ");
        for (int h : LauncherWeather.HOURS) {
            LauncherWeather.Hour x = LauncherWeather.hour(w, date, h);
            LinearLayout cell = column(line);
            boolean wet = x.prob >= 40;
            weatherText(cell, h + "h", 12, SOFT);
            weatherText(cell, LauncherWeather.emoji(x), 18, WHITE);
            weatherText(cell, x.temp + "°", 14, WHITE).setTypeface(Typeface.DEFAULT_BOLD);
            weatherText(cell, wet ? x.prob + "%" : " ", 11, RAIN);
            if (nowMin >= h * 60 + 60) cell.setAlpha(0.42f);
            say.append(h).append("h ").append(LauncherWeather.sky(x.code)).append(", ").append(x.temp).append(" graus. ");
        }
        box.setContentDescription((box.getContentDescription() == null ? "" : box.getContentDescription()) + say.toString());
    }

    private TextView weatherText(LinearLayout cell, String s, int size, int color) {
        TextView t = text(cell, s, 0, color);
        t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, size); // 8 colunas: a letra não pode crescer com o celular
        t.setGravity(Gravity.CENTER);
        t.setSingleLine();
        t.setIncludeFontPadding(false);
        t.setPadding(0, dp(1), 0, dp(1));
        return t;
    }

    // Tocou no clima: os dois dias em detalhe
    private void showWeather() {
        weather.now();
        JSONObject w = LauncherStore.obj(this, LauncherWeather.KEY);
        LinearLayout box = menu("🌦️ O tempo por aqui");
        android.widget.ScrollView scroll = new android.widget.ScrollView(this);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setPadding(dp(14), 0, dp(14), 0);
        scroll.addView(col);
        box.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
        box.getLayoutParams().height = -2;
        scroll.getLayoutParams().height = -2;
        LocalDate day = LocalDate.now();
        weatherRows(col, w, "Hoje", day.toString(), nowMin / 60);
        weatherRows(col, w, "Amanhã", day.plusDays(1).toString(), 0);
        if (w.optLong("at") > 0) {
            boolean old = System.currentTimeMillis() - w.optLong("at") > 86400000L;
            margin(text(col, "Visto " + (old ? "faz mais de um dia" : "às " + Wake.clock(w.optLong("at"))) + ", no Open-Meteo.", 12, 0x99FFFFFF), 0, 14, 0, 10);
        }
    }

    private void weatherRows(LinearLayout col, JSONObject w, String name, String date, int from) {
        if (!LauncherWeather.knows(w, date)) return;
        int[] r = LauncherWeather.range(w, date);
        LinearLayout head = new LinearLayout(this);
        head.setGravity(Gravity.CENTER_VERTICAL);
        col.addView(head, new LinearLayout.LayoutParams(-1, -2));
        margin(head, 0, name.equals("Hoje") ? 0 : 18, 0, 0);
        LinearLayout left = column(head);
        TextView t = text(left, name, 16, WHITE);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        TextView span = new TextView(this);
        span.setText(r[0] + "° a " + r[1] + "°");
        span.setTextColor(WHITE);
        span.setTextSize(16);
        head.addView(span);
        text(col, LauncherWeather.rain(w, date, from), 14, SOFT);
        for (int h : LauncherWeather.HOURS) {
            LauncherWeather.Hour x = LauncherWeather.hour(w, date, h);
            LinearLayout line = new LinearLayout(this);
            line.setGravity(Gravity.CENTER_VERTICAL);
            col.addView(line, new LinearLayout.LayoutParams(-1, -2));
            margin(line, 0, 10, 0, 0);
            TextView hour = weatherText(line, h + "h", 15, SOFT);
            hour.setLayoutParams(new LinearLayout.LayoutParams(dp(34), -2));
            hour.setGravity(Gravity.START);
            weatherText(line, LauncherWeather.emoji(x), 24, WHITE).setLayoutParams(new LinearLayout.LayoutParams(dp(38), -2));
            LinearLayout mid = column(line);
            mid.setPadding(dp(8), 0, 0, 0);
            text(mid, LauncherWeather.sky(x.code), 14, WHITE);
            text(mid, "Sente " + x.feel + "°, vento " + x.wind + " km/h", 12, SOFT);
            LinearLayout end = new LinearLayout(this);
            end.setOrientation(LinearLayout.VERTICAL);
            line.addView(end, new LinearLayout.LayoutParams(dp(52), -2));
            TextView temp = weatherText(end, x.temp + "°", 18, WHITE);
            temp.setTypeface(Typeface.DEFAULT_BOLD);
            temp.setGravity(Gravity.END);
            TextView wet = weatherText(end, "💧 " + x.prob + "%", 12, x.prob >= 40 ? RAIN : SOFT);
            wet.setGravity(Gravity.END);
            if (name.equals("Hoje") && nowMin >= h * 60 + 60) line.setAlpha(0.42f);
        }
    }

    private void askPlace() {
        SharedPreferences p = LauncherStore.prefs(this);
        String coarse = android.Manifest.permission.ACCESS_COARSE_LOCATION;
        if (p.getBoolean("askedPlace", false) && !shouldShowRequestPermissionRationale(coarse)) {
            // o Android não pergunta mais: só pelos ajustes do app
            open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return;
        }
        requestPermissions(new String[] {coarse}, 47);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        super.onRequestPermissionsResult(code, names, results);
        if (code != 47 || results.length == 0) return;
        LauncherStore.prefs(this).edit().putBoolean("askedPlace", true).apply();
        if (LauncherWeather.allowed(this)) weather.now();
        else Toast.makeText(this, "Sem a localização não dá. Pra tirar o convite: Ajustes do launcher, Clima.", Toast.LENGTH_LONG).show();
        render();
    }

    private void openAlarm() {
        openToba("TobaHealth/TobaHealth-Despertador.html");
    }

    // 🧹 Tela limpa: só relógio, apps e o Cloba. O que tava ligado volta quando ela desliga
    private boolean shows(String key) {
        return !cfg.optBoolean("clean") && cfg.optBoolean(key, true);
    }

    // Largura que a cápsula do canto toma de quem encosta nela (a home já para 48 dp antes da borda)
    private int clobaRoom() {
        return cfg.optBoolean("cloba", true) || shows("toba") ? DOCK_END + CAPSULE_DP + 8 - 48 : 0;
    }

    private void mediaRow(String song) {
        LinearLayout m = new LinearLayout(this);
        m.setGravity(Gravity.CENTER_VERTICAL);
        m.setPadding(dp(16), 0, dp(4), 0);
        m.setBackground(glass(18));
        home.addView(m, new LinearLayout.LayoutParams(-1, dp(46)));
        margin(m, 0, 4, clobaRoom(), 16);
        TextView t = new TextView(this);
        t.setText("🎵 " + song);
        t.setTextColor(WHITE);
        t.setTextSize(14);
        t.setSingleLine();
        t.setEllipsize(TextUtils.TruncateAt.END);
        m.addView(t, new LinearLayout.LayoutParams(0, -2, 1));
        m.addView(mediaButton(media.playing() ? "Pausar" : "Tocar", media.playing() ? "❚❚" : "▶", v -> media.toggle()), new LinearLayout.LayoutParams(dp(44), -1));
        m.addView(mediaButton("Próxima", "▶❙", v -> media.next()), new LinearLayout.LayoutParams(dp(44), -1));
        m.setOnClickListener(v -> {
            for (LauncherApp a : apps) {
                if (a.pkg.equals(media.pkg())) {
                    launch(a);
                    return;
                }
            }
        });
    }

    private TextView mediaButton(String say, String s, View.OnClickListener run) {
        TextView t = new TextView(this);
        t.setText(s + "\uFE0E"); // símbolo liso, não o emoji azul
        t.setTextColor(WHITE);
        t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, 14);
        t.setGravity(Gravity.CENTER);
        t.setContentDescription(say);
        t.setOnClickListener(run);
        return t;
    }

    /* ---------------- Cápsula do canto: Cloba em cima, Toba embaixo ----------------
     * Dois círculos do mesmo tamanho encaixados num vidro só. O de baixo fica na altura da fileira de
     * quadrados e o vidro tem a mesma folga em toda a volta. Só um ligado = só um círculo. */

    private static final String CLOBA = "com.anthropic.claude";
    private static final int DISC_DP = 72, GAP_DP = 4, CAPSULE_DP = DISC_DP + 2 * GAP_DP, BASE_DP = CAPSULE_DP, DOCK_END = 16;

    private void placeDock() {
        int base = Math.min(bottomInset, dp(48)) + dp(16);
        boolean cloba = cfg.optBoolean("cloba", true), toba = shows("toba");
        int tall = (cloba ? DISC_DP + GAP_DP : 0) + (toba ? DISC_DP + GAP_DP : 0) + GAP_DP;
        letters.setPadding(0, topInset + dp(150), 0, base + dp(cloba || toba ? tall + 12 : night || shows("foot") ? BASE_DP + 12 : 14));
        dock.removeAllViews();
        dock.setPadding(0, 0, dp(DOCK_END), base);
        if (!cloba && !toba) return;
        LinearLayout capsule = new LinearLayout(this);
        capsule.setOrientation(LinearLayout.VERTICAL);
        capsule.setPadding(dp(GAP_DP), dp(GAP_DP), dp(GAP_DP), 0);
        capsule.setBackground(glass(CAPSULE_DP / 2));
        dock.addView(capsule, new LinearLayout.LayoutParams(dp(CAPSULE_DP), dp(tall)));
        if (cloba) {
            LauncherApp a = null;
            for (LauncherApp x : apps) if (x.pkg.equals(CLOBA)) a = x;
            LauncherApp app = a;
            disc(capsule, app == null ? null : app.icon(), "🤖", "Falar com o Cloba", v -> {
                if (app == null || !app.open(this)) open(new Intent(Intent.ACTION_VIEW, Uri.parse("https://claude.ai")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            });
        }
        if (!toba) return;
        Drawable mine = null;
        try {
            mine = getPackageManager().getApplicationIcon(getPackageName());
        } catch (Exception ignored) {
            // sem ícone: vai o castelinho
        }
        disc(capsule, mine, "🏰", "Atalhos do Toba", v -> showQuick()).setOnLongClickListener(v -> {
            openToba("");
            return true;
        });
    }

    private View disc(LinearLayout capsule, Drawable icon, String emoji, String say, View.OnClickListener run) {
        View b;
        if (icon != null) {
            Disc v = new Disc(this);
            v.setImageDrawable(icon);
            tone(v);
            b = v;
        } else {
            TextView t = new TextView(this);
            t.setText(emoji);
            t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, 34);
            t.setGravity(Gravity.CENTER);
            t.setBackground(touch(night ? 0xE614141F : 0xE60B2222, DISC_DP / 2));
            b = t;
        }
        b.setContentDescription(say);
        b.setOnClickListener(run);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(DISC_DP), dp(DISC_DP));
        lp.bottomMargin = dp(GAP_DP);
        capsule.addView(b, lp);
        return b;
    }

    /** Ícone de app enchendo uma bolinha, seja qual for o formato que o celular dá pra ele. */
    private final class Disc extends ImageView {
        private final Path round = new Path();
        private final Paint rim = new Paint(Paint.ANTI_ALIAS_FLAG);

        Disc(Context c) {
            super(c);
            rim.setStyle(Paint.Style.STROKE);
            rim.setStrokeWidth(dp(2));
            rim.setColor(0x40FFFFFF);
        }

        @Override
        protected void onSizeChanged(int w, int h, int ow, int oh) {
            round.reset();
            round.addCircle(w / 2f, h / 2f, w / 2f - 1, Path.Direction.CW);
        }

        @Override
        protected void onDraw(Canvas c) {
            float r = getWidth() / 2f;
            c.save();
            c.clipPath(round);
            c.drawColor(0xFF0B2222);
            c.scale(1.12f, 1.12f, r, r); // a margem que o Android deixa em volta do ícone sai
            super.onDraw(c);
            c.restore();
            c.drawCircle(r, r, r - dp(1), rim);
        }
    }

    // A fileira de baixo encosta na cápsula; sem ela, vai de uma ponta à outra
    private LinearLayout bottomRow() {
        LinearLayout f = new LinearLayout(this);
        home.addView(f, new LinearLayout.LayoutParams(-1, dp(BASE_DP)));
        int room = clobaRoom();
        margin(f, 0, 8, room > 0 ? room : -28, 0);
        return f;
    }

    // Atalhos do Toba: um toque pra anotar sem passear pelo app
    private void showQuick() {
        LinearLayout box = menu("🏰 Bora, rapidinho");
        option(box, "💸 Lançar um gasto", () -> openToba("TobaBank/TobaBank-Gastos.html?action=add_expense"));
        option(box, "🍴 Comi fora da dieta", () -> openToba("TobaDiet/TobaDiet-Index.html?fora=1"));
        option(box, "🏋️ Treinar", () -> openToba("TobaFit/TobaFit-Treinos.html"));
        option(box, "🧭 Toba Drive", () -> openToba("TobaRacing/TobaDrive/TobaDrive.html"));
        option(box, "🛒 Lista de compras", () -> openToba("TobaKitchen/TobaKitchen-Compras.html"));
        option(box, "🏰 Abrir o Toba", () -> openToba(""));
        option(box, "⚙️ Ajustes do launcher", () -> openToba("TobaRoutine/TobaRoutine-Launcher.html"));
    }

    private LinearLayout card() {
        LinearLayout c = new LinearLayout(this);
        c.setGravity(Gravity.CENTER_VERTICAL);
        c.setPadding(dp(18), dp(15), dp(16), dp(15));
        c.setMinimumHeight(dp(92));
        c.setBackground(glass(26));
        home.addView(c, new LinearLayout.LayoutParams(-1, -2));
        return c;
    }

    private void dayCard(JSONObject data, String today) {
        LinearLayout c = card();
        LinearLayout col = column(c);
        if (pending != null) {
            title(col, "✓ " + pending.name);
            text(col, pending.meal ? "Anotado. Mandou bem." : "Feito. Mandou bem.", 14, SOFT);
            TextView undo = round(c, "↩", 0xFF22403C);
            undo.setContentDescription("Desfazer");
            undo.setOnClickListener(v -> {
                handler.removeCallbacks(commitLater);
                pending = null;
                render();
            });
            return;
        }
        LauncherLogic.Item it = LauncherLogic.current(data, today, nowMin, LauncherStore.queued(this));
        LauncherTalk.Line l = line(data, today);
        boolean known = LauncherLogic.knows(data, "taskDays", today) || LauncherLogic.knows(data, "mealDays", today);
        c.setOrientation(LinearLayout.VERTICAL);
        c.setGravity(Gravity.CENTER);
        c.removeAllViews();
        TextView who = text(c, "Cloba", 13, CORAL);
        who.setTypeface(Typeface.DEFAULT_BOLD);
        String say = l != null ? l.text : known || it != null ? LauncherLogic.line(LocalDate.now().toEpochDay(), nowMin) : "Abre o Toba uma vez pra eu saber do teu dia.";
        TextView talk = title(c, say);
        talk.setTextSize(17);
        talk.setMaxLines(3);
        if (!say.equals(spoken)) { // frase nova chega falando
            spoken = say;
            talk.setAlpha(0);
            talk.setTranslationY(dp(6));
            talk.animate().alpha(1).translationY(0).setDuration(320).setInterpolator(SOFT_STOP);
        }
        c.setOnClickListener(v -> openToba(l == null ? "" : l.page));
        if (it == null) return;
        LinearLayout next = new LinearLayout(this);
        next.setGravity(Gravity.CENTER_VERTICAL);
        c.addView(next, new LinearLayout.LayoutParams(-1, -2));
        margin(next, 0, 8, 0, 0);
        LinearLayout side = column(next);
        TextView name = text(side, LauncherLogic.title(it, nowMin), 15, WHITE);
        name.setMaxLines(2);
        name.setEllipsize(TextUtils.TruncateAt.END);
        if (!it.sub.isEmpty()) {
            TextView s = text(side, it.sub.replace("\n", ", "), 13, SOFT);
            s.setSingleLine();
            s.setEllipsize(TextUtils.TruncateAt.END);
        }
        next.setOnClickListener(v -> openToba(it.meal ? "TobaDiet/TobaDiet-Index.html" : "TobaRoutine/TobaRoutine-Rotina.html"));
        TextView go = round(next, it.emoji, GREEN);
        go.setContentDescription("Marcar: " + it.name);
        go.setOnClickListener(v -> {
            v.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
            pending = it;
            render();
            handler.postDelayed(commitLater, 5000);
        });
    }

    private String spoken = "";

    private final Runnable commitLater = () -> {
        commitPending();
        render();
    };

    // Passou o tempo do desfazer (ou saiu da home): vai pra fila que o site grava no banco
    private void commitPending() {
        handler.removeCallbacks(commitLater);
        if (pending == null) return;
        LauncherLogic.Item it = pending;
        pending = null;
        LauncherStore.done(this, it, System.currentTimeMillis());
    }

    private void nightCard(JSONObject data) {
        LinearLayout c = card();
        LinearLayout col = column(c);
        JSONObject s = data.optJSONObject("sleep");
        int hp = s == null ? 0 : s.optInt("hp"), left = s == null ? 0 : s.optInt("left");
        if (hp <= 0) {
            title(col, "👿 Boss do Sono");
            text(col, s == null ? "Abre o Toba uma vez pra eu achar ele." : s.optBoolean("on") ? "A luta começa na próxima noite." : "Sem luta rolando. Toca pra desafiar ele.", 14, SOFT);
        } else {
            title(col, s.optString("icon", "👿") + " " + (left > 0 ? "Boss do Sono" : "Boss derrotado! 🏆"));
            text(col, left > 0 ? "Vida " + left + " de " + hp + ". Dormir é o golpe." : "Agora segura o trono.", 14, SOFT);
            FrameLayout bar = new FrameLayout(this);
            bar.setBackground(shape(0x33FFFFFF, 5));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, dp(9));
            lp.topMargin = dp(10);
            col.addView(bar, lp);
            LinearLayout fill = new LinearLayout(this);
            View on = new View(this);
            on.setBackground(shape(0xFFE8604C, 5));
            fill.addView(on, new LinearLayout.LayoutParams(0, -1, left));
            fill.addView(new View(this), new LinearLayout.LayoutParams(0, -1, Math.max(0, hp - left)));
            bar.addView(fill, new FrameLayout.LayoutParams(-1, -1));
        }
        c.setOnClickListener(v -> openToba("TobaHealth/TobaHealth-Boss.html"));
    }

    private void footer(JSONObject data, String today) {
        LinearLayout f = bottomRow();
        JSONArray slots = cfg.optJSONArray("slots");
        for (int i = 0; slots != null && i < slots.length(); i++) tile(f, data, today, slots, i);
    }

    // [emoji, texto] do quadrado: com número quando o Toba já mandou um
    private String[] live(String id, JSONObject data, String today) {
        String[] t = LauncherLogic.tile(id);
        String label = t[2];
        if (id.equals("rotina")) {
            int open = LauncherLogic.openTasks(data, today, LauncherStore.queued(this));
            if (pending != null && !pending.meal && open > 0) open--;
            if (open >= 0) label = open == 0 ? "tudo feito" : open == 1 ? "1 tarefa" : open + " tarefas";
        } else if (id.equals("task")) {
            int open = data.optInt("oneoffs");
            if (open > 0) label = open == 1 ? "1 task" : open + " tasks";
        } else if (id.equals("plantas")) {
            JSONObject g = data.optJSONObject("garden");
            if (g != null && g.optInt("total") > 0) label = g.optInt("water") == 0 ? "regadas" : g.optInt("water") + " com sede";
        } else if (id.equals("boss")) {
            JSONObject d = data.optJSONObject("diet");
            int hp = d == null ? 0 : d.optInt("hp");
            if (hp <= 0) return LauncherLogic.tile("dieta").clone();
            return new String[] {id, d.optString("icon", t[1]), d.optInt("left") <= 0 ? "derrotado" : "Boss " + Math.max(1, Math.round(100f * d.optInt("left") / hp)) + "%", t[3]};
        }
        return new String[] {id, t[1], label, t[3]};
    }

    private void tile(LinearLayout f, JSONObject data, String today, JSONArray slots, int at) {
        String[] it = live(slots.optString(at), data, today);
        LinearLayout t = new LinearLayout(this);
        t.setOrientation(LinearLayout.VERTICAL);
        t.setGravity(Gravity.CENTER);
        t.setBackground(glass(24));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, -1, 1);
        if (f.getChildCount() > 0) lp.leftMargin = dp(6);
        f.addView(t, lp);
        TextView e = text(t, it[1], 0, WHITE);
        e.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, 20);
        e.setGravity(Gravity.CENTER);
        TextView l = text(t, it[2], 0, WHITE);
        l.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, 13);
        l.setGravity(Gravity.CENTER);
        l.setMaxLines(1); // setSingleLine não deixa a letra encolher
        l.setAutoSizeTextTypeUniformWithConfiguration(10, 13, 1, android.util.TypedValue.COMPLEX_UNIT_DIP);
        margin(l, 4, 4, 4, 0);
        l.getLayoutParams().height = dp(18);
        t.setOnClickListener(v -> openToba(it[3]));
        t.setOnLongClickListener(v -> {
            pickTile(slots, at);
            return true;
        });
    }

    // Segurou um quadrado: escolhe o que mora ali
    private void pickTile(JSONArray slots, int at) {
        LinearLayout box = menu("O que mora aqui?");
        LinearLayout row = null;
        for (String[] t : LauncherLogic.TILES) {
            if (row == null || row.getChildCount() == 2) {
                row = new LinearLayout(this);
                box.addView(row, new LinearLayout.LayoutParams(-1, -2));
            }
            boolean on = t[0].equals(slots.optString(at));
            TextView o = new TextView(this);
            o.setText(t[1] + "  " + t[2]);
            o.setTextColor(WHITE);
            o.setTextSize(15);
            o.setSingleLine();
            o.setEllipsize(TextUtils.TruncateAt.END);
            o.setPadding(dp(12), dp(13), dp(6), dp(13));
            o.setBackground(touch(on ? 0xFF22403C : 0, 14));
            o.setSelected(on);
            o.setOnClickListener(v -> {
                try {
                    LauncherStore.saveCfg(this, new JSONObject().put("slots", LauncherLogic.swapSlot(slots, at, t[0])));
                } catch (JSONException ignored) {
                    // chave fixa
                }
                closeOverlay();
            });
            row.addView(o, new LinearLayout.LayoutParams(0, -2, 1));
        }
        if (row.getChildCount() == 1) row.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1));
    }

    /* ================= Abrir apps ================= */

    private void open(Intent i) {
        try {
            startActivity(i);
        } catch (Exception e) {
            Toast.makeText(this, "Não achei quem abre isso aqui 😅", Toast.LENGTH_SHORT).show();
        }
    }

    private void openToba(String page) {
        Intent i = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (!page.isEmpty()) i.putExtra(MainActivity.EXTRA_URL, BuildConfig.START_URL + page);
        open(i);
    }

    private void launch(LauncherApp a) {
        if (cfg.optBoolean("talk", true)) {
            if (watched(a)) remark(a);
            start(a);
        } else if (drains(a) && !LauncherStore.granted(this, a.pkg, System.currentTimeMillis())) showBrake(a);
        else start(a);
    }

    private void start(LauncherApp a) {
        if (!a.open(this)) Toast.makeText(this, "O " + a.name + " não abriu. Tenta de novo?", Toast.LENGTH_SHORT).show();
    }

    @SuppressWarnings({"WrongConstant", "PrivateApi"})
    private void openNotifications() {
        try {
            Object bar = getSystemService("statusbar");
            Class.forName("android.app.StatusBarManager").getMethod("expandNotificationsPanel").invoke(bar);
        } catch (Exception ignored) {
            // dá pra puxar pela borda de cima do mesmo jeito
        }
    }

    /* ================= Camadas por cima ================= */

    private void showOverlay(String kind, int color) {
        brakeRun++;
        overlay.removeAllViews();
        overlay.setOnClickListener(null);
        overlay.setBackgroundColor(color);
        overlay.setVisibility(View.VISIBLE);
        overlayKind = kind;
        letters.setVisibility(kind.equals("apps") ? View.VISIBLE : View.GONE);
        dock.setVisibility(View.GONE);
        // o que está atrás não aparece por baixo do vidro escuro
        home.setVisibility(kind.equals("menu") ? View.VISIBLE : View.INVISIBLE);
        overlay.animate().cancel();
        overlay.setAlpha(1);
        settle();
        if (!kind.equals("apps") && !kind.equals("menu")) return;
        overlay.setAlpha(0);
        overlay.animate().alpha(1).setDuration(170);
    }

    // Para a volta da home no ponto final, se outra camada abriu no meio dela
    private void settle() {
        scene.clear(0);
        for (View v : new View[] {home, dock}) {
            v.animate().cancel();
            v.setAlpha(1);
            v.setTranslationX(0);
        }
    }

    // Fechou a lista: a home volta deslizando de onde saiu
    private void comeBack() {
        home.setAlpha(0);
        home.setTranslationX(-dp(24));
        home.animate().alpha(1).translationX(0).setDuration(230).setInterpolator(SOFT_STOP);
        dock.setAlpha(0);
        dock.animate().alpha(1).setDuration(230);
        scene.clear(230);
    }

    private void closeOverlay() {
        if (overlayKind.isEmpty()) return;
        InputMethodManager im = getSystemService(InputMethodManager.class);
        if (im != null) im.hideSoftInputFromWindow(root.getWindowToken(), 0);
        brakeRun++;
        boolean apps = overlayKind.equals("apps");
        appList = null;
        overlay.removeAllViews();
        overlay.setVisibility(View.GONE);
        overlayKind = "";
        home.setVisibility(View.VISIBLE);
        letters.setVisibility(View.VISIBLE);
        dock.setVisibility(View.VISIBLE);
        brightness(WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE);
        render();
        if (apps && resumed) comeBack();
    }

    private void brightness(float v) {
        WindowManager.LayoutParams p = getWindow().getAttributes();
        p.screenBrightness = v;
        getWindow().setAttributes(p);
    }

    /* ---------------- Todos os apps ---------------- */

    // letter: 0 = do começo, '*' = os que foram dormir
    private void showApps(char letter, boolean search) {
        if (!overlayKind.equals("apps")) {
            showOverlay("apps", 0xE6070B10);
            LinearLayout col = new LinearLayout(this);
            col.setOrientation(LinearLayout.VERTICAL);
            col.setPadding(dp(26), dp(14), dp(48), 0);
            overlay.addView(col, new FrameLayout.LayoutParams(-1, -1));
            EditText q = new EditText(this);
            q.setHint("Achar app");
            q.setHintTextColor(0x80FFFFFF);
            q.setTextColor(WHITE);
            q.setTextSize(18);
            q.setSingleLine();
            q.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_GO);
            q.setBackground(shape(0x26FFFFFF, 18));
            q.setPadding(dp(18), dp(12), dp(18), dp(12));
            col.addView(q, new LinearLayout.LayoutParams(-1, -2));
            ListView lv = new ListView(this);
            lv.setDivider(null);
            lv.setSelector(new android.graphics.drawable.ColorDrawable(0));
            lv.setVerticalScrollBarEnabled(false);
            lv.setClipToPadding(false);
            lv.setPadding(0, dp(10), 0, dp(40));
            col.addView(lv, new LinearLayout.LayoutParams(-1, 0, 1));
            appList = new AppList(lv);
            lv.setAdapter(appList);
            if (letter != 0) appList.jump(letter);
            appList.enter();
            q.addTextChangedListener(new TextWatcher() {
                @Override
                public void beforeTextChanged(CharSequence s, int a, int b, int c) {
                }

                @Override
                public void onTextChanged(CharSequence s, int a, int b, int c) {
                }

                @Override
                public void afterTextChanged(Editable s) {
                    if (appList != null) appList.filter(s.toString());
                }
            });
            q.setOnEditorActionListener((v, id, e) -> {
                LauncherApp first = appList == null ? null : appList.first();
                if (first != null && q.length() > 0) launch(first);
                return true;
            });
            if (search) {
                q.requestFocus();
                q.postDelayed(() -> {
                    InputMethodManager im = getSystemService(InputMethodManager.class);
                    if (im != null) im.showSoftInput(q, 0);
                }, 260);
            }
        } else if (letter != 0 && appList != null) {
            appList.jump(letter);
            appList.spotlight(letter);
        }
    }

    private final class AppList extends BaseAdapter {
        private final ListView lv;
        private final List<Object> rows = new ArrayList<>(); // String = letra, LauncherApp = app

        AppList(ListView lv) {
            this.lv = lv;
            filter("");
        }

        void filter(String typed) {
            String q = LauncherLogic.fold(typed);
            rows.clear();
            List<LauncherApp> asleep = new ArrayList<>();
            String last = "";
            for (LauncherApp a : apps) {
                if (!q.isEmpty()) {
                    String n = LauncherLogic.fold(a.name);
                    if (n.startsWith(q)) rows.add(last.isEmpty() ? 0 : countStarts(q), a);
                    else if (n.contains(q)) rows.add(a);
                    last = "x";
                } else if (hidden(a)) {
                    continue; // só a busca acha
                } else if (night && drains(a)) {
                    asleep.add(a);
                } else {
                    if (!last.equals(String.valueOf(a.letter))) rows.add(last = String.valueOf(a.letter));
                    rows.add(a);
                }
            }
            if (!asleep.isEmpty()) {
                rows.add("💤 Dormindo até " + hours[1]);
                rows.addAll(asleep);
            }
            notifyDataSetChanged();
        }

        // quem começa com o que foi digitado vem antes de quem só contém
        private int countStarts(String q) {
            int n = 0;
            for (Object r : rows) if (r instanceof LauncherApp && LauncherLogic.fold(((LauncherApp) r).name).startsWith(q)) n++;
            return n;
        }

        LauncherApp first() {
            for (Object r : rows) if (r instanceof LauncherApp) return (LauncherApp) r;
            return null;
        }

        void jump(char letter) {
            for (int i = 0; i < rows.size(); i++) {
                Object r = rows.get(i);
                if (r instanceof String && (letter == '*' ? ((String) r).startsWith("💤") : r.equals(String.valueOf(letter)))) {
                    int room = Math.max(0, lv.getHeight() - dp(240));
                    lv.setSelectionFromTop(i, letter == '*' ? 0 : Math.max(0, Math.min(room, Math.round(letters.finger) - topInset - lv.getTop() - dp(40))));
                    return;
                }
            }
        }

        private boolean dim; // dedo nas letras: só a letra da vez fica acesa

        // Depois que a lista se arrumou e antes de aparecer
        private void onceDrawn(Runnable run) {
            lv.getViewTreeObserver().addOnPreDrawListener(new ViewTreeObserver.OnPreDrawListener() {
                @Override
                public boolean onPreDraw() {
                    lv.getViewTreeObserver().removeOnPreDrawListener(this);
                    run.run();
                    return true;
                }
            });
            lv.invalidate();
        }

        // Os apps entram em cascata, vindo das letras. Os perto do dedo chegam primeiro
        void enter() {
            onceDrawn(() -> {
                float from = letters.finger - topInset - lv.getTop();
                for (int i = 0; i < lv.getChildCount(); i++) {
                    View v = lv.getChildAt(i);
                    float far = Math.abs(v.getTop() + v.getHeight() / 2f - from) / dp(58);
                    v.setAlpha(0);
                    v.setTranslationX(dp(56));
                    v.animate().alpha(1).translationX(0).setStartDelay(Math.min(240, Math.round(far * 26))).setDuration(300).setInterpolator(SOFT_STOP);
                }
            });
        }

        // Dedo andando nas letras: o grupo da vez dá um pulinho e o resto apaga
        void spotlight(char letter) {
            dim = true;
            onceDrawn(() -> {
                boolean on = false;
                for (int i = 0; i < lv.getChildCount(); i++) {
                    int at = lv.getFirstVisiblePosition() + i;
                    if (at >= rows.size()) return;
                    Object r = rows.get(at);
                    on = r instanceof String ? r.equals(String.valueOf(letter)) : on || i == 0 && ((LauncherApp) r).letter == letter;
                    View v = lv.getChildAt(i);
                    v.animate().cancel();
                    v.setTranslationX(on ? dp(20) : 0);
                    v.setAlpha(on ? 0.4f : dim ? 0.28f : 1);
                    if (on) v.animate().alpha(1).translationX(0).setStartDelay(0).setDuration(200).setInterpolator(SOFT_STOP);
                }
            });
        }

        // Soltou o dedo: acende tudo de novo
        void calm() {
            if (!dim) return;
            dim = false;
            for (int i = 0; i < lv.getChildCount(); i++) lv.getChildAt(i).animate().alpha(1).translationX(0).setStartDelay(0).setDuration(220);
        }

        @Override
        public int getCount() {
            return rows.size();
        }

        @Override
        public Object getItem(int i) {
            return rows.get(i);
        }

        @Override
        public long getItemId(int i) {
            return i;
        }

        @Override
        public View getView(int i, View old, ViewGroup parent) {
            LinearLayout box = new LinearLayout(HomeActivity.this);
            box.setOrientation(LinearLayout.VERTICAL);
            Object r = rows.get(i);
            if (r instanceof String) {
                TextView t = text(box, (String) r, 14, GREEN);
                t.setTypeface(Typeface.DEFAULT_BOLD);
                margin(t, 4, 14, 0, 4);
                return box;
            }
            LauncherApp a = (LauncherApp) r;
            View row = row(box, icon(a), a.name, cfg.optBoolean("talk", true) ? "" : drains(a) ? "✋" : "");
            row.setOnClickListener(v -> launch(a));
            row.setOnLongClickListener(v -> {
                showAppMenu(a);
                return true;
            });
            return box;
        }
    }

    /* ---------------- ✋ Freio ---------------- */

    private void showBrake(LauncherApp a) {
        showOverlay("brake", 0xF507070F);
        int run = brakeRun;
        int sec = cfg.optInt("sec", 10); // o tempo escolhido vale de dia e de noite
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER);
        col.setPadding(dp(28), 0, dp(28), 0);
        overlay.addView(col, new FrameLayout.LayoutParams(-1, -1));
        TextView head = text(col, "Abrindo o " + a.name + " em", 18, SOFT);
        head.setGravity(Gravity.CENTER);
        Ring ring = new Ring(this, sec);
        LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(dp(190), dp(190));
        rp.setMargins(0, dp(28), 0, dp(28));
        rp.gravity = Gravity.CENTER_HORIZONTAL;
        col.addView(ring, rp);
        TextView used = text(col, night ? "Já era pra tá dormindo 😴" : "Respira 🌬️", 24, WHITE);
        used.setTypeface(Typeface.DEFAULT_BOLD);
        used.setGravity(Gravity.CENTER);
        TextView more = text(col, "", 15, SOFT);
        more.setGravity(Gravity.CENTER);
        more.setMinLines(2);
        margin(more, 0, 8, 0, 28);
        TextView no = pill(col, "Deixa quieto", GREEN, 0xFF08251B);
        no.setOnClickListener(v -> {
            LauncherStore.brakeCount(this, "saved");
            int n = LauncherStore.brakeToday(this).optInt("saved");
            Toast.makeText(this, n == 1 ? "Boa! Primeira que tu deixa quieto hoje 💪" : "Boa! Já são " + n + " hoje 💪", Toast.LENGTH_SHORT).show();
            closeOverlay();
        });
        TextView yes = text(col, "Só " + LauncherLogic.GRANT_MIN + " minutinhos", 16, 0x59FFFFFF);
        yes.setGravity(Gravity.CENTER);
        yes.setPadding(0, dp(18), 0, dp(18));

        // tempo de hoje: lê fora da tela pra contagem não travar
        new Thread(() -> {
            Map<String, long[]> all = ScreenReader.today(this);
            long[] u = all == null ? null : all.getOrDefault(a.pkg, new long[2]);
            handler.post(() -> {
                if (run != brakeRun || u == null) return;
                if (u[0] >= 60) used.setText("Hoje já foi " + LauncherLogic.span(u[0]));
                String line = u[1] > 0 ? "É a " + (u[1] + 1) + "ª vez que você abre." : "Primeira vez que você abre hoje.";
                String instead = LauncherLogic.instead(u[0]);
                more.setText(instead.isEmpty() ? line : line + "\n" + instead);
            });
        }).start();

        handler.post(new Runnable() {
            int left = sec;

            @Override
            public void run() {
                if (run != brakeRun) return;
                ring.set(left);
                if (left-- > 0) {
                    handler.postDelayed(this, 1000);
                    return;
                }
                head.setText("E aí, vai mesmo?");
                yes.setTextColor(WHITE);
                yes.setOnClickListener(v -> {
                    LauncherStore.brakeCount(HomeActivity.this, "opened");
                    long until = System.currentTimeMillis() + LauncherLogic.GRANT_MIN * 60000L;
                    LauncherStore.grant(HomeActivity.this, a.pkg, until);
                    Alarms.scheduleLauncherTime(HomeActivity.this, until, a.pkg, a.name);
                    start(a);
                });
            }
        });
    }

    /* ---------------- 🌙 Larguei o celular ---------------- */

    private void showPut() {
        LauncherStore.prefs(this).edit().putLong("put", System.currentTimeMillis()).apply();
        showOverlay("put", Color.BLACK);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER);
        overlay.addView(col, new FrameLayout.LayoutParams(-1, -1));
        TextView t = text(col, "🌙 Boa noite", 26, 0xFF8A86A8);
        t.setGravity(Gravity.CENTER);
        long at = LauncherStore.nextAlarm(this);
        TextView s = text(col, (at > 0 ? "Alarme às " + Wake.clock(at) + ". " : "Sem alarme ligado. ") + "Aperta o botão do lado e larga longe da cama.", 15, 0xFF55526E);
        s.setGravity(Gravity.CENTER);
        s.setPadding(dp(40), dp(12), dp(40), 0);
        brightness(0.02f);
        overlay.setOnClickListener(v -> closeOverlay());
    }

    /* ---------------- Menus (segurar) ---------------- */

    private LinearLayout menu(String title) {
        String under = overlayKind;
        showOverlay("menu", 0xB3000000);
        if (under.equals("apps")) appList = null;
        overlay.setOnClickListener(v -> closeOverlay());
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setClickable(true);
        box.setPadding(dp(10), dp(18), dp(10), dp(10));
        box.setBackground(shape(0xFF161B22, 24));
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(-1, -2, Gravity.CENTER);
        lp.setMargins(dp(26), 0, dp(26), 0);
        overlay.addView(box, lp);
        TextView t = text(box, title, 18, WHITE);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        margin(t, 14, 0, 14, 10);
        return box;
    }

    private void option(LinearLayout box, String label, Runnable run) {
        TextView t = text(box, label, 16, WHITE);
        t.setPadding(dp(14), dp(14), dp(14), dp(14));
        t.setBackground(touch(0, 14));
        t.setOnClickListener(v -> {
            closeOverlay();
            run.run();
        });
    }

    private void showAppMenu(LauncherApp a) {
        LinearLayout box = menu(a.name);
        List<String> favs = LauncherStore.favs(this);
        int at = favs.indexOf(a.key);
        if (at >= 0) {
            if (at > 0) option(box, "⬆️ Subir na tela inicial", () -> {
                Collections.swap(favs, at, at - 1);
                saveFavs(favs);
            });
            option(box, "✖️ Tirar da tela inicial", () -> {
                favs.remove(a.key);
                saveFavs(favs);
            });
        } else {
            option(box, "⭐ Botar na tela inicial", () -> {
                favs.removeIf(k -> find(k) == null); // app desinstalado não ocupa vaga
                if (favs.size() >= LauncherLogic.MAX_FAVS) {
                    Toast.makeText(this, "Cabem " + LauncherLogic.MAX_FAVS + ". Tira um antes.", Toast.LENGTH_SHORT).show();
                    return;
                }
                favs.add(a.key);
                saveFavs(favs);
            });
        }
        boolean on = drains(a);
        if (!a.free(this)) {
            boolean talk = cfg.optBoolean("talk", true), eye = watched(a);
            if (talk) option(box, eye ? "🤫 Parar de vigiar" : "💬 Cloba, vigia esse aqui", () -> LauncherStore.mark(this, LauncherStore.KEY_TALK, a.pkg, !eye));
            option(box, talk ? on ? "🌞 Deixar aberto de noite" : "🌙 Botar pra dormir de noite" : on ? "✋ Tirar o freio" : "✋ Esse me suga: botar freio", () -> {
                LauncherStore.setDrain(this, a.pkg, !on);
                render();
            });
        }
        boolean off = hidden(a);
        option(box, off ? "👁️ Mostrar na lista" : "🙈 Esconder da lista", () -> {
            LauncherStore.mark(this, LauncherStore.KEY_HIDDEN, a.pkg, !off);
            orderApps();
        });
        option(box, "ℹ️ Informações e desinstalar", () -> a.openInfo(this));
    }

    private void saveFavs(List<String> favs) {
        LauncherStore.setFavs(this, favs);
        render();
    }

    private void showHomeMenu() {
        LinearLayout box = menu("📱 Toba Launcher");
        option(box, "🔎 Todos os apps", () -> showApps((char) 0, true));
        boolean clean = cfg.optBoolean("clean");
        option(box, clean ? "🧩 Trazer os quadrados de volta" : "🧹 Deixar a tela limpa", () -> {
            try {
                LauncherStore.saveCfg(this, new JSONObject().put("clean", !clean));
            } catch (JSONException ignored) {
                // chave fixa
            }
            render();
        });
        option(box, "⚙️ Ajustes do launcher", () -> openToba("TobaRoutine/TobaRoutine-Launcher.html"));
        option(box, "↩️ Voltar pro launcher antigo", () -> open(new Intent(Settings.ACTION_HOME_SETTINGS)));
    }

    /* ================= Pecinhas ================= */

    private int dp(float v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private GradientDrawable shape(int color, int radius) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(radius));
        return g;
    }

    // Vidro: deixa a cena aparecer atrás e tem um fio claro na borda, pra não sumir no escuro
    private Drawable glass(int radius) {
        GradientDrawable g = shape(night ? 0xA60C0C1C : 0xA606191A, radius);
        g.setStroke(Math.max(1, dp(1)), 0x30FFFFFF);
        return new RippleDrawable(ColorStateList.valueOf(0x33FFFFFF), g, shape(WHITE, radius));
    }

    private Drawable touch(int color, int radius) {
        return new RippleDrawable(ColorStateList.valueOf(0x33FFFFFF), shape(color, radius), shape(WHITE, radius));
    }

    private TextView text(ViewGroup parent, String s, int sp, int color) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextColor(color);
        if (sp > 0) t.setTextSize(sp);
        shade(t);
        parent.addView(t, new LinearLayout.LayoutParams(-1, -2));
        return t;
    }

    // Sombra: a letra não pode sumir em cima do clarão da cena
    private void shade(TextView t) {
        t.setShadowLayer(dp(5), 0, dp(1), 0xD9000000);
    }

    private TextView title(ViewGroup parent, String s) {
        TextView t = text(parent, s, 18, WHITE);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setMaxLines(2);
        t.setEllipsize(TextUtils.TruncateAt.END);
        return t;
    }

    private void margin(View v, int l, int t, int r, int b) {
        LinearLayout.LayoutParams p = (LinearLayout.LayoutParams) v.getLayoutParams();
        p.setMargins(dp(l), dp(t), dp(r), dp(b));
        v.setLayoutParams(p);
    }

    private LinearLayout column(LinearLayout parent) {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        parent.addView(col, new LinearLayout.LayoutParams(0, -2, 1));
        return col;
    }

    private TextView round(LinearLayout parent, String s, int color) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextColor(WHITE);
        t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, 24);
        t.setGravity(Gravity.CENTER);
        t.setBackground(touch(color, 27));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(54), dp(54));
        lp.leftMargin = dp(12);
        parent.addView(t, lp);
        return t;
    }

    private TextView pill(LinearLayout parent, String s, int color, int ink) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextColor(ink);
        t.setTextSize(17);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.CENTER);
        t.setBackground(touch(color, 20));
        parent.addView(t, new LinearLayout.LayoutParams(-1, dp(58)));
        return t;
    }

    private View icon(LauncherApp a) {
        ImageView v = new ImageView(this);
        v.setImageDrawable(a.icon());
        tone(v);
        return v;
    }

    // De noite (ou com "ícones apagados") a cor sai: colorido chama o dedo
    private void tone(ImageView v) {
        if (!night && !cfg.optBoolean("gray")) return;
        ColorMatrix m = new ColorMatrix();
        m.setSaturation(night ? 0.25f : 0f);
        v.setColorFilter(new ColorMatrixColorFilter(m));
        v.setAlpha(night ? 0.8f : 0.9f);
    }

    private View row(LinearLayout parent, View icon, String name, String side) {
        LinearLayout r = new LinearLayout(this);
        r.setGravity(Gravity.CENTER_VERTICAL);
        r.setBackground(touch(0, 16));
        parent.addView(r, new LinearLayout.LayoutParams(-1, dp(58)));
        r.addView(icon, new LinearLayout.LayoutParams(dp(44), dp(44)));
        TextView t = new TextView(this);
        t.setText(name);
        t.setTextColor(WHITE);
        t.setTextSize(19);
        shade(t);
        t.setSingleLine();
        t.setEllipsize(TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, -2, 1);
        lp.leftMargin = dp(18);
        r.addView(t, lp);
        if (!side.isEmpty()) {
            TextView s = new TextView(this);
            s.setText(side);
            s.setTextColor(SOFT);
            s.setTextSize(13);
            LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(-2, -2);
            sp.leftMargin = dp(8);
            r.addView(s, sp);
        }
        return r;
    }

    /** Alfabeto na lateral: desliza e a lista acompanha; ★ volta pra tela inicial. */
    private final class Letters extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private String all = "★";
        private char at = 0;
        private float wave = 0, finger = 0;
        private ValueAnimator anim;

        Letters(Context c) {
            super(c);
            p.setTextAlign(Paint.Align.CENTER);
            p.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
            setContentDescription("Lista de apps por letra");
        }

        void setApps(List<LauncherApp> list) {
            StringBuilder s = new StringBuilder("★");
            for (LauncherApp a : list) if (s.charAt(s.length() - 1) != a.letter) s.append(a.letter);
            all = s.toString();
            invalidate();
        }

        private float step() {
            return Math.min(dp(19), (getHeight() - getPaddingTop() - getPaddingBottom()) / (float) all.length());
        }

        private float top() {
            float room = getHeight() - getPaddingTop() - getPaddingBottom();
            return getPaddingTop() + (room - step() * all.length()) / 2;
        }

        // 🌊 A onda: as letras fogem do dedo e a da vez aparece numa bolinha do lado
        @Override
        protected void onDraw(Canvas c) {
            float step = step(), top = top(), reach = dp(70);
            for (int i = 0; i < all.length(); i++) {
                boolean on = all.charAt(i) == at;
                float y = top + step * (i + 0.5f), d = (y - finger) / reach;
                float x = getWidth() / 2f - wave * dp(62) * (float) Math.exp(-d * d);
                p.setColor(on ? GREEN : 0xCCFFFFFF);
                p.setTextSize(Math.min(dp(13), step * 0.8f) * (on ? 1.25f : 1f));
                c.drawText(String.valueOf(all.charAt(i)), x, y - (p.ascent() + p.descent()) / 2, p);
                if (!on) continue;
                float bx = x - dp(42) * wave;
                p.setColor(0xE60B2222);
                c.drawCircle(bx, y, dp(23) * wave, p);
                p.setColor(WHITE);
                p.setTextSize(dp(22) * wave);
                c.drawText(String.valueOf(all.charAt(i)), bx, y - (p.ascent() + p.descent()) / 2, p);
            }
        }

        private void waveTo(float to) {
            if (anim != null) anim.cancel();
            anim = ValueAnimator.ofFloat(wave, to).setDuration(170);
            anim.addUpdateListener(a -> {
                wave = (float) a.getAnimatedValue();
                if (wave == 0f) at = 0;
                invalidate();
            });
            anim.start();
        }

        @Override
        public boolean onTouchEvent(MotionEvent e) {
            int act = e.getActionMasked();
            if (act == MotionEvent.ACTION_UP || act == MotionEvent.ACTION_CANCEL) {
                waveTo(0);
                if (appList != null) appList.calm();
                return true;
            }
            float y = (e.getY() - top()) / step();
            if (act == MotionEvent.ACTION_DOWN && (y < -1 || y > all.length() + 1)) return false;
            finger = e.getY();
            if (act == MotionEvent.ACTION_DOWN) waveTo(1);
            invalidate();
            char now = all.charAt(Math.max(0, Math.min(all.length() - 1, (int) y)));
            if (now == at) return true;
            at = now;
            performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
            if (now == '★') closeOverlay();
            else showApps(now, false);
            invalidate();
            return true;
        }
    }

    /** Anel da contagem do freio. */
    private final class Ring extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final int total;
        private int left;

        Ring(Context c, int total) {
            super(c);
            this.total = total;
            left = total;
        }

        void set(int left) {
            this.left = left;
            invalidate();
        }

        @Override
        protected void onDraw(Canvas c) {
            float w = dp(13), r = getWidth() / 2f;
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(w);
            p.setColor(0xFF2A2A35);
            c.drawCircle(r, r, r - w, p);
            p.setColor(0xFF8B7BFF);
            c.drawArc(w, w, getWidth() - w, getHeight() - w, -90, 360f * (total - left) / total, false, p);
            p.setStyle(Paint.Style.FILL);
            p.setColor(WHITE);
            p.setTextAlign(Paint.Align.CENTER);
            p.setTypeface(Typeface.create("sans-serif-light", Typeface.NORMAL));
            p.setTextSize(dp(left > 0 ? 76 : 56));
            c.drawText(left > 0 ? String.valueOf(left) : "🤨", r, r - (p.ascent() + p.descent()) / 2, p);
        }
    }
}
