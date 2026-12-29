package br.com.toba.app;

import android.content.Context;
import android.graphics.SurfaceTexture;
import android.hardware.Camera;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.util.Log;
import android.view.TextureView;
import android.widget.FrameLayout;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.BinaryBitmap;
import com.google.zxing.DecodeHintType;
import com.google.zxing.MultiFormatReader;
import com.google.zxing.PlanarYUVLuminanceSource;
import com.google.zxing.ReaderException;
import com.google.zxing.common.HybridBinarizer;

import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * 📷 Leitor de código de barras / QR do despertador. Tudo no aparelho (ZXing), sem internet e por cima
 * do bloqueio. Usa a câmera antiga do Android de propósito: é simples e abre em qualquer celular.
 */
@SuppressWarnings("deprecation")
final class WakeScanner extends FrameLayout implements TextureView.SurfaceTextureListener {
    interface Reader {
        void read(String code);
    }

    private final TextureView view;
    private final Reader out;
    private final Runnable broken;
    private final Handler main = new Handler(Looper.getMainLooper());
    private HandlerThread thread;
    private Handler worker;
    private Camera camera;
    private boolean wanted = false;
    private float ratio = 4f / 3f; // altura / largura, em pé

    WakeScanner(Context c, Reader out, Runnable broken) {
        super(c);
        this.out = out;
        this.broken = broken;
        view = new TextureView(c);
        view.setSurfaceTextureListener(this);
        addView(view);
        setBackground(WakeGame.box(c, 0xFF161B22));
        setClipToOutline(true);
    }

    // Preenche a moldura sem esticar a imagem (o que sobra fica cortado)
    @Override
    protected void onLayout(boolean changed, int l, int t, int r, int b) {
        int w = r - l, h = b - t;
        int vw = Math.max(w, Math.round(h / ratio)), vh = Math.round(vw * ratio);
        view.layout((w - vw) / 2, (h - vh) / 2, (w + vw) / 2, (h + vh) / 2);
    }

    void start() {
        wanted = true;
        if (camera != null) return;
        WakeService.scanning = true;
        if (view.isAvailable()) open(view.getSurfaceTexture());
    }

    void stop() {
        wanted = false;
        if (camera != null) {
            try {
                camera.setOneShotPreviewCallback(null);
                camera.stopPreview();
            } catch (RuntimeException e) {
                Log.w(Wake.TAG, "câmera", e);
            }
            camera.release();
            camera = null;
        }
        if (thread != null) thread.quitSafely();
        thread = null;
        WakeService.scanning = false;
    }

    private void open(SurfaceTexture st) {
        try {
            int id = 0;
            Camera.CameraInfo info = new Camera.CameraInfo();
            for (int i = 0; i < Camera.getNumberOfCameras(); i++) {
                Camera.getCameraInfo(i, info);
                if (info.facing == Camera.CameraInfo.CAMERA_FACING_BACK) {
                    id = i;
                    break;
                }
            }
            camera = Camera.open(id);
            Camera.getCameraInfo(id, info);
            Camera.Parameters p = camera.getParameters();
            Camera.Size best = null;
            for (Camera.Size s : p.getSupportedPreviewSizes()) {
                if (best == null || Math.abs(s.width - 1280) + Math.abs(s.height - 720) < Math.abs(best.width - 1280) + Math.abs(best.height - 720)) best = s;
            }
            if (best != null) {
                p.setPreviewSize(best.width, best.height);
                ratio = best.width / (float) best.height;
            }
            List<String> focus = p.getSupportedFocusModes();
            if (focus != null && focus.contains(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE)) p.setFocusMode(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE);
            else if (focus != null && focus.contains(Camera.Parameters.FOCUS_MODE_AUTO)) p.setFocusMode(Camera.Parameters.FOCUS_MODE_AUTO);
            camera.setParameters(p);
            camera.setDisplayOrientation(info.orientation % 360); // a tela é sempre em pé
            camera.setPreviewTexture(st);
            camera.startPreview();
            requestLayout();
            thread = new HandlerThread("toba-codigo");
            thread.start();
            worker = new Handler(thread.getLooper());
            next();
        } catch (Exception e) {
            Log.w(Wake.TAG, "câmera", e);
            stop();
            main.post(broken);
        }
    }

    private void next() {
        if (camera == null) return;
        camera.setOneShotPreviewCallback((data, cam) -> {
            Handler w = worker;
            if (camera == null || data == null || w == null) return;
            Camera.Size s = cam.getParameters().getPreviewSize();
            w.post(() -> {
                String code = decode(data, s.width, s.height);
                main.post(() -> {
                    if (!wanted) return;
                    if (code != null) out.read(code);
                    if (wanted) next();
                });
            });
        });
    }

    void toggleLight() {
        if (camera == null) return;
        try {
            Camera.Parameters p = camera.getParameters();
            p.setFlashMode(Camera.Parameters.FLASH_MODE_TORCH.equals(p.getFlashMode()) ? Camera.Parameters.FLASH_MODE_OFF : Camera.Parameters.FLASH_MODE_TORCH);
            camera.setParameters(p);
        } catch (RuntimeException e) {
            Log.w(Wake.TAG, "luz", e);
        }
    }

    /* ---------------- Ler ---------------- */

    // Deitado e em pé: código de barras só é lido na horizontal
    static String decode(byte[] y, int w, int h) {
        String code = read(y, w, h);
        if (code != null) return code;
        byte[] turned = new byte[w * h];
        for (int row = 0; row < h; row++) for (int col = 0; col < w; col++) turned[col * h + h - 1 - row] = y[row * w + col];
        return read(turned, h, w);
    }

    private static String read(byte[] y, int w, int h) {
        Map<DecodeHintType, Object> hints = new EnumMap<>(DecodeHintType.class);
        hints.put(DecodeHintType.TRY_HARDER, true);
        hints.put(DecodeHintType.POSSIBLE_FORMATS, Arrays.asList(BarcodeFormat.QR_CODE, BarcodeFormat.EAN_13, BarcodeFormat.EAN_8,
                BarcodeFormat.UPC_A, BarcodeFormat.CODE_128, BarcodeFormat.DATA_MATRIX));
        try {
            String t = new MultiFormatReader().decode(new BinaryBitmap(new HybridBinarizer(
                    new PlanarYUVLuminanceSource(y, w, h, 0, 0, w, h, false))), hints).getText();
            // o mesmo produto pode sair com ou sem o zero da frente (EAN-13 x UPC-A)
            return t == null || t.isEmpty() ? null : t.matches("0\\d{12}") ? t.substring(1) : t;
        } catch (ReaderException e) {
            return null;
        }
    }

    @Override
    public void onSurfaceTextureAvailable(SurfaceTexture st, int w, int h) {
        if (wanted && camera == null) open(st);
    }

    @Override
    public void onSurfaceTextureSizeChanged(SurfaceTexture st, int w, int h) {
    }

    @Override
    public boolean onSurfaceTextureDestroyed(SurfaceTexture st) {
        return true;
    }

    @Override
    public void onSurfaceTextureUpdated(SurfaceTexture st) {
    }
}
