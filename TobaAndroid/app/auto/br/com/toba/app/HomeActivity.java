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
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.UserHandle;
import android.provider.AlarmClock;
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
 * v2.82 (APK 4.3): 📱 Toba Launcher, a tela inicial. Tudo NATIVO e sem internet: nada aqui depende
 * do site abrir (ele só manda uma cópia dos números, LauncherStore.KEY_DATA).
 *
 * Regra nº 1: é a tela inicial do celular de alguém. Nunca pode prender a pessoa:
 * - nasce desligada no manifest; liga/desliga pelo site (TobaBridge.launcherOn);
 * - 3 aberturas seguidas que caem antes de 4 s = se desliga sozinha e o Android volta pro outro launcher;
 * - segurar o fundo sempre oferece "Voltar pro launcher antigo";
 * - app dormindo à noite some da vista, mas continua na lista, com freio. Telefone nunca tem freio.
 */
public class HomeActivity extends Activity {
    private static final int WHITE = 0xFFEFF7F3, SOFT = 0xB3FFFFFF, GREEN = 0xFF36C98F, PURPLE = 0xFF6B5ACD;
    private static final int MAX_BOOTS = 3;
    static final int TIME_NOTIF = 3010;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private HomeScene scene;
    private LinearLayout home;
    private Letters letters;
    private FrameLayout overlay;   // lista de apps, freio, menu ou "larguei o celular"
    private String overlayKind = "";
    private AppList appList;
    private List<LauncherApp> apps = new ArrayList<>();
    private Map<String, Integer> notices = new HashMap<>();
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
        root.addView(home, new FrameLayout.LayoutParams(-1, -1));
        overlay = new FrameLayout(this);
        overlay.setVisibility(View.GONE);
        overlay.setClickable(true);
        root.addView(overlay, new FrameLayout.LayoutParams(-1, -1));
        letters = new Letters(this);
        root.addView(letters, new FrameLayout.LayoutParams(dp(40), -1, Gravity.END));
        root.setOnApplyWindowInsetsListener((v, in) -> {
            topInset = in.getSystemWindowInsetTop();
            bottomInset = in.getSystemWindowInsetBottom();
            home.setPadding(dp(26), topInset + dp(26), dp(48), Math.min(bottomInset, dp(48)) + dp(16));
            letters.setPadding(0, topInset + dp(190), 0, Math.min(bottomInset, dp(48)) + dp(100));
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
        IntentFilter f = new IntentFilter(Intent.ACTION_TIME_TICK);
        f.addAction(Intent.ACTION_TIME_CHANGED);
        f.addAction(Intent.ACTION_TIMEZONE_CHANGED);
        f.addAction(AlarmManager.ACTION_NEXT_ALARM_CLOCK_CHANGED);
        registerReceiver(clock, f); // só avisos do próprio sistema
        PurchaseListener.onChange = () -> handler.post(this::readNotices);
        readNotices();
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
            PurchaseListener.onChange = null;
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
        letters.setApps(apps);
    }

    private LauncherApp find(String key) {
        for (LauncherApp a : apps) if (a.key.equals(key)) return a;
        return null;
    }

    private boolean drains(LauncherApp a) {
        if (a.pkg.equals(getPackageName()) || a.pkg.equals(LauncherApp.dialer(this))) return false;
        return LauncherLogic.drains(LauncherStore.obj(this, LauncherStore.KEY_DRAIN), a.pkg, a.game);
    }

    private void readNotices() {
        Map<String, Integer> now = PurchaseListener.counts();
        if (now.equals(notices)) return;
        notices = now;
        if (resumed) render();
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
        JSONObject cfg = config();
        hours = LauncherLogic.hours(data, cfg, now);
        int bed = LauncherLogic.minutes(hours[0]), wake = LauncherLogic.minutes(hours[1]);
        night = LauncherLogic.isNight(nowMin, bed, wake);
        scene.setLight(HomeScene.lightAt(t.getHour(), night));

        home.removeAllViews();
        TextView big = text(home, t.format(DateTimeFormatter.ofPattern("HH:mm")), 0, WHITE);
        big.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, 78);
        big.setTypeface(Typeface.create("sans-serif-light", Typeface.NORMAL));
        big.setIncludeFontPadding(false);
        big.setOnClickListener(v -> open(new Intent(AlarmClock.ACTION_SHOW_ALARMS)));
        String date = LocalDate.now().format(DateTimeFormatter.ofPattern("EEEE, d 'de' MMMM", new Locale("pt", "BR")));
        TextView sub = text(home, night ? LauncherLogic.bedText(nowMin, bed) : date, 16, SOFT);
        margin(sub, 2, 6, 0, 22);

        if (night) nightCard(data);
        else dayCard(data, today);

        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, 0, 1);
        lp.topMargin = dp(18);
        home.addView(list, lp);
        if (night) alarmRow(list, now);
        int slept = 0;
        for (LauncherApp a : apps) if (drains(a)) slept++;
        int shown = 0;
        for (String key : LauncherStore.favs(this)) {
            LauncherApp a = find(key);
            if (a == null || (night && drains(a)) || shown >= (night ? 3 : LauncherLogic.MAX_FAVS)) continue;
            shown++;
            Integer n = notices.get(a.pkg);
            String side = n == null ? "" : n == 1 ? "1 nova" : n + " novas";
            View row = row(list, icon(a), a.name, side);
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

        if (night) {
            TextView b = pill(home, "Larguei o celular", PURPLE, WHITE);
            b.setOnClickListener(v -> showPut());
        } else {
            footer(data, today);
        }
    }

