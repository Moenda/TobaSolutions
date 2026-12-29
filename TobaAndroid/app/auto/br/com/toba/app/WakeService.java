package br.com.toba.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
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
    private static final long RAMP_MS = 30_000L;
    private static final long PLAYING_MS = 12_000L; // mexeu no desafio há pouco = som baixinho
    static volatile long lastTouch = 0;             // elapsedRealtime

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

    private void begin() {
        ringing = true;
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
            if (call != muted) {
                muted = call;
                vibrate(!call);
            }
            holdVolume();
            boolean playing = lastTouch > 0 && now - lastTouch < PLAYING_MS;
            float ramp = Math.min(1f, 0.2f + 0.8f * (now - since) / RAMP_MS);
            setGain(muted ? 0f : playing ? 0.18f : ramp);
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

    // Ninguém abaixa o volume no meio do toque
    private void holdVolume() {
        if (audio == null) return;
        try {
            int max = audio.getStreamMaxVolume(AudioManager.STREAM_ALARM);
            int want = Math.max(1, Math.round(max * Wake.clamp(Wake.config(this).optInt("volume", 90), 50, 100) / 100f));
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
        vibrate(false);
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
