package br.com.toba.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

/** 📷 Escolher o código que cala o despertador (abre pela página do Despertador). */
public class WakeCodeActivity extends Activity {
    private WakeScanner scanner;
    private TextView note;
    private Button main;
    private String seen = "";

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(0xFF0D1117);
        getWindow().setNavigationBarColor(0xFF0D1117);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xFF0D1117);
        root.setPadding(dp(20), dp(28), dp(20), dp(20));
        setContentView(root);
        text(root, "📷 Teu código", 24, WakeGame.color("codigo"));
        note = text(root, "Escolhe um longe da cama.\nPasta de dente e pacote de café servem.", 16, 0xFFC9D1D9);
        scanner = new WakeScanner(this, this::read, () -> note.setText("A câmera não abriu. Fecha outro app que esteja usando ela."));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, 0, 1);
        p.setMargins(0, dp(16), 0, dp(12));
        root.addView(scanner, p);
        main = WakeGame.button(this, "Aponta pro código", WakeGame.GRAY, 18);
        main.setEnabled(false);
        root.addView(main, new LinearLayout.LayoutParams(-1, dp(60)));
        Button back = WakeGame.button(this, "Voltar", WakeGame.GRAY, 16);
        back.setOnClickListener(v -> finish());
        LinearLayout.LayoutParams q = new LinearLayout.LayoutParams(-1, dp(52));
        q.topMargin = dp(8);
        root.addView(back, q);
        if (!Wake.canCamera(this)) requestPermissions(new String[] {Manifest.permission.CAMERA}, 1);
    }

    private TextView text(LinearLayout root, String s, int sp, int color) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        if (sp > 20) t.setTypeface(Typeface.DEFAULT_BOLD);
        root.addView(t, new LinearLayout.LayoutParams(-1, -2));
        return t;
    }

    // Leu: mostra e espera a pessoa confirmar (pode ter pegado o código do lado)
    void read(String code) {
        if (code.equals(seen)) return;
        seen = code;
        note.setText("Achei: " + (code.length() > 40 ? code.substring(0, 40) + "…" : code));
        main.setText("Usar esse 👊");
        main.setBackground(WakeGame.box(this, WakeGame.GREEN));
        main.setEnabled(true);
        main.setOnClickListener(v -> {
            Wake.saveCode(this, seen);
            Toast.makeText(this, "Código guardado", Toast.LENGTH_SHORT).show();
            finish();
        });
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) return; // o onResume liga a câmera
        note.setText("Sem a câmera não dá pra ler o código.");
        main.setText("Liberar a câmera");
        main.setTextColor(Color.WHITE);
        main.setBackground(WakeGame.box(this, WakeGame.GREEN));
        main.setEnabled(true);
        main.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))));
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (Wake.canCamera(this)) {
            if (seen.isEmpty()) {
                note.setText("Escolhe um longe da cama.\nPasta de dente e pacote de café servem.");
                main.setText("Aponta pro código");
                main.setBackground(WakeGame.box(this, WakeGame.GRAY));
                main.setEnabled(false);
            }
            scanner.start();
        }
    }

    @Override
    protected void onPause() {
        scanner.stop();
        super.onPause();
    }

    private int dp(float v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
