#!/usr/bin/env python3
"""Applies the Voxlin identity to a checkout of Amethyst-Android (LGPL-3.0). Usage: rebrand.py <engine-dir> <voxlin-icon.png>
Everything is a plain text/asset substitution that is published here (LGPL: modifications must be available).
It fails loudly if an expected anchor is missing, so an upstream change never produces a half-branded build."""
import re, sys, pathlib, shutil
from PIL import Image

root = pathlib.Path(sys.argv[1]); icon = pathlib.Path(sys.argv[2])
app = root / "app_pojavlauncher"; res = app / "src/main/res"

def sub(path, pattern, repl, count=None, flags=0):
    t = path.read_text(encoding="utf-8"); n, k = re.subn(pattern, repl, t, flags=flags)
    if k == 0 or (count is not None and k != count): sys.exit(f"rebrand: anchor not found/changed ({k} hits) in {path}: {pattern}")
    path.write_text(n, encoding="utf-8")

# 1. package id and authorities (so it installs next to Amethyst/Pojav) — all references live in build.gradle only
sub(app / "build.gradle", r"org\.angelauramc\.amethyst", "app.voxlin.mobile")
# 2. visible name
sub(app / "build.gradle", r'"Amethyst \(Debug\)"', '"Voxlin Mobile (Debug)"', 2)
sub(res / "values/strings.xml", r'(name="app_name" translatable="false">)Amethyst<', r"\1Voxlin Mobile<", 1)
sub(res / "values/strings.xml", r'(name="app_short_name" translatable="false">)Amethyst<', r"\1Voxlin<", 1)
# 3. colours from the desktop launcher (voxlin.css): --bg #040208, card, accent purple
c = res / "values/colors.xml"
sub(c, r'(name="minebutton_color">)#[0-9a-fA-F]{6,8}', r"\1#9B5CFF", 1)
sub(c, r'(name="background_app">)#[0-9a-fA-F]{6,8}', r"\1#040208", 1)
sub(c, r'(name="background_overlay">)#[0-9a-fA-F]{6,8}', r"\1#2A1B45", 1)
sub(c, r'(name="background_status_bar">)#[0-9a-fA-F]{6,8}', r"\1#0A0412", 1)
sub(c, r'(name="background_bottom_bar">)#[0-9a-fA-F]{6,8}', r"\1#0A0412", 1)
sub(c, r'(name="secondary_text">)#[0-9a-fA-F]{6,8}', r"\1#A99BC9", 1)
# 4. icon: Voxlin logo on the dark background (adaptive icon foreground keeps the safe zone: logo at 66%)
sizes = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
logo = Image.open(icon).convert("RGBA")
for d, s in sizes.items():
    out = res / f"mipmap-{d}"
    fg = Image.new("RGBA", (s, s), (0, 0, 0, 0)); k = int(s * 0.66); l = logo.resize((k, k), Image.LANCZOS); fg.paste(l, ((s - k) // 2, (s - k) // 2), l)
    bg = Image.new("RGBA", (s, s), (4, 2, 8, 255))
    full = bg.copy(); full.alpha_composite(fg)
    p = int(s * 0.5625)  # legacy launcher icons are 48dp = 108dp * 0.444 ; use the full composite scaled to 48dp-based size
    legacy = full.resize((int(s * 48 / 108),) * 2, Image.LANCZOS)
    for f, im in (("ic_launcher_foreground.webp", fg), ("ic_launcher_background.webp", bg), ("ic_launcher.webp", legacy), ("ic_launcher_round.webp", legacy)):
        if (out / f).exists(): im.save(out / f, "WEBP", lossless=True)
print("rebrand: ok")

# 5. English is ALWAYS the default (never the phone language); the switch in Settings lets the user opt out
java = app / "src/main/java/net/kdt/pojavlaunch"
sub(java / "prefs/LauncherPreferences.java", r'getBoolean\("force_english", false\)', 'getBoolean("force_english", true)', 1)
sub(java / "prefs/LauncherPreferences.java", r"PREF_FORCE_ENGLISH = false;", "PREF_FORCE_ENGLISH = true;", 1)
sub(java / "utils/LocaleUtils.java", r'getBoolean\("force_english", false\)', 'getBoolean("force_english", true)', 1)
sub(res / "xml/pref_main.xml", r'(android:key="force_english")', r'\1\n        android:defaultValue="true"', 1)
sub(res / "values/strings.xml", r'(name="preference_force_english_title">)[^<]*<', r"\1English interface (default)<", 1)
sub(res / "values/strings.xml", r'(name="preference_force_english_description">)[^<]*<', r"\1Voxlin Mobile is in English by default. Turn this off to follow your phone language. Requires a restart.<", 1)
print("rebrand: english default ok")

# 6. Performance preset (Lite / Balanced / Quality) at the top of Settings: real logic in overlay/.../VoxlinPresets.java
ov = pathlib.Path(__file__).parent / "overlay"
shutil.copy(ov / "net/kdt/pojavlaunch/prefs/VoxlinPresets.java", java / "prefs/VoxlinPresets.java")
shutil.copy(ov / "res/values/voxlin_arrays.xml", res / "values/voxlin_arrays.xml")
sub(res / "xml/pref_main.xml", r'(<net\.kdt\.pojavlaunch\.prefs\.BackButtonPreference/>)',
    r'''\1

    <ListPreference
        android:key="voxlin_preset"
        android:title="@string/voxlin_preset_title"
        android:summary="@string/voxlin_preset_summary"
        android:entries="@array/voxlin_preset_entries"
        android:entryValues="@array/voxlin_preset_values"
        android:defaultValue="balanced"
        android:dialogTitle="@string/voxlin_preset_title"
        />''', 1)
frag = java / "prefs/screens/LauncherPreferenceFragment.java"
sub(frag, r"(addPreferencesFromResource\(R\.xml\.pref_main\);)", r"\1\n        setupVoxlinPreset();", 1)
sub(frag, r"(    private void setupNotificationRequestPreference\(\) \{)", """    private void setupVoxlinPreset() {
        androidx.preference.ListPreference lp = (androidx.preference.ListPreference) findPreference("voxlin_preset");
        if (lp == null) return;
        lp.setOnPreferenceChangeListener((pref, value) -> {
            android.content.Context c = requireContext();
            android.app.ActivityManager.MemoryInfo mi = new android.app.ActivityManager.MemoryInfo();
            ((android.app.ActivityManager) c.getSystemService(android.content.Context.ACTIVITY_SERVICE)).getMemoryInfo(mi);
            String preset = String.valueOf(value);
            getPreferenceManager().getSharedPreferences().edit()
                .putInt("allocation", net.kdt.pojavlaunch.prefs.VoxlinPresets.ramMb(preset, (int) (mi.totalMem / (1024 * 1024))))
                .putInt("resolutionRatio", net.kdt.pojavlaunch.prefs.VoxlinPresets.resolutionPercent(preset))
                .putBoolean("sustainedPerformance", net.kdt.pojavlaunch.prefs.VoxlinPresets.sustained(preset))
                .apply();
            LauncherPreferences.loadPreferences(c);
            android.widget.Toast.makeText(c, "Preset applied: " + preset + " (RAM " + net.kdt.pojavlaunch.prefs.VoxlinPresets.ramMb(preset, (int) (mi.totalMem / (1024 * 1024))) + " MB)", android.widget.Toast.LENGTH_LONG).show();
            return true;
        });
    }

\\1""", 1)
print("rebrand: preset ok")

# 7. Auto Fix: after a crash the exit dialog names the mod found in the log and can disable it (reversible)
vm = (java / "../../../voxlin/mobile").resolve(); vm.mkdir(parents=True, exist_ok=True)
shutil.copy(pathlib.Path(__file__).parent.parent / "core/src/voxlin/mobile/CrashBlame.java", vm / "CrashBlame.java")
shutil.copy(ov / "net/kdt/pojavlaunch/VoxlinAutoFix.java", java / "VoxlinAutoFix.java")
NL = "System.lineSeparator()"   # no backslash escapes anywhere in this replacement
dialog = (
    "final voxlin.mobile.CrashBlame.Suspect suspect = code == 0 ? null : VoxlinAutoFix.find();\n"
    "        AlertDialog.Builder b = new AlertDialog.Builder(this)\n"
    "                .setMessage(getString(message,code) + (suspect == null ? \"\" : " + NL + " + " + NL + " + \"Auto Fix: the crash points at the mod \" + suspect.file + (suspect.strong ? \" (strong evidence)\" : \" (weak evidence)\") + \".\" + " + NL + " + \"Error: \" + suspect.error))\n"
    "                .setPositiveButton(R.string.main_share_logs, (dialog, which) -> shareLog(this));\n"
    "        if (suspect != null) b.setNeutralButton(\"Disable \" + suspect.file, (dialog, which) -> android.widget.Toast.makeText(this, VoxlinAutoFix.disable(suspect) ? \"Disabled (renamed to .jar.disabled, nothing deleted)\" : \"Could not disable the mod\", android.widget.Toast.LENGTH_LONG).show());\n"
    "        b")
ex = java / "ExitActivity.java"
sub(ex, r"new AlertDialog\.Builder\(this\)\n\s*\.setMessage\(getString\(message,code\)\)\n\s*\.setPositiveButton\(R\.string\.main_share_logs, \(dialog, which\) -> shareLog\(this\)\)", lambda m: dialog, 1)
print("rebrand: autofix ok")

# 8. Mod store: CurseForge through the Voxlin server (functions/api/cfv1) — the key stays on the server, so CurseForge search works without shipping a key in the APK
sub(java / "modloaders/modpacks/api/CurseforgeApi.java", r'new ApiHandler\("https://api\.curseforge\.com/v1", apiKey\)', 'new ApiHandler("https://voxlin-launcher.pages.dev/api/cfv1")', 1)
print("rebrand: cf proxy ok")

# 9. Skins and capes screen (Microsoft accounts): entry in Settings, file picker, SkinApi (unit-tested) + HTTP in VoxlinSkins
shutil.copy(pathlib.Path(__file__).parent.parent / "core/src/voxlin/mobile/SkinApi.java", vm / "SkinApi.java")
shutil.copy(pathlib.Path(__file__).parent.parent / "core/src/voxlin/mobile/Json.java", vm / "Json.java")
shutil.copy(ov / "net/kdt/pojavlaunch/VoxlinSkins.java", java / "VoxlinSkins.java")
sub(res / "xml/pref_main.xml", r'(\n    <ListPreference\n        android:key="voxlin_preset")', r'''
    <Preference
        android:key="voxlin_skins"
        android:persistent="false"
        android:title="Skins and capes"
        android:summary="Change your skin, switch classic/slim, reset it, pick or remove a cape (Microsoft accounts)."
        />\1''', 1)
sub(frag, r"(public class LauncherPreferenceFragment extends PreferenceFragmentCompat implements SharedPreferences\.OnSharedPreferenceChangeListener \{)", """\\1
    private static LauncherPreferenceFragment sSkinHost;
    private final androidx.activity.result.ActivityResultLauncher<String[]> mSkinPicker = registerForActivityResult(new androidx.activity.result.contract.ActivityResultContracts.OpenDocument(), uri -> VoxlinSkins_picked(uri));
    private void VoxlinSkins_picked(android.net.Uri uri) { if (getContext() != null) net.kdt.pojavlaunch.VoxlinSkins.onSkinPicked(requireContext(), uri); }
    public static void pickSkin() { if (sSkinHost != null) sSkinHost.mSkinPicker.launch(new String[] { "image/png" }); }
""", 1)
sub(frag, r"(        if \(lp == null\) return;)", """\\1
        sSkinHost = this;
        Preference skins = findPreference("voxlin_skins");
        if (skins != null) skins.setOnPreferenceClickListener(pr -> { net.kdt.pojavlaunch.VoxlinSkins.open(requireContext()); return true; });""", 1)
print("rebrand: skins ok")

# 10. Touch controls: three Bedrock-style layouts generated from the engine's default.json (controls.py), chosen in Settings
sys.path.insert(0, str(pathlib.Path(__file__).parent)); import controls
print("rebrand: controls", controls.dump(app / "src/main/assets/default.json", str(app / "src/main/assets")))
shutil.copy(ov / "net/kdt/pojavlaunch/VoxlinControls.java", java / "VoxlinControls.java")
sub(res / "xml/pref_main.xml", r'(\n    <ListPreference\n        android:key="voxlin_preset")', r'''
    <ListPreference
        android:key="voxlin_controls_scheme"
        android:persistent="false"
        android:title="@string/voxlin_controls_title"
        android:summary="@string/voxlin_controls_summary"
        android:entries="@array/voxlin_controls_entries"
        android:entryValues="@array/voxlin_controls_values"
        android:dialogTitle="@string/voxlin_controls_title"
        />\1''', 1)
sub(frag, r"(        sSkinHost = this;)", """\\1
        androidx.preference.ListPreference cs = (androidx.preference.ListPreference) findPreference("voxlin_controls_scheme");
        if (cs != null) cs.setOnPreferenceChangeListener((pr, v) -> { net.kdt.pojavlaunch.VoxlinControls.apply(requireContext(), String.valueOf(v)); return true; });""", 1)

# 11. Version = the Voxlin release version (same tag as the PC launcher), and a "Check for updates" entry in Settings
import os
ver = os.environ.get("VOXLIN_VERSION", "")
if ver:
    code = int(ver.split(".")[0]) * 10000 + int(ver.split(".")[1]) * 100 + int(ver.split(".")[2])
    sub(app / "build.gradle", r"versionCode 10000000", f"versionCode {code}", 1)
    sub(app / "build.gradle", r"versionName getVersionName\(\)", f'versionName "{ver}"', 1)
for f in ("UpdateCheck.java",): shutil.copy(pathlib.Path(__file__).parent.parent / "core/src/voxlin/mobile" / f, vm / f)
shutil.copy(ov / "net/kdt/pojavlaunch/VoxlinUpdate.java", java / "VoxlinUpdate.java")
sub(res / "xml/pref_main.xml", r'(\n    <ListPreference\n        android:key="voxlin_preset")', r'''
    <Preference
        android:key="voxlin_update"
        android:persistent="false"
        android:title="Check for updates"
        android:summary="Looks for a newer Voxlin Mobile in the latest GitHub release."
        />\1''', 1)
sub(frag, r"(        sSkinHost = this;)", """\\1
        Preference upd = findPreference("voxlin_update");
        if (upd != null) upd.setOnPreferenceClickListener(pr -> { net.kdt.pojavlaunch.VoxlinUpdate.check(requireContext()); return true; });""", 1)
print("rebrand: update ok, version", ver or "(engine default)")

# guard: a bad escape in a replacement once put a \x01 byte into a Java file; never ship control characters
for f in list(java.rglob("*.java")) + list(res.rglob("*.xml")):
    if re.search(rb"[\x00-\x08\x0e-\x1f]", f.read_bytes()): sys.exit(f"rebrand: control character in {f}")
