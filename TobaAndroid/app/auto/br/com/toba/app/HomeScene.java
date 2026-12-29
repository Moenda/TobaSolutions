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
    private int light = -1;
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

    void setLight(int next) {
        if (next == light) return;
        light = next;
        cache = null;
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        if (getWidth() == 0 || getHeight() == 0) return;
        int w = Math.max(1, getWidth() / 2), h = Math.max(1, getHeight() / 2);
        if (cache == null || cache.getWidth() != w || cache.getHeight() != h) cache = paint(w, h, PAL[Math.max(0, light)]);
        dst.set(0, 0, getWidth(), getHeight());
        canvas.drawBitmap(cache, null, dst, paint);
    }

    private Bitmap paint(int w, int h, int[] pal) {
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
