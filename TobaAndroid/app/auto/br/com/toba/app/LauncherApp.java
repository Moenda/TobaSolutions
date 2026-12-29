package br.com.toba.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.LauncherActivityInfo;
import android.content.pm.LauncherApps;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.drawable.Drawable;
import android.os.UserHandle;
import android.os.UserManager;
import android.provider.MediaStore;
import android.telecom.TelecomManager;
import android.util.LruCache;

import java.util.ArrayList;
import java.util.List;

/** v2.82 (APK 4.3): um app instalado, do jeito que o Toba Launcher mostra e abre. */
final class LauncherApp {
    String key, pkg, name;
    ComponentName component;
    UserHandle user;
    boolean game;
    char letter;
    private LauncherActivityInfo info;
    private static final LruCache<String, Drawable> ICONS = new LruCache<>(120);

    // Todos os perfis (Dual Messenger e pasta de trabalho têm o app repetido em outro usuário)
    static List<LauncherApp> load(Context c) {
        List<LauncherApp> out = new ArrayList<>();
        LauncherApps la = c.getSystemService(LauncherApps.class);
        UserManager um = c.getSystemService(UserManager.class);
        if (la == null || um == null) return out;
        for (UserHandle u : um.getUserProfiles()) {
            try {
                for (LauncherActivityInfo i : la.getActivityList(null, u)) {
                    LauncherApp a = new LauncherApp();
                    a.info = i;
                    a.user = u;
                    a.component = i.getComponentName();
                    a.pkg = a.component.getPackageName();
                    a.key = a.component.flattenToShortString() + "#" + um.getSerialNumberForUser(u);
                    a.name = String.valueOf(i.getLabel());
                    a.letter = LauncherLogic.letter(a.name);
                    a.game = i.getApplicationInfo().category == ApplicationInfo.CATEGORY_GAME;
                    out.add(a);
                }
            } catch (Exception ignored) {
                // perfil trancado: segue com os outros
            }
        }
        sort(out, null);
        return out;
    }

    // use = uso por pacote (null = só alfabética). Dentro da letra, o mais usado primeiro
    static void sort(List<LauncherApp> list, java.util.Map<String, Long> use) {
        list.sort((x, y) -> {
            int l = Character.compare(x.letter == '#' ? '~' : x.letter, y.letter == '#' ? '~' : y.letter);
            if (l == 0 && use != null) l = Long.compare(use.getOrDefault(y.pkg, 0L), use.getOrDefault(x.pkg, 0L));
            return l != 0 ? l : LauncherLogic.fold(x.name).compareTo(LauncherLogic.fold(y.name));
        });
    }

    // Telefone e o próprio Toba nunca têm freio
    boolean free(Context c) {
        return pkg.equals(c.getPackageName()) || pkg.equals(dialer(c));
    }

    static void forgetIcons() {
        ICONS.evictAll();
    }

    Drawable icon() {
        Drawable d = ICONS.get(key);
        if (d == null) {
            try {
                d = info.getBadgedIcon(0);
            } catch (Exception e) {
                return null;
            }
            if (d != null) ICONS.put(key, d);
        }
        // cópia: a mesma figura aparece em tamanhos diferentes na home e na lista
        return d == null || d.getConstantState() == null ? d : d.getConstantState().newDrawable().mutate();
    }

    boolean open(Context c) {
        try {
            c.getSystemService(LauncherApps.class).startMainActivity(component, user, null, null);
            return true;
        } catch (Exception e) {
            try {
                Intent i = c.getPackageManager().getLaunchIntentForPackage(pkg);
                if (i == null) return false;
                c.startActivity(i);
                return true;
            } catch (Exception e2) {
                return false;
            }
        }
    }

    void openInfo(Context c) {
        try {
            c.getSystemService(LauncherApps.class).startAppDetailsActivity(component, user, null, null);
        } catch (Exception ignored) {
            // app acabou de ser desinstalado
        }
    }

    /* ---------------- Primeira vez ---------------- */

    static String dialer(Context c) {
        TelecomManager t = c.getSystemService(TelecomManager.class);
        String p = t == null ? null : t.getDefaultDialerPackage();
        return p == null ? "" : p;
    }

    private static String camera(Context c) {
        ResolveInfo r = c.getPackageManager().resolveActivity(
                new Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA), PackageManager.MATCH_DEFAULT_ONLY);
        return r == null || r.activityInfo == null ? "" : r.activityInfo.packageName;
    }

    // Telefone, WhatsApp, câmera, música e Toba: o que tiver instalado
    static List<String> firstFavs(Context c, List<LauncherApp> apps) {
        String[][] want = {{dialer(c)}, {"com.whatsapp"}, {camera(c)},
                {"com.spotify.music", "com.google.android.apps.youtube.music", "com.sec.android.app.music"}, {c.getPackageName()}};
        List<String> out = new ArrayList<>();
        for (String[] options : want) {
            String hit = null;
            for (String p : options) {
                for (LauncherApp a : apps) if (hit == null && !p.isEmpty() && a.pkg.equals(p)) hit = a.key;
            }
            if (hit != null) out.add(hit);
        }
        return out;
    }
}
