package br.com.toba.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.Rect;
import android.graphics.Shader;
import android.view.View;

import java.util.Random;

/**
 * v2.82 (APK 4.3): 🌲 fundo do Toba Launcher, a floresta que muda com a hora. Desenha UMA vez
 * num bitmap de meia resolução e só refaz quando troca a luz ou o tamanho: sem animação, sem bateria.
 */
final class HomeScene extends View {
    static final int DAWN = 0, DAY = 1, DUSK = 2, NIGHT = 3;
    // céu em cima, céu embaixo, brilho, astro, morro do fundo, do meio, da frente
    private static final int[][] PAL = {
            {0xFF1B2A4A, 0xFFB56B5A, 0x88FFC48A, 0xFFFFD9A8, 0xFF6B4A5A, 0xFF3D2F47, 0xFF161628},
            {0xFF06232B, 0xFF2F8270, 0x99C9C79A, 0xFFDDD3A2, 0xFF2A7364, 0xFF17504C, 0xFF06262A},
            {0xFF1A1638, 0xFFA8503F, 0x88FF9A5A, 0xFFFFB877, 0xFF6A3348, 0xFF3A1F3D, 0xFF130D22},
            {0xFF04040C, 0xFF16142C, 0x668F8BA8, 0xFF9C97B0, 0xFF131126, 0xFF0C0B1A, 0xFF050509},
    };
    // v2.86 (APK 4.4): outras cores da mesma cena. A de cima é a "floresta"
    private static final int[][] AURORA = {
            {0xFF231A4A, 0xFFB0628F, 0x88FFB0D0, 0xFFFFD6E6, 0xFF6A4576, 0xFF3F2C5C, 0xFF171230},
            {0xFF120B33, 0xFF6A4BB0, 0x88C9A8F0, 0xFFE4D3FA, 0xFF553C96, 0xFF33256A, 0xFF120C2E},
            {0xFF1B0F38, 0xFFA2437E, 0x88FF8FC0, 0xFFFFC0DA, 0xFF662F6C, 0xFF3A1D4C, 0xFF130A24},
            {0xFF05030E, 0xFF1C1238, 0x66A48BC8, 0xFFA99BC4, 0xFF17102E, 0xFF0E0A1E, 0xFF06040C},
    };
    private static final int[][] OCEANO = {
            {0xFF16305A, 0xFFC48A78, 0x88FFD0A0, 0xFFFFE2BE, 0xFF4A6686, 0xFF294664, 0xFF0D1C30},
            {0xFF062040, 0xFF2F86B0, 0x88A8DCF0, 0xFFD8F0F8, 0xFF23698E, 0xFF14466A, 0xFF061C33},
            {0xFF141C48, 0xFFA8607A, 0x88FFB08A, 0xFFFFCCA8, 0xFF45477A, 0xFF252B56, 0xFF0B1028},
            {0xFF02060E, 0xFF0C1C34, 0x668BA2B8, 0xFF97A8B8, 0xFF0B182C, 0xFF07101E, 0xFF03060B},
    };
    private static final int[][] BRASA = {
            {0xFF33203C, 0xFFD07A50, 0x99FFD08A, 0xFFFFE2B0, 0xFF7E4A48, 0xFF4A2B34, 0xFF1C1018},
            {0xFF3A1A14, 0xFFC0703A, 0x99FFD79A, 0xFFFFE6BE, 0xFF8E4A2A, 0xFF56291E, 0xFF20100D},
            {0xFF2A0F1E, 0xFFC2452E, 0x99FF9A4A, 0xFFFFBE7A, 0xFF7A2A2A, 0xFF44181F, 0xFF180810},
            {0xFF080304, 0xFF2A1212, 0x66B08A78, 0xFFB49A8C, 0xFF1F0E0F, 0xFF130809, 0xFF080304},
    };
    private int light = -1;
    private String pal = "";
    private boolean mine; // papel de parede da pessoa atrás: aqui só o véu escuro
    private Bitmap cache;
    private final Paint paint = new Paint(Paint.FILTER_BITMAP_FLAG);
    private final Rect dst = new Rect();

