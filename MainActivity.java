package at.gjevat1.findemeinandroid;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.graphics.Color;
import android.graphics.Typeface;
import android.util.TypedValue;
import android.widget.Toast;

import java.util.UUID;

public class MainActivity extends Activity {
    private static final int LOCATION_PERMISSION_REQUEST = 201;
    private TextView permissionStatus;
    private String deviceId;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        SharedPreferences prefs = getSharedPreferences("device_identity", MODE_PRIVATE);
        deviceId = prefs.getString("device_id", null);
        if (deviceId == null) {
            deviceId = UUID.randomUUID().toString();
            prefs.edit().putString("device_id", deviceId).apply();
        }

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(24), dp(36), dp(24), dp(24));
        root.setBackgroundColor(Color.rgb(243, 246, 250));

        TextView title = new TextView(this);
        title.setText("Finde mein Android");
        title.setTextColor(Color.rgb(20, 36, 58));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 27);
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        root.addView(title);

        TextView version = new TextView(this);
        version.setText("ANDROID-BEGLEIT-APP · V004");
        version.setTextColor(Color.rgb(39, 104, 216));
        version.setTextSize(12);
        version.setPadding(0, dp(7), 0, dp(24));
        root.addView(version);

        addHeading(root, "Dieses Gerät");
        TextView identity = new TextView(this);
        identity.setText("Eigene Gerätekennung:\n" + deviceId);
        identity.setTextColor(Color.rgb(54, 69, 88));
        identity.setTextSize(13);
        identity.setPadding(dp(14), dp(14), dp(14), dp(14));
        identity.setBackgroundColor(Color.WHITE);
        root.addView(identity);

        Button copyButton = new Button(this);
        copyButton.setText("Gerätekennung kopieren");
        copyButton.setOnClickListener(v -> {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null) {
                cm.setPrimaryClip(ClipData.newPlainText("Gerätekennung", deviceId));
                Toast.makeText(this, "Gerätekennung kopiert", Toast.LENGTH_SHORT).show();
            }
        });
        root.addView(copyButton);

        TextView idHint = new TextView(this);
        idHint.setText("Diese Kennung trägst du im Dashboard beim Hinzufügen des Geräts ein.");
        idHint.setTextColor(Color.rgb(105, 119, 138));
        idHint.setTextSize(12);
        idHint.setPadding(0, dp(8), 0, 0);
        root.addView(idHint);

        addHeading(root, "Verbindungsstatus");
        TextView connection = new TextView(this);
        connection.setText("Noch nicht mit dem Dashboard verbunden");
        connection.setTextColor(Color.rgb(140, 95, 25));
        connection.setTextSize(14);
        connection.setPadding(0, 0, 0, dp(12));
        root.addView(connection);

        addHeading(root, "Standortfreigabe");
        permissionStatus = new TextView(this);
        permissionStatus.setTextColor(Color.rgb(54, 69, 88));
        permissionStatus.setTextSize(14);
        permissionStatus.setPadding(0, 0, 0, dp(12));
        root.addView(permissionStatus);

        Button permissionButton = new Button(this);
        permissionButton.setText("Standortberechtigung freigeben");
        permissionButton.setOnClickListener(v -> requestLocationPermission());
        root.addView(permissionButton);

        TextView note = new TextView(this);
        note.setText("Hinweis: V004 erstellt zunächst die Gerätekennung und fragt die Standortberechtigung nur auf deinen Tastendruck ab. Es wird noch kein Standort übertragen oder im Hintergrund erfasst.");
        note.setTextColor(Color.rgb(105, 119, 138));
        note.setTextSize(12);
        note.setPadding(0, dp(22), 0, 0);
        root.addView(note);

        setContentView(root);
        updatePermissionStatus();
    }

    private void addHeading(LinearLayout root, String text) {
        TextView heading = new TextView(this);
        heading.setText(text);
        heading.setTextColor(Color.rgb(20, 36, 58));
        heading.setTextSize(17);
        heading.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        heading.setPadding(0, dp(22), 0, dp(9));
        root.addView(heading);
    }

    private void requestLocationPermission() {
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
            updatePermissionStatus();
            return;
        }
        requestPermissions(new String[] {
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION
        }, LOCATION_PERMISSION_REQUEST);
    }

    private void updatePermissionStatus() {
        boolean fine = checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean coarse = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        if (fine) {
            permissionStatus.setText("Standortberechtigung: erlaubt (genauer Standort)");
        } else if (coarse) {
            permissionStatus.setText("Standortberechtigung: erlaubt (ungefährer Standort)");
        } else {
            permissionStatus.setText("Standortberechtigung: noch nicht erteilt");
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == LOCATION_PERMISSION_REQUEST) {
            updatePermissionStatus();
        }
    }

    private int dp(int value) {
        return (int) (value * getResources().getDisplayMetrics().density + 0.5f);
    }
}