    private JSONObject config() {
        try {
            return LauncherLogic.cfg(LauncherStore.obj(this, LauncherStore.KEY_CFG));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    private LinearLayout card() {
        LinearLayout c = new LinearLayout(this);
        c.setGravity(Gravity.CENTER_VERTICAL);
        c.setPadding(dp(18), dp(15), dp(16), dp(15));
        c.setMinimumHeight(dp(92));
        c.setBackground(touch(night ? 0x99080814 : 0xB3071A1A, 26));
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
        if (it == null) {
            boolean known = LauncherLogic.knows(data, "taskDays", today) || LauncherLogic.knows(data, "mealDays", today);
            title(col, known ? "Tudo em dia 😎" : "Bom te ver");
            text(col, known ? "Nada pendente agora." : "Abre o Toba uma vez pra eu saber do teu dia.", 14, SOFT);
            c.setOnClickListener(v -> openToba(""));
            return;
        }
        title(col, LauncherLogic.title(it, nowMin));
        if (!it.sub.isEmpty()) {
            TextView s = text(col, it.sub, 14, SOFT);
            s.setMaxLines(2);
            s.setEllipsize(TextUtils.TruncateAt.END);
        }
        c.setOnClickListener(v -> openToba(it.meal ? "TobaDiet/TobaDiet-Index.html" : "TobaRoutine/TobaRoutine-Rotina.html"));
        TextView go = round(c, it.emoji, GREEN);
        go.setContentDescription("Marcar: " + it.name);
        go.setOnClickListener(v -> {
            v.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
            pending = it;
            render();
            handler.postDelayed(commitLater, 5000);
        });
    }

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
            text(col, "Ele tá solto. Toca pra começar a luta.", 14, SOFT);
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

    private void alarmRow(LinearLayout list, long now) {
        long at = LauncherStore.nextAlarm(this);
        TextView ic = new TextView(this);
        ic.setText("⏰");
        ic.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, 22);
        ic.setGravity(Gravity.CENTER);
        ic.setBackground(shape(0xFF2B2947, 13));
        String when = at <= 0 ? "nenhum" : at - now < 86400000L ? Wake.clock(at) : "só depois";
        View row = row(list, ic, "Alarme", when);
        row.setOnClickListener(v -> open(new Intent(AlarmClock.ACTION_SHOW_ALARMS)));
    }

    private void footer(JSONObject data, String today) {
        LinearLayout f = new LinearLayout(this);
        home.addView(f, new LinearLayout.LayoutParams(-1, dp(72)));
        int open = LauncherLogic.openTasks(data, today, LauncherStore.queued(this));
        if (pending != null && !pending.meal && open > 0) open--;
        tile(f, "📌", open < 0 ? "Rotina" : open == 0 ? "tudo feito" : open == 1 ? "1 tarefa" : open + " tarefas", "TobaRoutine/TobaRoutine-Rotina.html");
        JSONObject g = data.optJSONObject("garden");
        int water = g == null ? -1 : g.optInt("water");
        if (g != null && g.optInt("total") > 0) tile(f, "🌱", water == 0 ? "regadas" : water + " com sede", "TobaRoutine/TobaRoutine-Garden.html");
        JSONObject d = data.optJSONObject("diet");
        int hp = d == null ? 0 : d.optInt("hp");
        if (hp > 0) tile(f, d.optString("icon", "🍗"), d.optInt("left") <= 0 ? "derrotado" : "Boss " + Math.max(1, Math.round(100f * d.optInt("left") / hp)) + "%", "TobaDiet/TobaDiet-Index.html?boss=1");
        else tile(f, "🍽️", "Dieta", "TobaDiet/TobaDiet-Index.html");
    }

    private void tile(LinearLayout f, String emoji, String label, String page) {
        LinearLayout t = new LinearLayout(this);
        t.setOrientation(LinearLayout.VERTICAL);
        t.setGravity(Gravity.CENTER);
        t.setBackground(touch(0xB3041414, 18));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, -1, 1);
        if (f.getChildCount() > 0) lp.leftMargin = dp(10);
        f.addView(t, lp);
        TextView e = text(t, emoji, 0, WHITE);
        e.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, 20);
        e.setGravity(Gravity.CENTER);
        TextView l = text(t, label, 0, WHITE);
        l.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, 13);
        l.setGravity(Gravity.CENTER);
        l.setSingleLine();
        margin(l, 0, 4, 0, 0);
        t.setOnClickListener(v -> openToba(page));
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
        if (drains(a) && !LauncherStore.granted(this, a.pkg, System.currentTimeMillis())) showBrake(a);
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
        // o que está atrás não aparece por baixo do vidro escuro
        home.setVisibility(kind.equals("menu") ? View.VISIBLE : View.INVISIBLE);
    }

    private void closeOverlay() {
        if (overlayKind.isEmpty()) return;
        InputMethodManager im = getSystemService(InputMethodManager.class);
        if (im != null) im.hideSoftInputFromWindow(root.getWindowToken(), 0);
        brakeRun++;
        appList = null;
        overlay.removeAllViews();
        overlay.setVisibility(View.GONE);
        overlayKind = "";
        home.setVisibility(View.VISIBLE);
        letters.setVisibility(View.VISIBLE);
        brightness(WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE);
        render();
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
                }, 120);
            }
        }
        if (letter != 0 && appList != null) appList.jump(letter);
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
                    lv.setSelection(i);
                    return;
                }
            }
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
            View row = row(box, icon(a), a.name, drains(a) ? "✋" : "");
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
        int sec = night ? LauncherLogic.NIGHT_SEC : config().optInt("sec", 10);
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
            long[] u = ScreenReader.today(this, a.pkg);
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
        if (!a.pkg.equals(getPackageName()) && !a.pkg.equals(LauncherApp.dialer(this))) {
            option(box, on ? "✋ Tirar o freio" : "✋ Esse me suga: botar freio", () -> {
                LauncherStore.setDrain(this, a.pkg, !on);
                render();
            });
        }
        option(box, "ℹ️ Informações e desinstalar", () -> a.openInfo(this));
    }

    private void saveFavs(List<String> favs) {
        LauncherStore.setFavs(this, favs);
        render();
    }

    private void showHomeMenu() {
        LinearLayout box = menu("📱 Toba Launcher");
        option(box, "🔎 Todos os apps", () -> showApps((char) 0, true));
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

    private Drawable touch(int color, int radius) {
        return new RippleDrawable(ColorStateList.valueOf(0x33FFFFFF), shape(color, radius), shape(WHITE, radius));
    }

    private TextView text(ViewGroup parent, String s, int sp, int color) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextColor(color);
        if (sp > 0) t.setTextSize(sp);
        parent.addView(t, new LinearLayout.LayoutParams(-1, -2));
        return t;
    }

    private void title(ViewGroup parent, String s) {
        TextView t = text(parent, s, 18, WHITE);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setMaxLines(2);
        t.setEllipsize(TextUtils.TruncateAt.END);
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
        if (night) {
            ColorMatrix m = new ColorMatrix();
            m.setSaturation(0.25f);
            v.setColorFilter(new ColorMatrixColorFilter(m));
            v.setAlpha(0.8f);
        }
        return v;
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

        @Override
        protected void onDraw(Canvas c) {
            for (int i = 0; i < all.length(); i++) {
                boolean on = all.charAt(i) == at;
                p.setColor(on ? GREEN : 0xCCFFFFFF);
                p.setTextSize(on ? dp(20) : Math.min(dp(13), step() * 0.8f));
                c.drawText(String.valueOf(all.charAt(i)), getWidth() / 2f, top() + step() * (i + 0.75f), p);
            }
        }

        @Override
        public boolean onTouchEvent(MotionEvent e) {
            int act = e.getActionMasked();
            if (act == MotionEvent.ACTION_UP || act == MotionEvent.ACTION_CANCEL) {
                at = 0;
                invalidate();
                return true;
            }
            float y = (e.getY() - top()) / step();
            if (act == MotionEvent.ACTION_DOWN && (y < -1 || y > all.length() + 1)) return false;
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
