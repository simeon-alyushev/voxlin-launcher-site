package net.kdt.pojavlaunch;

import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

import voxlin.mobile.UpdateCheck;

/** "Check for updates": reads the latest GitHub release (the same one the PC launcher and the site use) and offers the APK. Logic: voxlin.mobile.UpdateCheck (unit-tested). */
public final class VoxlinUpdate {
    private VoxlinUpdate() {}
    static final String LATEST = "https://api.github.com/repos/simeon-alyushev/voxlin-launcher-site/releases/latest";

    public static void check(Context ctx) {
        Toast.makeText(ctx, "Checking for updates...", Toast.LENGTH_SHORT).show();
        new Thread(() -> {
            String err = null; UpdateCheck.Result r = null; String cur = "0";
            try {
                cur = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0).versionName;
                HttpURLConnection c = (HttpURLConnection) new URL(LATEST).openConnection();
                c.setConnectTimeout(15000); c.setReadTimeout(20000); c.setRequestProperty("Accept", "application/vnd.github+json"); c.setRequestProperty("User-Agent", "Voxlin-Mobile");
                if (c.getResponseCode() != 200) throw new Exception("GitHub answered HTTP " + c.getResponseCode());
                ByteArrayOutputStream bo = new ByteArrayOutputStream(); try (InputStream in = c.getInputStream()) { byte[] b = new byte[8192]; int n; while ((n = in.read(b)) > 0 && bo.size() < 2 << 20) bo.write(b, 0, n); }
                r = UpdateCheck.parse(bo.toString("UTF-8"), cur);
            } catch (Exception e) { err = e.getMessage(); }
            final UpdateCheck.Result res = r; final String e = err, current = cur;
            new Handler(Looper.getMainLooper()).post(() -> show(ctx, res, e, current));
        }, "voxlin-update").start();
    }

    private static void show(Context ctx, UpdateCheck.Result r, String err, String cur) {
        AlertDialog.Builder b = new AlertDialog.Builder(ctx).setTitle("Voxlin Mobile " + cur);
        if (r == null) { b.setMessage("Could not check for updates: " + err).setPositiveButton(android.R.string.ok, null).show(); return; }
        if (!r.newer) { b.setMessage("You have the latest version (" + cur + ").").setPositiveButton(android.R.string.ok, null).show(); return; }
        if (r.apkUrl == null) { b.setMessage("Version " + r.latest + " is out, but this release has no Android file yet.").setPositiveButton(android.R.string.ok, null).show(); return; }
        b.setMessage("New version " + r.latest + " is available. Download it and open the file to update (your worlds and settings stay).")
            .setPositiveButton("Download", (d, w) -> ctx.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(r.apkUrl))))
            .setNegativeButton(android.R.string.cancel, null).show();
    }
}