    HomeScene(Context c) {
        super(c);
    }

    static int lightAt(int hour, boolean night) {
        if (night || hour < 5 || hour >= 20) return NIGHT;
        return hour < 8 ? DAWN : hour < 17 ? DAY : DUSK;
    }

    static int[] palette(String pal, int light) {
        int[][] all = pal.equals("aurora") ? AURORA : pal.equals("oceano") ? OCEANO : pal.equals("brasa") ? BRASA : PAL;
        return all[Math.max(0, light)];
    }

    void setLight(int next, String nextPal, boolean nextMine) {
        if (next == light && nextPal.equals(pal) && nextMine == mine) return;
        light = next;
        pal = nextPal;
        mine = nextMine;
        cache = null;
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        if (getWidth() == 0 || getHeight() == 0) return;
        if (mine) {
            canvas.drawColor(light == NIGHT ? 0xB8000006 : 0x66000000);
            return;
        }
        int w = Math.max(1, getWidth() / 2), h = Math.max(1, getHeight() / 2);
        if (cache == null || cache.getWidth() != w || cache.getHeight() != h) cache = paint(w, h, palette(pal, light));
        dst.set(0, 0, getWidth(), getHeight());
        canvas.drawBitmap(cache, null, dst, paint);
    }

    static Bitmap paint(int w, int h, int[] pal) {
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.DITHER_FLAG);
        p.setShader(new LinearGradient(0, 0, 0, h * 0.72f, pal[0], pal[1], Shader.TileMode.CLAMP));
        c.drawRect(0, 0, w, h, p);
        float sx = w * 0.825f, sy = h * 0.14f;
        p.setShader(new RadialGradient(sx, sy, w * 0.8f, pal[2], pal[2] & 0xFFFFFF, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, w, h, p);
        p.setShader(null);
        p.setColor(pal[3]);
        c.drawCircle(sx, sy, w * 0.067f, p);
        Random r = new Random(7);
        p.setColor(pal[3] & 0xFFFFFF | 0x66000000);
        for (int i = 0; i < 34; i++) c.drawCircle(r.nextFloat() * w, h * (0.4f + r.nextFloat() * 0.55f), w * (0.0015f + r.nextFloat() * 0.003f), p);
        layer(c, p, r, w, h, 0.62f, 0.12f, 15, pal[4]);
        layer(c, p, r, w, h, 0.73f, 0.15f, 11, pal[5]);
        layer(c, p, r, w, h, 0.85f, 0.19f, 9, pal[6]);
        return b;
    }

    // Um morro ondulado com pinheiros em cima
    private static void layer(Canvas c, Paint p, Random r, int w, int h, float base, float tall, int trees, int color) {
        p.setColor(color);
        float phase = r.nextFloat() * 6f, amp = h * 0.012f;
        Path hill = new Path();
        hill.moveTo(0, h);
        for (int x = 0; x <= w; x += Math.max(1, w / 40)) hill.lineTo(x, h * base + (float) Math.sin(phase + x * 5f / w) * amp);
        hill.lineTo(w, h * base);
        hill.lineTo(w, h);
        hill.close();
        c.drawPath(hill, p);
        Path tree = new Path();
        for (int i = 0; i < trees; i++) {
            float x = w * (i + 0.2f + r.nextFloat() * 0.6f) / trees;
            float th = h * tall * (0.55f + r.nextFloat() * 0.45f), tw = th * 0.34f;
            float bottom = h * base + (float) Math.sin(phase + x * 5f / w) * amp + h * 0.006f;
            tree.reset();
            for (int k = 0; k < 5; k++) {
                float top = bottom - th + th * k * 0.17f, low = top + th * 0.32f, half = tw * (0.2f + k * 0.075f);
                tree.moveTo(x, top);
                tree.lineTo(x - half, low);
                tree.lineTo(x + half, low);
                tree.close();
            }
            c.drawPath(tree, p);
        }
    }
}
