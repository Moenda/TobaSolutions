package br.com.toba.app;

import android.content.ComponentName;
import android.content.Context;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.Handler;
import android.os.SystemClock;

import java.util.List;

/**
 * v2.86 (APK 4.4): 🎵 o que está tocando, pra tela inicial. Usa o acesso às notificações que o Toba
 * já tem (PurchaseListener); sem ele fica quieto. Nada é guardado.
 */
final class LauncherMedia {
    private static final long PAUSED_MS = 10 * 60000L; // pausado há mais que isso: some da tela
    private final Context context;
    private final Handler handler;
    private final Runnable changed;
    private MediaController now;
    private String last = "";

    LauncherMedia(Context context, Handler handler, Runnable changed) {
        this.context = context;
        this.handler = handler;
        this.changed = changed;
    }

    private final MediaSessionManager.OnActiveSessionsChangedListener sessions = this::pick;

    private final MediaController.Callback callback = new MediaController.Callback() {
        @Override
        public void onPlaybackStateChanged(PlaybackState s) {
            tell();
        }

        @Override
        public void onMetadataChanged(MediaMetadata m) {
            tell();
        }

        @Override
        public void onSessionDestroyed() {
            pick(null);
        }
    };

    void start() {
        try {
            MediaSessionManager m = context.getSystemService(MediaSessionManager.class);
            ComponentName me = new ComponentName(context, PurchaseListener.class);
            m.addOnActiveSessionsChangedListener(sessions, me, handler);
            pick(m.getActiveSessions(me));
        } catch (Exception e) {
            now = null; // sem acesso às notificações
        }
    }

    void stop() {
        try {
            context.getSystemService(MediaSessionManager.class).removeOnActiveSessionsChangedListener(sessions);
        } catch (Exception ignored) {
            // nem chegou a ligar
        }
        if (now != null) now.unregisterCallback(callback);
        now = null;
        last = "";
    }

    private void pick(List<MediaController> list) {
        MediaController best = null;
        if (list != null) for (MediaController c : list) {
            if (playing(c)) {
                best = c;
                break;
            }
            if (best == null && fresh(c)) best = c;
        }
        if (now != null) now.unregisterCallback(callback);
        now = best;
        if (now != null) now.registerCallback(callback, handler);
        tell();
    }

    private void tell() {
        String s = title() + playing();
        if (s.equals(last)) return;
        last = s;
        changed.run();
    }

    private static boolean playing(MediaController c) {
        PlaybackState s = c.getPlaybackState();
        return s != null && (s.getState() == PlaybackState.STATE_PLAYING || s.getState() == PlaybackState.STATE_BUFFERING);
    }

    private static boolean fresh(MediaController c) {
        PlaybackState s = c.getPlaybackState();
        return s != null && s.getState() == PlaybackState.STATE_PAUSED && SystemClock.elapsedRealtime() - s.getLastPositionUpdateTime() < PAUSED_MS;
    }

    boolean playing() {
        return now != null && playing(now);
    }

    // "" = nada pra mostrar
    String title() {
        if (now == null || (!playing(now) && !fresh(now))) return "";
        MediaMetadata m = now.getMetadata();
        CharSequence t = m == null ? null : m.getText(MediaMetadata.METADATA_KEY_TITLE);
        CharSequence a = m == null ? null : m.getText(MediaMetadata.METADATA_KEY_ARTIST);
        if (t == null || t.length() == 0) return "";
        return a == null || a.length() == 0 ? t.toString() : t + " · " + a;
    }

    String pkg() {
        return now == null ? "" : now.getPackageName();
    }

    void toggle() {
        if (now == null) return;
        if (playing(now)) now.getTransportControls().pause();
        else now.getTransportControls().play();
    }

    void next() {
        if (now != null) now.getTransportControls().skipToNext();
    }
}
