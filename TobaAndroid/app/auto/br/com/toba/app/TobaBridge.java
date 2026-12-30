package br.com.toba.app;

import android.app.NotificationManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import br.com.toba.auto.DriveSync;

/**
 * window.TobaNative no site. Tudo entra e sai como texto/JSON.
 * Mudou algum método? Atualize também o lado do site (toba-common.js,
 * gastos.js, sessao.js) e o TobaAndroid/README.md.
 * v1.77 (APK 1.6): mudou pra app/auto/br/com/toba/app/ junto do MainActivity.
 */
final class TobaBridge {
    private final MainActivity activity;
    private final Context app;

    TobaBridge(MainActivity activity) {
        this.activity = activity;
        this.app = activity.getApplicationContext();
    }

    @JavascriptInterface
    public int version() {
        return 25; // 25 = APK 4.8 (launcherApps/launcherMark com "talk": 💬 apps vigiados; screenRead: days[].op = vezes que cada app abriu); 24 = APK 4.4 (launcherApps/launcherMark/launcherFavs e ajustes novos no launcherCfg; wakeCode + v/code/camera no wakeStatus: ⏰ Despertador com fila de desafios e código); 23 = APK 4.3 (launcher*: 📱 Toba Launcher); 22 = APK 4.2 (wakeStatus/wakeSet/wakeTest/wakeFix: ⏰ Despertador com desafio); 21 = APK 3.8 (healthRead: exercises[].sa = 1 quando o Samsung diz que o relógio detectou sozinho, 🤖 "Caminhada (autom.)"; samsung.autoEx = quantos); 20 = APK 3.5 (autoReports/autoReportsDone: 📍 Marcar pra conferir radar/limite no Android Auto, corrige no 🧭 Toba Drive do celular; + mapa dos treinos pelo SDK do Samsung (samsungRoute)); 19 = APK 3.4 (autoTuning: ✏ correções de limite e 🧠 Fator Rafa do 🧭 Toba Drive pro Android Auto; viagens do carro com limitS/overS/eta); 18 = APK 3.3 (healthWorkout/healthRoute: 🔬 Raio-X do treino, batimento/velocidade/cadência/voltas/VO₂/mapa de um exercício; exercises do healthRead com hcId/rec/hasRoute); 17 = APK 3.1 (screenStatus/screenAsk/screenRead/screenIcons: 📱 Toba Screen, tempo de tela pelo Acesso ao uso); 16 = APK 2.9 (voz do celular liga sozinha: speak funciona fora do 🧭 Drive, no 🧘 Alongamento e 🏠 Treinos em casa; + speakReady); 15 = APK 2.7 (autoTrips: viagens feitas só no Android Auto entram no histórico do 🧭 Toba Drive); 14 = APK 2.6 (healthRead: sono com a linha do tempo das fases + FC/oxigênio/respiração/HRV/temperatura de dentro da noite, + samsung com temperatura da pele/Energy Score/nota de sono pelo SDK do Samsung; samsungStatus/samsungAsk; 😴 Sono turbinado); 13 = APK 2.5 (healthRead: + HRV, oxigenação, respiração da noite e andares; 🩻 RAIO ULTRA X); 12 = APK 2.4 (healthRead: passos/km/kcal de UMA fonte por dia, sem somar celular + Samsung Health; manda "sources"); 11 = APK 2.3 (exercícios do healthRead com kcal/km/passos/FC da sessão, pro mesclar); 10 = APK 2.2 (healthStatus/healthAsk/healthRead: ⌚ Relógio do Toba Health); 9 = APK 2.1 (clipboardText: 📋 Colar do Maps no Places); 8 = APK 1.8 (autoFavorites: ⭐ no Android Auto); 7 = APK 1.7 (autoOn/autoRoute: rota junta com o Android Auto); 6 = APK 1.6 (navKeepAlive/speak); 3 = APK 1.3 (clearTaskNotice); 2 = APK 1.2 (avisos do Toba Routine)
    }

    /* ---------------- v1.87 (APK 2.2): ⌚ Relógio (Health Connect) ---------------- */

