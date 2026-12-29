package br.com.toba.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Log;

import org.json.JSONObject;

/**
 * ⏰ O barulho do despertador. Toca no canal de ALARME (passa pelo silencioso e pelo Não Perturbe
 * que libera alarmes), sobe o volume aos poucos, segura o volume se alguém abaixar e só para
 * quando o Wake diz que acabou (desafio feito ou soneca).
 */
public class WakeService extends Service {
    private static final long BOOST_MS = 3 * Wake.MIN; // ninguém reagiu: sirene no talo
    // Contados em elapsedRealtime. A tela do desafio escreve, o som lê.
    static volatile long lastTouch = 0;
    static volatile long lastProgress = 0;
    static volatile long grace = 30_000L;     // parado por mais que isso no desafio = o som volta
    static volatile boolean scanning = false; // câmera em uso: a lanterna é dela
    private static WakeService live;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private PowerManager.WakeLock lock;
    private AudioManager audio;
    private AudioFocusRequest focus;
    private MediaPlayer player;
    private AudioTrack siren;
    private Vibrator vibrator;
    private boolean ringing = false;
    private boolean muted = false; // em ligação
    private long since = 0;
    private int ticks = 0;
    private boolean vibrating = false, boosted = false, lit = false;
    private String torch = null;

    static void start(Context c) {
        try {
            c.startForegroundService(new Intent(c, WakeService.class));
        } catch (RuntimeException e) {
            // Android não deixou subir o serviço: a tela cheia ainda chama a pessoa
            Log.e(Wake.TAG, "serviço barrado", e);
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            if (nm != null) nm.notify(WakeNotice.RING_ID, WakeNotice.ring(c, ""));
        }
    }

