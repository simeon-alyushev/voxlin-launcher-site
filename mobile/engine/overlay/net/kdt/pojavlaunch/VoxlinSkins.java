package net.kdt.pojavlaunch;

import android.app.AlertDialog;
import android.content.Context;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;

import net.kdt.pojavlaunch.value.MinecraftAccount;
import voxlin.mobile.SkinApi;

/** Skins & capes for Microsoft accounts: choose a PNG, set classic/slim, reset the skin, pick or remove a cape.
 *  Validation and parsing live in voxlin.mobile.SkinApi (unit-tested); this class only does the dialogs and the HTTP calls. */
public final class VoxlinSkins {
    private VoxlinSkins() {}
    private static final Handler UI = new Handler(Looper.getMainLooper());

    private static String[] call(String method, String path, String contentType, byte[] body, String token) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(SkinApi.PROFILE + path).openConnection();
        c.setRequestMethod(method); c.setConnectTimeout(15000); c.setReadTimeout(30000);
        c.setRequestProperty("Authorization", "Bearer " + token); c.setRequestProperty("Accept", "application/json");
        if (body != null) { c.setDoOutput(true); c.setRequestProperty("Content-Type", contentType); try (OutputStream o = c.getOutputStream()) { o.write(body); } }
        int code = c.getResponseCode();
        InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream();
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        if (in != null) { byte[] b = new byte[8192]; int n; while ((n = in.read(b)) > 0 && bo.size() < 1 << 20) bo.write(b, 0, n); in.close(); }
        return new String[] { String.valueOf(code), bo.toString("UTF-8") };
    }

    private interface Job { String run(String token) throws Exception; }
    private static void bg(Context ctx, Job job, Runnable after) {
        MinecraftAccount a = PojavProfile.getCurrentProfileContent(ctx, null);
        final String token = a == null ? "0" : a.accessToken;
        new Thread(() -> {
            String msg;
            try { msg = job.run(token); } catch (SkinApi.SkinException e) { msg = text(e.key); } catch (Exception e) { msg = "Network error: " + e.getMessage(); }
            final String m = msg;
            UI.post(() -> { if (m != null) Toast.makeText(ctx, m, Toast.LENGTH_LONG).show(); if (after != null) after.run(); });
        }, "voxlin-skins").start();
    }

    private static String text(String key) {
        String[] k = key.split("\\|");
        switch (k[0]) {
            case "skinNotPng": return "This file is not a PNG image.";
            case "skinSize": return "The skin file is " + (k.length > 1 ? k[1] : "?") + " KB; Mojang accepts up to 24 KB.";
            case "skinDim": return "The skin must be 64x64 or 64x32 pixels (this one is " + (k.length > 2 ? k[1] + "x" + k[2] : "another size") + ").";
            default: return "Invalid request.";
        }
    }
    private static String httpError(String[] r) {
        int c = Integer.parseInt(r[0]);
        if (c == 401 || c == 403) return "Session expired. Log out and log in with Microsoft again.";
        return c >= 200 && c < 300 ? null : "Mojang answered HTTP " + c;
    }

    /** Entry point from Settings. */
    public static void open(Context ctx) {
        MinecraftAccount a = PojavProfile.getCurrentProfileContent(ctx, null);
        if (a == null || !a.isMicrosoft || a.isLocal()) { new AlertDialog.Builder(ctx).setTitle("Skins and capes").setMessage("Skins and capes are available for Microsoft accounts. Log in with a Microsoft account first (offline accounts have no Mojang profile).").setPositiveButton(android.R.string.ok, null).show(); return; }
        final SkinApi.Profile[] holder = new SkinApi.Profile[1];
        bg(ctx, token -> { String[] r = call("GET", "", null, null, token); String e = httpError(r); if (e != null) return e; holder[0] = SkinApi.parseProfile(r[1]); return null; }, () -> { if (holder[0] != null) menu(ctx, holder[0]); });
    }

    private static void menu(Context ctx, SkinApi.Profile p) {
        List<String> items = new ArrayList<>();
        items.add("Change skin (choose a PNG file)...");
        items.add("Reset skin to default");
        for (SkinApi.Cape c : p.capes) items.add((c.active ? "[x] " : "[ ] ") + "Cape: " + c.alias);
        items.add("Take the cape off");
        new AlertDialog.Builder(ctx).setTitle("Skins and capes - " + p.name + (p.slim ? " (slim)" : " (classic)"))
            .setItems(items.toArray(new String[0]), (d, which) -> {
                if (which == 0) { net.kdt.pojavlaunch.prefs.screens.LauncherPreferenceFragment.pickSkin(); return; }
                if (which == 1) { bg(ctx, t -> httpError(call("DELETE", "/skins/active", null, null, t)) , () -> open(ctx)); return; }
                if (which == items.size() - 1) { bg(ctx, t -> httpError(call("DELETE", "/capes/active", null, null, t)), () -> open(ctx)); return; }
                SkinApi.Cape c = p.capes.get(which - 2);
                bg(ctx, t -> httpError(call("PUT", "/capes/active", "application/json", SkinApi.capeBody(c.id).getBytes("UTF-8"), t)), () -> open(ctx));
            }).setNegativeButton(android.R.string.cancel, null).show();
    }

    /** Called with the file the user picked. */
    public static void onSkinPicked(Context ctx, Uri uri) {
        if (uri == null) return;
        final byte[] png;
        try (InputStream in = ctx.getContentResolver().openInputStream(uri)) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int n;
            while (in != null && (n = in.read(b)) > 0 && bo.size() <= SkinApi.MAX_SKIN_BYTES + 1) bo.write(b, 0, n);
            png = bo.toByteArray();
        } catch (Exception e) { Toast.makeText(ctx, "Could not read the file.", Toast.LENGTH_LONG).show(); return; }
        try { SkinApi.checkPng(png); } catch (SkinApi.SkinException e) { Toast.makeText(ctx, text(e.key), Toast.LENGTH_LONG).show(); return; }
        new AlertDialog.Builder(ctx).setTitle("Skin model").setItems(new String[] { "Classic (Steve, 4 px arms)", "Slim (Alex, 3 px arms)" }, (d, which) ->
            bg(ctx, t -> { String[] r = call("POST", "/skins", "multipart/form-data; boundary=VoxlinBnd", SkinApi.uploadBody(png, which == 1, "VoxlinBnd"), t); String e = httpError(r); return e != null ? e : "Skin changed"; }, () -> open(ctx)))
            .setNegativeButton(android.R.string.cancel, null).show();
    }
}