    // {ok, sdk, granted: ["steps", "sleep", ...], missing: [...]}. ok false = Android sem
    // Health Connect embutido (só Android 14+; o Toba não usa o app antigo do Health Connect).
    @JavascriptInterface
    public String healthStatus() {
        if (Build.VERSION.SDK_INT < 34) return "{\"ok\":false,\"sdk\":" + Build.VERSION.SDK_INT + ",\"granted\":[],\"missing\":[]}";
        return HealthReader.status(app).toString();
    }

    // Abre a tela do Health Connect pedindo o que falta. Resposta: window.onTobaHealthPerms(status)
    @JavascriptInterface
    public void healthAsk() {
        if (Build.VERSION.SDK_INT < 34) {
            activity.healthJs("window.onTobaHealthPerms&&window.onTobaHealthPerms(" + healthStatus() + ")");
            return;
        }
        activity.askHealthPermissions(HealthReader.missingPerms(app));
    }

    // Lê do dia from ao dia to ("AAAA-MM-DD", inclusive) em segundo plano. Resposta:
    // window.onTobaHealthData(reqId, { ok, days: { "AAAA-MM-DD": { steps, kcal, ... } }, sleep: [], exercises: [], errors: {} })
    @JavascriptInterface
    public boolean healthRead(String from, String to, String reqId) {
        if (Build.VERSION.SDK_INT < 34 || from == null || to == null) return false;
        final String id = JSONObject.quote(reqId == null ? "" : reqId);
        HealthReader.read(app, from, to, json -> activity.healthJs(
                "window.onTobaHealthData&&window.onTobaHealthData(" + id + "," + json + ")"));
        return true;
    }

    // v2.10 (APK 3.3): 🔬 Raio-X do treino. start/end em ms do exercício. Resposta:
    // window.onTobaHealthWorkout(reqId, { ok, start, end, hcId?, type?, rec?, hr?, hrAfter?, spd?, cad?, dist?,
    //   elevGain?, laps?, segs?, vo2?, hasRoute?, route?, routeAsk?, errors }) (formato no WorkoutReader.java)
    @JavascriptInterface
    public boolean healthWorkout(String start, String end, String reqId) {
        if (Build.VERSION.SDK_INT < 34 || start == null || end == null) return false;
        final String id = JSONObject.quote(reqId == null ? "" : reqId);
        try {
            WorkoutReader.read(app, Long.parseLong(start.trim()), Long.parseLong(end.trim()), json -> activity.healthJs(
                    "window.onTobaHealthWorkout&&window.onTobaHealthWorkout(" + id + "," + json + ")"));
            return true;
        } catch (NumberFormatException e) {
            return false;
        }
    }

    // v2.10 (APK 3.3): pede o "sim" pro mapa de UM treino (Android 14, ou sem o READ_EXERCISE_ROUTES).
    // Resposta: window.onTobaHealthRoute(hcId, { ok, route?: [[s, lat, lng, alt]], error? })
    @JavascriptInterface
    public boolean healthRoute(String hcId, String start) {
        if (Build.VERSION.SDK_INT < 34 || hcId == null || hcId.isEmpty()) return false;
        long s;
        try {
            s = Long.parseLong(start == null ? "0" : start.trim());
        } catch (NumberFormatException e) {
            s = 0;
        }
        activity.askExerciseRoute(hcId, s);
        return true;
    }