    // Acabou ou soneca: o serviço confere o estado e se desliga
    static void refresh(Context c) {
        c.stopService(new Intent(c, WakeService.class));
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        JSONObject ring = Wake.ring(this);
        Notification n = WakeNotice.ring(this, ring == null ? "" : ring.optString("label"));
        try {
            startForeground(WakeNotice.RING_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } catch (RuntimeException e) {
            Log.e(Wake.TAG, "startForeground", e); // toca assim mesmo enquanto o processo viver
        }
        if (!Wake.ringing(this)) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (!ringing) begin();
        return START_STICKY;
    }

    static void touched(boolean progress) {
        lastTouch = SystemClock.elapsedRealtime();
        if (progress || lastProgress == 0) lastProgress = lastTouch;
    }

    // Entrou no desafio: abaixa na hora, sem esperar o próximo segundo
    static void poke() {
        if (live != null && live.ringing) live.sound(SystemClock.elapsedRealtime());
    }

    private void begin() {
        ringing = true;
        live = this;
        boosted = false;
        lastProgress = 0;
        torch = findTorch();
        since = SystemClock.elapsedRealtime();
        lastTouch = 0;
        ticks = 0;
        PowerManager pm = getSystemService(PowerManager.class);
        if (pm != null) {
            lock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "toba:despertador");
            lock.acquire(Wake.RING_MS + Wake.MIN);
        }
        audio = getSystemService(AudioManager.class);
        focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(attrs()).build();
        try {
            audio.requestAudioFocus(focus); // pausa a música
            Wake.rememberVolume(this, audio.getStreamVolume(AudioManager.STREAM_ALARM));
        } catch (RuntimeException e) {
            Log.e(Wake.TAG, "foco", e);
        }
        startSound();
        vibrator = getSystemService(Vibrator.class);
        vibrate(true);
        handler.post(tick);
    }

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            long now = SystemClock.elapsedRealtime();
            if (!Wake.ringing(WakeService.this)) {
                stopSelf();
                return;
            }
            if (now - Math.max(since, lastTouch) > Wake.RING_MS) {
                Wake.autoPause(WakeService.this, System.currentTimeMillis());
                stopSelf();
                return;
            }
            boolean call = audio != null && audio.getMode() != AudioManager.MODE_NORMAL;
            muted = call;
            sound(now);
            if (ticks % 30 == 0) Wake.keepAlive(WakeService.this, System.currentTimeMillis());
            // saiu da tela do desafio: chama de volta
            if (ticks > 0 && ticks % 15 == 0 && !WakeActivity.visible) {
                NotificationManager nm = getSystemService(NotificationManager.class);
                JSONObject r = Wake.ring(WakeService.this);
                if (nm != null && r != null) nm.notify(WakeNotice.RING_ID, WakeNotice.ring(WakeService.this, r.optString("label")));
            }
            ticks++;
            handler.postDelayed(this, 1000);
        }
    };

    // Volume, vibração e lanterna deste segundo
    private void sound(long now) {
        JSONObject cfg = Wake.config(this);
        JSONObject ring = Wake.ring(this);
        boolean game = WakeActivity.inGame && WakeActivity.visible;
        if (!boosted && cfg.optBoolean("boost", true)
                && (now - Math.max(since, lastTouch) > BOOST_MS || ring != null && ring.optInt("autos") > 0)) {
            boosted = true;
            releasePlayer();
            if (siren != null) siren.release();
            siren = null;
            startSiren("sirene");
        }
        holdVolume();
        float quiet = WakeLogic.quietGain(cfg.optString("quiet", "baixinho"));
        long ramp = boosted ? 0 : Wake.clamp(cfg.optInt("rampS", 30), 0, 300) * 1000L;
        setGain(muted ? 0f : WakeLogic.gain(now, since, ramp, game, lastTouch, lastProgress, grace, quiet));
        boolean calm = muted || game && WakeLogic.quietLeft(now, lastTouch, lastProgress, grace) > 0;
        if (vibrating == calm) vibrate(!calm);
        light(!lit && !calm && !scanning && cfg.optBoolean("flash"));
    }

    private String findTorch() {
        try {
            CameraManager cm = getSystemService(CameraManager.class);
            for (String id : cm.getCameraIdList()) {
                if (Boolean.TRUE.equals(cm.getCameraCharacteristics(id).get(CameraCharacteristics.FLASH_INFO_AVAILABLE))) return id;
            }
        } catch (Exception e) {
            Log.w(Wake.TAG, "lanterna", e);
        }
        return null;
    }

    private void light(boolean on) {
        if (torch == null || on == lit) return;
        lit = on;
        if (scanning) return; // quem abriu a câmera já apagou
        try {
            getSystemService(CameraManager.class).setTorchMode(torch, on);
        } catch (Exception e) {
            Log.w(Wake.TAG, "lanterna", e); // câmera ocupada: sem luz, o som segue
        }
    }

    // Ninguém abaixa o volume no meio do toque
    private void holdVolume() {
        if (audio == null) return;
        try {
            int max = audio.getStreamMaxVolume(AudioManager.STREAM_ALARM);
            int want = Math.max(1, Math.round(max * (boosted ? 100 : Wake.clamp(Wake.config(this).optInt("volume", 90), 50, 100)) / 100f));
            if (audio.getStreamVolume(AudioManager.STREAM_ALARM) != want) {
                audio.setStreamVolume(AudioManager.STREAM_ALARM, want, 0);
            }
        } catch (RuntimeException e) {
            Log.w(Wake.TAG, "volume", e); // Não Perturbe total não deixa mexer
        }
    }

    private static AudioAttributes attrs() {
        return new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
    }

    private void startSound() {
        String sound = Wake.config(this).optString("sound", "sirene");
        if ("celular".equals(sound)) {
            try {
                Uri uri = RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_ALARM);
                if (uri != null) {
                    player = new MediaPlayer();
                    player.setAudioAttributes(attrs());
                    player.setDataSource(this, uri);
                    player.setLooping(true);
                    player.setOnErrorListener((mp, what, extra) -> {
                        startSiren("sirene");
                        return true;
                    });
                    player.prepare();
                    player.setVolume(0.2f, 0.2f);
                    player.start();
                    return;
                }
            } catch (Exception e) {
                Log.w(Wake.TAG, "toque do celular falhou, vai de sirene", e); // ex.: celular ainda bloqueado após reiniciar
                releasePlayer();
            }
        }
        startSiren(sound);
    }

    // Som feito em código: não depende de arquivo nenhum, então sempre existe
    private void startSiren(String kind) {
        if (siren != null) return;
        try {
            short[] pcm = pcm("bip".equals(kind));
            siren = new AudioTrack.Builder()
                    .setAudioAttributes(attrs())
                    .setAudioFormat(new AudioFormat.Builder().setSampleRate(RATE)
                            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                    .setTransferMode(AudioTrack.MODE_STATIC)
                    .setBufferSizeInBytes(pcm.length * 2)
                    .build();
            siren.write(pcm, 0, pcm.length);
            siren.setLoopPoints(0, pcm.length, -1);
            siren.setVolume(0.2f);
            siren.play();
        } catch (RuntimeException e) {
            Log.e(Wake.TAG, "sirene", e);
            siren = null;
        }
    }

    static final int RATE = 22050;

    // 2 s em volta: bip = 4 bipes e pausa; sirene = sobe e desce (600 a 1500 Hz)
    static short[] pcm(boolean bip) {
        short[] out = new short[RATE * 2];
        double phase = 0;
        for (int i = 0; i < out.length; i++) {
            double t = i / (double) RATE;
            double f = bip ? 2000 : 1050 - 450 * Math.cos(2 * Math.PI * t);
            phase += 2 * Math.PI * f / RATE;
            double in = t % 0.2;
            double env = !bip ? 1 : t < 0.8 && in < 0.1 ? Math.min(1, Math.min(in, 0.1 - in) / 0.004) : 0;
            // um pouco quadrada: corta o sono melhor que a senoide pura
            out[i] = (short) (Math.tanh(2.5 * Math.sin(phase)) * env * 30000);
        }
        return out;
    }

    private void setGain(float g) {
        try {
            if (siren != null) siren.setVolume(g);
            else if (player != null) player.setVolume(g, g);
        } catch (IllegalStateException e) {
            Log.w(Wake.TAG, "ganho", e);
        }
    }

    private void vibrate(boolean on) {
        vibrating = on;
        if (vibrator == null) return;
        if (on) {
            vibrator.vibrate(VibrationEffect.createWaveform(new long[] {0, 700, 300, 700, 900}, 0), attrs());
        } else {
            vibrator.cancel();
        }
    }

    private void releasePlayer() {
        if (player != null) player.release();
        player = null;
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(tick);
        if (live == this) live = null;
        vibrate(false);
        light(false);
        releasePlayer();
        if (siren != null) siren.release();
        siren = null;
        int old = Wake.takeOldVolume(this);
        if (audio != null) {
            try {
                if (old >= 0) audio.setStreamVolume(AudioManager.STREAM_ALARM, old, 0);
                if (focus != null) audio.abandonAudioFocusRequest(focus);
            } catch (RuntimeException e) {
                Log.w(Wake.TAG, "volume de antes", e);
            }
        }
        if (lock != null && lock.isHeld()) lock.release();
        ringing = false;
        super.onDestroy();
    }
}
