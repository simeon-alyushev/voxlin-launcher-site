package net.kdt.pojavlaunch.prefs;

/** Voxlin performance presets (Lite / Balanced / Quality) — pure arithmetic, no Android classes, unit-tested on a JVM.
 *  Same idea as the desktop launcher's Lite mode: pick RAM and render resolution from what the phone actually has. */
public final class VoxlinPresets {
    private VoxlinPresets() {}
    public static final String LITE = "lite", BALANCED = "balanced", QUALITY = "quality", CUSTOM = "custom";
    public static final int MIN_MB = 256, STEP_MB = 8; // = memory_seekbar_min / memory_seekbar_increment

    /** Game RAM in MB for a phone with totalMb of RAM. Never more than half of the phone: Android needs the rest. */
    public static int ramMb(String preset, int totalMb) {
        double share; int cap;
        switch (preset) {
            case LITE: share = 0.30; cap = 1536; break;
            case QUALITY: share = 0.55; cap = 4096; break;
            default: share = 0.42; cap = 3072; break;
        }
        int mb = (int) Math.min(totalMb * share, cap);
        mb = Math.min(mb, totalMb / 2);
        mb = (mb / STEP_MB) * STEP_MB;
        return Math.max(MIN_MB, mb);
    }

    /** Render scale in percent (the "resolutionRatio" preference). */
    public static int resolutionPercent(String preset) {
        switch (preset) { case LITE: return 50; case QUALITY: return 100; default: return 75; }
    }

    /** Sustained performance mode keeps clocks stable: on for Lite (saves battery/heat) and Balanced. */
    public static boolean sustained(String preset) { return !QUALITY.equals(preset); }
}
