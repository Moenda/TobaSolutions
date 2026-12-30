package br.com.toba.app;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.time.LocalDate;
import java.util.Locale;

/**
 * v3.29 (APK 4.7): 🌦️ clima da tela inicial, hoje e amanhã. A única parte do launcher que usa internet, e a
 * tela nunca espera por ela: mostra a última cópia e troca quando chega a nova.
 * Mesmo serviço do 🌱 Garden (Open-Meteo, sem chave). Só sai do celular o lugar arredondado em ~1 km.
 * Cópia em LauncherStore "weather": { at, lat, lng, days: { "AAAA-MM-DD": [24 x [°C, sensação, chance %, mm, código, km/h, é dia]] } }
 */
final class LauncherWeather {
    static final String KEY = "weather";
    static final int[] HOURS = {7, 12, 16, 20};
    private static final long FRESH_MS = 60 * 60000L, RETRY_MS = 10 * 60000L, PLACE_MS = 30 * 60000L;

    private final Context c;
    private final Handler handler;
    private final Runnable changed;
    private boolean busy;
    private long tried;
    private LocationListener asking;

    LauncherWeather(Context c, Handler handler, Runnable changed) {
        this.c = c.getApplicationContext();
        this.handler = handler;
        this.changed = changed;
    }

    static boolean allowed(Context c) {
        return c.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    /* ---------------- Contas (sem tela) ---------------- */

    /** Uma hora da previsão. */
    static final class Hour {
        int hour, temp, feel, prob, code, wind;
        double mm;
        boolean day;
    }

    static Hour hour(JSONObject w, String date, int h) {
        JSONObject days = w.optJSONObject("days");
        JSONArray list = days == null ? null : days.optJSONArray(date);
        JSONArray x = list == null ? null : list.optJSONArray(h);
        if (x == null || x.isNull(0)) return null;
        Hour o = new Hour();
        o.hour = h;
        o.temp = (int) Math.round(x.optDouble(0));
        o.feel = (int) Math.round(x.optDouble(1, x.optDouble(0)));
        o.prob = x.optInt(2);
        o.mm = x.optDouble(3, 0);
        o.code = x.optInt(4, -1);
        o.wind = (int) Math.round(x.optDouble(5, 0));
        o.day = x.optInt(6, 1) == 1;
        return o;
    }

    static boolean knows(JSONObject w, String date) {
        for (int h : HOURS) if (hour(w, date, h) == null) return false;
        return true;
    }

    static int[] range(JSONObject w, String date) {
        int[] r = {99, -99};
        for (int h = 0; h < 24; h++) {
            Hour x = hour(w, date, h);
            if (x == null) continue;
            r[0] = Math.min(r[0], x.temp);
            r[1] = Math.max(r[1], x.temp);
        }
        return r;
    }

    // Mesmos códigos (WMO) do gardenWeatherEmoji, mais a noite
    static String emoji(Hour x) {
        int k = x.code;
        if (k < 0) return "❔";
        if (k <= 1 && !x.day) return "🌙";
        if (k == 0) return "☀️";
        if (k <= 2) return x.day ? "🌤️" : "☁️";
        if (k == 3) return "☁️";
        if (k <= 48) return "🌫️";
        if (k <= 57) return "🌦️";
        if (k <= 67) return "🌧️";
        if (k <= 77) return "🌨️";
        if (k <= 82) return "🌧️";
        return k <= 86 ? "🌨️" : "⛈️";
    }

    static String sky(int k) {
        if (k < 0) return "Sem previsão";
        if (k == 0) return "Céu limpo";
        if (k <= 2) return "Poucas nuvens";
        if (k == 3) return "Nublado";
        if (k <= 48) return "Neblina";
        if (k <= 57) return "Garoa";
        if (k <= 67) return "Chuva";
        if (k <= 77) return "Neve";
        if (k <= 82) return "Pancada de chuva";
        return k <= 86 ? "Neve" : "Temporal";
    }

    // A chuva pode cair fora das 4 horas mostradas: olha o dia todo, de uma hora em diante
    static String rain(JSONObject w, String date, int from) {
        Hour top = null;
        for (int h = Math.max(0, from); h < 24; h++) {
            Hour x = hour(w, date, h);
            if (x != null && (top == null || x.prob > top.prob)) top = x;
        }
        if (top == null) return "";
        return top.prob < 30 ? "Sem cara de chuva." : "Maior chance de chuva: " + top.prob + "% às " + top.hour + "h.";
    }

    // Uma linha só, pra quando a tela tá limpa, de noite ou sem espaço: a próxima das 4 horas
    static String line(JSONObject w, String today, String tomorrow, int nowMin) {
        for (String day : new String[] {today, tomorrow}) {
            for (int h : HOURS) {
                if (day.equals(today) && nowMin >= h * 60 + 60) continue;
                Hour x = hour(w, day, h);
                if (x != null) return emoji(x) + " " + x.temp + "°" + (day.equals(today) ? " às " : " amanhã ") + h + "h";
            }
        }
        return "";
    }

    static JSONObject parse(String body, double lat, double lng, long at) throws JSONException {
        JSONObject h = new JSONObject(body).getJSONObject("hourly");
        JSONArray time = h.getJSONArray("time");
        String[] keys = {"temperature_2m", "apparent_temperature", "precipitation_probability", "precipitation", "weather_code", "wind_speed_10m", "is_day"};
        JSONObject days = new JSONObject();
        for (int i = 0; i < time.length(); i++) {
            String t = time.getString(i); // "2026-01-31T07:00", já na hora do lugar
            JSONArray row = new JSONArray();
            for (String k : keys) {
                JSONArray col = h.optJSONArray(k);
                row.put(col == null || col.isNull(i) ? JSONObject.NULL : col.get(i));
            }
            String date = t.substring(0, 10);
            if (!days.has(date)) days.put(date, new JSONArray());
            days.getJSONArray(date).put(Integer.parseInt(t.substring(11, 13)), row);
        }
        JSONObject out = new JSONObject().put("at", at).put("lat", lat).put("lng", lng).put("days", days);
        if (!knows(out, time.getString(0).substring(0, 10))) throw new JSONException("sem previsão");
        return out;
    }

    /* ---------------- Buscar (só com a tela inicial na frente) ---------------- */

    void refresh() {
        long now = System.currentTimeMillis();
        if (busy || asking != null || now - tried < RETRY_MS && now >= tried || !allowed(c)) return;
        JSONObject w = LauncherStore.obj(c, KEY);
        long age = now - w.optLong("at");
        Location here = last();
        boolean moved = here != null && w.has("lat") && (Math.abs(here.getLatitude() - w.optDouble("lat")) > 0.05 || Math.abs(here.getLongitude() - w.optDouble("lng")) > 0.05);
        if (age >= 0 && age < FRESH_MS && !moved && knows(w, LocalDate.now().toString())) return;
        tried = now;
        if (here != null && now - here.getTime() < PLACE_MS) fetch(here.getLatitude(), here.getLongitude());
        else ask(here, w);
    }

    void now() {
        tried = 0;
        refresh();
    }

    @SuppressWarnings("MissingPermission") // o refresh() já conferiu
    private Location last() {
        LocationManager lm = c.getSystemService(LocationManager.class);
        Location best = null;
        try {
            for (String p : lm.getProviders(true)) {
                Location x = lm.getLastKnownLocation(p);
                if (x != null && (best == null || x.getTime() > best.getTime())) best = x;
            }
        } catch (Exception ignored) {
            // sem localização: fica o último lugar
        }
        return best;
    }

    // Pede o lugar UMA vez, pela rede (não liga o GPS). Não veio em 12 s: vai com o último que tinha
    @SuppressWarnings({"MissingPermission", "deprecation"})
    private void ask(Location old, JSONObject w) {
        LocationManager lm = c.getSystemService(LocationManager.class);
        LocationListener once = new LocationListener() {
            @Override
            public void onLocationChanged(Location l) {
                if (asking != this) return;
                stop();
                fetch(l.getLatitude(), l.getLongitude());
            }

            @Override
            public void onStatusChanged(String p, int s, Bundle b) {
            }

            @Override
            public void onProviderEnabled(String p) {
            }

            @Override
            public void onProviderDisabled(String p) {
            }
        };
        asking = once;
        try {
            lm.requestSingleUpdate(LocationManager.NETWORK_PROVIDER, once, Looper.getMainLooper());
        } catch (Exception ignored) {
            // sem localização por rede: cai no plano B
        }
        handler.postDelayed(() -> {
            if (asking != once) return;
            stop();
            if (old != null) fetch(old.getLatitude(), old.getLongitude());
            else if (w.has("lat")) fetch(w.optDouble("lat"), w.optDouble("lng"));
        }, 12000);
    }

    void stop() {
        LocationListener a = asking;
        asking = null;
        if (a == null) return;
        tried = 0;
        try {
            c.getSystemService(LocationManager.class).removeUpdates(a);
        } catch (Exception ignored) {
            // já tinha parado
        }
    }

    private void fetch(double exactLat, double exactLng) {
        busy = true;
        tried = System.currentTimeMillis();
        double lat = Math.round(exactLat * 100) / 100.0, lng = Math.round(exactLng * 100) / 100.0;
        new Thread(() -> {
            JSONObject got = null;
            try {
                got = parse(read(lat, lng), lat, lng, System.currentTimeMillis());
            } catch (Exception ignored) {
                // sem internet: fica a cópia de antes e tenta de novo em 10 min
            }
            JSONObject w = got;
            handler.post(() -> {
                busy = false;
                if (w == null) return;
                LauncherStore.put(c, KEY, w);
                changed.run();
            });
        }).start();
    }

    private static String read(double lat, double lng) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(String.format(Locale.ROOT, "https://api.open-meteo.com/v1/forecast?latitude=%.2f&longitude=%.2f"
                + "&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,is_day&forecast_days=3&timezone=auto", lat, lng)).openConnection();
        h.setConnectTimeout(8000);
        h.setReadTimeout(8000);
        try {
            if (h.getResponseCode() != 200) throw new Exception("HTTP " + h.getResponseCode());
            InputStream in = h.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            return out.toString("UTF-8");
        } finally {
            h.disconnect();
        }
    }
}