    // Permissões do Toba dentro do Health Connect (quando o Android já não mostra mais o pedido)
    @JavascriptInterface
    public void healthOpenSettings() {
        activity.runOnUiThread(() -> {
            Intent i = new Intent("android.health.connect.action.MANAGE_HEALTH_PERMISSIONS");
            i.putExtra(Intent.EXTRA_PACKAGE_NAME, app.getPackageName());
            try {
                activity.startActivity(i);
            } catch (Exception e) {
                try {
                    activity.startActivity(new Intent("android.health.connect.action.HEALTH_HOME_SETTINGS"));
                } catch (Exception e2) {
                    activity.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            Uri.parse("package:" + app.getPackageName())));
                }
            }
        });
    }

    /* ---------------- v1.98 (APK 2.6): 🌡️ Samsung Health direto (SamsungReader) ---------------- */

    // Pergunta em segundo plano o que o Samsung Health liberou. Resposta:
    // window.onTobaSamsungStatus({ ok, granted: ["temp","energy","score"], missing: [...], error? })
    @JavascriptInterface
    public void samsungStatus() {
        new Thread(() -> {
            String json = SamsungReader.status(app).toString();
            activity.healthJs("window.onTobaSamsungStatus&&window.onTobaSamsungStatus(" + json + ")");
        }).start();
    }

    // Abre a tela do Samsung Health pedindo temperatura da pele, Energy Score e sono.
    // Resposta: window.onTobaSamsungStatus(status). Precisa do "Developer Mode for Data Read" ligado.
    @JavascriptInterface
    public void samsungAsk() {
        SamsungReader.ask(activity, json -> activity.healthJs(
                "window.onTobaSamsungStatus&&window.onTobaSamsungStatus(" + json + ")"));
    }

    /* ---------------- v2.08 (APK 3.1): 📱 Toba Screen (Acesso ao uso) ---------------- */

    // {ok: true, granted: true|false, sdk}
    @JavascriptInterface
    public String screenStatus() {
        return ScreenReader.status(app).toString();
    }

    // Abre Configurações › Acesso ao uso (direto no Toba quando o Android deixa). Ao voltar,
    // o site confere de novo no window.onTobaAppResume.
    @JavascriptInterface
    public void screenAsk() {
        activity.runOnUiThread(() -> {
            try {
                Intent i = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:" + app.getPackageName()));
                activity.startActivity(i);
            } catch (Exception e) {
                try {
                    activity.startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));
                } catch (Exception e2) {
                    activity.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            Uri.parse("package:" + app.getPackageName())));
                }
            }
        });
    }

    // Lê do dia from ao dia to ("AAAA-MM-DD", máx. 14 dias) em segundo plano. Resposta:
    // window.onTobaScreenData(reqId, { ok, granted, from, to, oldest, events, days: { "AAAA-MM-DD": {...} }, apps: {...} })
    @JavascriptInterface
    public boolean screenRead(String from, String to, String reqId) {
        if (from == null || to == null) return false;
        final String id = JSONObject.quote(reqId == null ? "" : reqId);
        ScreenReader.read(app, from, to, json -> activity.healthJs(
                "window.onTobaScreenData&&window.onTobaScreenData(" + id + "," + json + ")"));
        return true;
    }

    // Ícones dos apps (JSON ["pacote", ...]). Resposta: window.onTobaScreenIcons(reqId, { pacote: "data:image/png;base64,..." })
    @JavascriptInterface
    public void screenIcons(String json, String reqId) {
        final String id = JSONObject.quote(reqId == null ? "" : reqId);
        ScreenReader.icons(app, json, out -> activity.healthJs(
                "window.onTobaScreenIcons&&window.onTobaScreenIcons(" + id + "," + out + ")"));
    }

    /* ---------------- v1.85 (APK 2.1): área de transferência ---------------- */

    // 📋 Colar do Maps (Toba Places): a janela do app não deixa o site ler a área de
    // transferência (navigator.clipboard.readText falha calado), então lê pelo Android.
    // Android 12+ mostra o aviso "Toba colou da área de transferência". Vazio = nada copiado.
    @JavascriptInterface
    public String clipboardText() {
        final String[] out = {""};
        final CountDownLatch done = new CountDownLatch(1);
        activity.runOnUiThread(() -> {
            try {
                ClipboardManager cm = (ClipboardManager) activity.getSystemService(Context.CLIPBOARD_SERVICE);
                ClipData clip = cm == null ? null : cm.getPrimaryClip();
                if (clip != null && clip.getItemCount() > 0) {
                    CharSequence t = clip.getItemAt(0).coerceToText(activity);
                    if (t != null) out[0] = t.toString();
                }
            } catch (Exception ignored) {
                // sem permissão (app fora da tela) ou nada copiado
            }
            done.countDown();
        });
        try {
            done.await(2, TimeUnit.SECONDS);
        } catch (InterruptedException ignored) {
            Thread.currentThread().interrupt();
        }
        return out[0];
    }

    /* ---------------- Notificações do Toba ---------------- */

    @JavascriptInterface
    public boolean canPostNotifications() {
        return Notifier.canPost(app);
    }

    @JavascriptInterface
    public void requestNotificationPermission() {
        activity.runOnUiThread(activity::askNotificationPermission);
    }

    /* ---------------- Gastos lidos das notificações ---------------- */

    @JavascriptInterface
    public boolean hasNotificationAccess() {
        NotificationManager nm = app.getSystemService(NotificationManager.class);
        return nm != null && nm.isNotificationListenerAccessGranted(new ComponentName(app, PurchaseListener.class));
    }

    @JavascriptInterface
    public void openNotificationAccess() {
        activity.runOnUiThread(() -> {
            Intent i;
            if (Build.VERSION.SDK_INT >= 30) {
                i = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS);
                i.putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME,
                        new ComponentName(app, PurchaseListener.class).flattenToString());
            } else {
                i = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            }
            try {
                activity.startActivity(i);
            } catch (Exception e) {
                activity.startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
            }
        });
    }

    // "Permitir configurações restritas" fica nas informações do app (APK fora da loja).
    @JavascriptInterface
    public void openAppInfo() {
        activity.runOnUiThread(() -> activity.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:" + app.getPackageName()))));
    }

    @JavascriptInterface
    public String getPendingPurchases() {
        return TobaStore.getArray(app, TobaStore.KEY_PENDING).toString();
    }

    @JavascriptInterface
    public void ackPurchases(String idsJson) {
        try {
            TobaStore.ackPending(app, new JSONArray(idsJson));
        } catch (JSONException ignored) {
            // nada sai da fila
        }
    }

    @JavascriptInterface
    public String getPurchaseLog() {
        return TobaStore.getArray(app, TobaStore.KEY_LOG).toString();
    }

    @JavascriptInterface
    public void allowApp(String pkg) {
        TobaStore.addExtraApp(app, pkg);
    }

    /* ---------------- Lembretes e descanso ---------------- */

    @JavascriptInterface
    public String getReminder(String id) {
        JSONObject r = TobaStore.getObject(app, TobaStore.KEY_REMINDERS).optJSONObject(id);
        return r == null ? "" : r.toString();
    }

    // json: { title, message, times: ["08:00"], days: ["MO"], url }
    @JavascriptInterface
    public boolean setReminder(String id, String json) {
        try {
            JSONObject r = new JSONObject(json);
            JSONArray times = r.optJSONArray("times");
            JSONArray days = r.optJSONArray("days");
            if (id == null || id.isEmpty() || times == null || days == null || times.length() == 0 || days.length() == 0) {
                return false;
            }
            JSONObject all = TobaStore.getObject(app, TobaStore.KEY_REMINDERS);
            all.put(id, r);
            TobaStore.put(app, TobaStore.KEY_REMINDERS, all.toString());
            Alarms.scheduleReminders(app);
            return true;
        } catch (JSONException e) {
            return false;
        }
    }

    @JavascriptInterface
    public void clearReminder(String id) {
        JSONObject all = TobaStore.getObject(app, TobaStore.KEY_REMINDERS);
        all.remove(id);
        TobaStore.put(app, TobaStore.KEY_REMINDERS, all.toString());
        Alarms.scheduleReminders(app);
    }

    @JavascriptInterface
    public boolean canExactAlarms() {
        return Alarms.canExact(app);
    }

    @JavascriptInterface
    public void scheduleRest(double endsAt, String title, String body) {
        Alarms.scheduleRest(app, (long) endsAt, title, body);
    }

    @JavascriptInterface
    public void cancelRest() {
        Alarms.cancelRest(app);
    }

    // Notificação fixa com o tempo do treino ao vivo (some no hideWorkout).
    @JavascriptInterface
    public void showWorkout(double startedAt, String title) {
        try {
            JSONObject w = new JSONObject();
            w.put("startedAt", (long) startedAt);
            w.put("title", title == null ? "" : title);
            TobaStore.put(app, TobaStore.KEY_WORKOUT, w.toString());
        } catch (JSONException ignored) {
            return;
        }
        Notifier.showWorkout(app);
    }

    @JavascriptInterface
    public void hideWorkout() {
        TobaStore.put(app, TobaStore.KEY_WORKOUT, "{}");
        Notifier.cancel(app, Notifier.WORKOUT_ID);
    }

    @JavascriptInterface
    public void keepScreenOn(boolean on) {
        activity.keepScreenOn(on);
    }

    // v1.77 (APK 1.6): 🧭 Toba Drive com a tela apagada. on = rota ligada (serviço em
    // primeiro plano + GPS nativo pra window.onTobaNativeFix); text = linha da notificação.
    @JavascriptInterface
    public void navKeepAlive(boolean on, String text) {
        activity.setNavigating(on, text);
    }

    // v1.77: fala com a voz do Android (o site usa com a tela apagada)
    @JavascriptInterface
    public void speak(String text, boolean interrupt) {
        activity.speak(text, interrupt);
    }

    // v2.04 (APK 2.9): motor de voz do Android pronto?
    @JavascriptInterface
    public boolean speakReady() {
        return activity.ttsOk();
    }

    /* ---------------- v1.78 (APK 1.7): rota junta com o Android Auto ---------------- */

    // Toba aberto na tela do carro agora (aí quem fala é o carro, o site fica mudo)
    @JavascriptInterface
    public boolean autoOn() {
        return DriveSync.carOn();
    }

    // Rota que o carro está fazendo: {name, address, lat, lng} ou "" (sem rota)
    @JavascriptInterface
    public String autoRouteNow() {
        return DriveSync.carRoute();
    }

    // O 🧭 Toba Drive do site começou ({name, lat, lng}) ou parou ("") a rota: o carro acompanha
    @JavascriptInterface
    public void autoRoute(String json) {
        DriveSync.fromPhone(json);
    }

    // v1.80: ⭐ favoritos do 🧭 Toba Drive ([{name, emoji, address, lat, lng}]) pro botão Favoritos do carro
    @JavascriptInterface
    public boolean autoFavorites(String json) {
        return DriveSync.setFavorites(activity, json);
    }

    // v2.13 (APK 3.4): ajustes do 🧭 Toba Drive pro carro: {limitFixes: [{lat, lng, head, kmh, way?}], etaFactor}
    @JavascriptInterface
    public boolean autoTuning(String json) {
        return DriveSync.setTuning(activity, json);
    }

    // v2.02 (APK 2.7): diário das viagens do carro ([{at, end, km, dest, lat, lon, arrived, source, sim?}])
    // pro histórico do 🧭 Toba Drive (tobaMergeAutoTrips no toba-common.js)
    @JavascriptInterface
    public String autoTrips() {
        return DriveSync.trips(activity);
    }

    // v2.14 (APK 3.5): 📍 marcações feitas no carro ([{at, kind, lat, lng, head, kmh, limit, street, nav}])
    // pro 🧭 Toba Drive mostrar em "📍 Marcados no carro" (tobaImportAutoReports no toba-common.js)
    @JavascriptInterface
    public String autoReports() {
        return DriveSync.reports(activity);
    }

    // v2.14: o site já guardou essas (json = [at, ...]): saem do carro
    @JavascriptInterface
    public boolean autoReportsDone(String json) {
        return DriveSync.reportsDone(activity, json);
    }

    /* ---------------- Toba Routine ---------------- */

    // json: [{ key, at, title, body, url, taskId, date }]. Substitui a lista inteira.
    @JavascriptInterface
    public boolean setTaskAlerts(String json) {
        try {
            JSONArray list = new JSONArray(json);
            TobaStore.put(app, TobaStore.KEY_TASK_ALERTS, list.toString());
            Alarms.scheduleTaskAlerts(app);
            return true;
        } catch (JSONException e) {
            return false;
        }
    }

    // "✅ Feito" tocados na notificação: [{ taskId, date, at }]
    @JavascriptInterface
    public String getDoneTasks() {
        return TobaStore.getArray(app, TobaStore.KEY_TASK_DONE).toString();
    }

    // keys: ["taskId|AAAA-MM-DD"] que o site já gravou no banco
    @JavascriptInterface
    public void ackDoneTasks(String keysJson) {
        try {
            TobaStore.ackDoneTasks(app, new JSONArray(keysJson));
        } catch (JSONException ignored) {
            // nada a tirar
        }
    }

    // Atrasada "deixada pra lá" no site (v1.47 / APK 1.3): tira da barra a
    // notificação já mostrada dessa ocorrência. As cobranças futuras já saem
    // pelo setTaskAlerts (o site manda a lista sem ela).
    @JavascriptInterface
    public void clearTaskNotice(String taskId, String date) {
        if (taskId == null || date == null) return;
        Notifier.cancel(app, Notifier.taskNotifId(taskId, date));
    }

    /* ---------------- v2.68 (APK 4.2): ⏰ Despertador com desafio ---------------- */

    // { config, next, ring, log, exact, notif, full, battery, silence, shake, samsung,
    //   v, code, camera } (ver Wake.java). v: 2 = APK 4.4 (vários desafios, código, som baixo, lanterna)
    @JavascriptInterface
    public String wakeStatus() {
        return Wake.status(app).toString();
    }

    // Guarda a configuração inteira e agenda. false = não aceitou (nada mudou)
    @JavascriptInterface
    public boolean wakeSet(String json) {
        return json != null && Wake.setConfig(app, json, System.currentTimeMillis());
    }

    // Toca de verdade daqui a N segundos. false = já tá tocando ou o alarme real tá quase na hora
    @JavascriptInterface
    public boolean wakeTest(int seconds) {
        return Wake.test(app, Math.min(seconds, 120), System.currentTimeMillis());
    }

    // Abre a tela do Android que resolve cada pendência: full | battery | notif | exact
    @JavascriptInterface
    public void wakeFix(String what) {
        Uri pkg = Uri.parse("package:" + app.getPackageName());
        Intent i;
        if ("full".equals(what) && Build.VERSION.SDK_INT >= 34) {
            i = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, pkg);
        } else if ("battery".equals(what)) {
            i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, pkg);
        } else if ("exact".equals(what) && Build.VERSION.SDK_INT >= 31) {
            i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkg);
        } else {
            i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, app.getPackageName());
        }
        activity.runOnUiThread(() -> {
            try {
                activity.startActivity(i);
            } catch (Exception e) {
                openAppInfo();
            }
        });
    }

    // APK 4.4: abre a câmera pra escolher o 📷 código que cala o despertador (o site relê no onTobaAppResume)
    @JavascriptInterface
    public void wakeCode() {
        activity.runOnUiThread(() -> activity.startActivity(new Intent(activity, WakeCodeActivity.class)));
    }

    /* ---------------- v2.82 (APK 4.3): 📱 Toba Launcher ---------------- */

    // { on, isDefault, usage, cfg: { sec, bed, wake }, saved, opened, put, crashed } (ver LauncherStore.java)
    @JavascriptInterface
    public String launcherStatus() {
        return LauncherStore.status(app).toString();
    }

    // Liga = habilita a tela inicial e abre a escolha do Android. Desliga = o Android volta pro outro launcher.
    @JavascriptInterface
    public void launcherOn(boolean on) {
        LauncherStore.setOn(app, on);
        if (on) launcherPick();
    }

    // Configurações › App de tela inicial
    @JavascriptInterface
    public void launcherPick() {
        activity.runOnUiThread(() -> {
            try {
                activity.startActivity(new Intent(Settings.ACTION_HOME_SETTINGS));
            } catch (Exception e) {
                activity.startActivity(new Intent(Settings.ACTION_SETTINGS));
            }
        });
    }

    // Só os campos mandados mudam (chaves em LauncherLogic.cfg)
    @JavascriptInterface
    public boolean launcherCfg(String json) {
        try {
            LauncherStore.saveCfg(app, new JSONObject(json));
            return true;
        } catch (JSONException e) {
            return false;
        }
    }

    // v2.86 (APK 4.4): [{ key, pkg, name, drain, hidden, talk, lock }] de todos os apps; lock = nunca tem freio
    @JavascriptInterface
    public String launcherApps() {
        JSONArray out = new JSONArray();
        JSONObject picked = LauncherStore.obj(app, LauncherStore.KEY_DRAIN), hidden = LauncherStore.obj(app, LauncherStore.KEY_HIDDEN), talk = LauncherStore.obj(app, LauncherStore.KEY_TALK);
        try {
            for (LauncherApp a : LauncherApp.load(app)) {
                boolean free = a.free(app);
                out.put(new JSONObject().put("key", a.key).put("pkg", a.pkg).put("name", a.name).put("lock", free)
                        .put("drain", !free && LauncherLogic.drains(picked, a.pkg, a.game)).put("hidden", hidden.optBoolean(a.pkg))
                        .put("talk", !free && LauncherLogic.watched(talk, picked, a.pkg, a.game)));
            }
        } catch (JSONException ignored) {
            // chaves fixas
        }
        return out.toString();
    }

    // what: "drain" (✋ freio / dorme de noite), "hidden" (🙈 fora da lista) ou "talk" (💬 vigiado, v3.33)
    @JavascriptInterface
    public boolean launcherMark(String pkg, String what, boolean on) {
        if (pkg == null || !(LauncherStore.KEY_DRAIN.equals(what) || LauncherStore.KEY_HIDDEN.equals(what) || LauncherStore.KEY_TALK.equals(what))) return false;
        LauncherStore.mark(app, what, pkg, on);
        return true;
    }

    // Favoritos na ordem: ["pacote/classe#usuário"]; json null = só lê
    @JavascriptInterface
    public String launcherFavs(String json) {
        try {
            if (json != null) {
                JSONArray in = new JSONArray(json);
                java.util.List<String> favs = new java.util.ArrayList<>();
                for (int i = 0; i < in.length() && favs.size() < LauncherLogic.MAX_FAVS; i++) if (!favs.contains(in.optString(i))) favs.add(in.optString(i));
                LauncherStore.setFavs(app, favs);
            }
        } catch (JSONException ignored) {
            // lista torta: fica como estava
        }
        return new JSONArray(LauncherStore.favs(app)).toString();
    }

    // Cópia dos números do dia (launcher-feed.js); junta com o que as outras páginas mandaram
    @JavascriptInterface
    public boolean launcherData(String json) {
        return json != null && LauncherStore.mergeData(app, json);
    }

    // Refeições marcadas na tela inicial: [{ slotId, date, at }]
    @JavascriptInterface
    public String launcherBites() {
        return LauncherStore.arr(app, LauncherStore.KEY_BITES).toString();
    }

    // keys: ["slotId|AAAA-MM-DD"] que o site já gravou no banco
    @JavascriptInterface
    public void launcherBitesDone(String keysJson) {
        try {
            LauncherStore.ackBites(app, new JSONArray(keysJson));
        } catch (JSONException ignored) {
            // nada sai da fila
        }
    }

    /* ---------------- Arquivos (backup) ---------------- */

    // O WebView não baixa arquivos gerados pelo site: grava direto em Downloads/Toba.
    @JavascriptInterface
    public boolean saveFile(String name, String mime, String text) {
        String safe = name == null ? "toba.txt" : name.replaceAll("[^A-Za-z0-9._-]", "_");
        ContentResolver resolver = app.getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, safe);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mime == null ? "application/octet-stream" : mime);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Toba");
        try {
            Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) return false;
            try (OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) return false;
                out.write(text.getBytes(StandardCharsets.UTF_8));
            }
            activity.runOnUiThread(() -> Toast.makeText(app, "Salvo em Downloads/Toba/" + safe, Toast.LENGTH_LONG).show());
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
