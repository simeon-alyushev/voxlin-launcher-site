import net.kdt.pojavlaunch.prefs.VoxlinPresets;

public class VoxlinPresetsTest {
    static void ok(boolean c, String m) { if (!c) throw new AssertionError(m); }
    public static void main(String[] a) {
        for (int total : new int[] { 2048, 3072, 4096, 6144, 8192, 12288 }) {
            int l = VoxlinPresets.ramMb("lite", total), b = VoxlinPresets.ramMb("balanced", total), q = VoxlinPresets.ramMb("quality", total);
            ok(l <= b && b <= q, "Lite <= Balanced <= Quality on " + total);
            ok(q <= total / 2, "never more than half the phone: " + q + " of " + total);
            ok(l >= 256 && l % 8 == 0 && b % 8 == 0 && q % 8 == 0, "within seekbar min and step");
        }
        ok(VoxlinPresets.ramMb("lite", 8192) == 1536 && VoxlinPresets.ramMb("quality", 12288) == 4096, "caps");
        ok(VoxlinPresets.ramMb("balanced", 4096) == 1720, "balanced on 4 GB = 1720 MB");
        ok(VoxlinPresets.ramMb("lite", 1024) == 304 && VoxlinPresets.ramMb("lite", 400) == 256, "tiny phone: 30% rounded to step, never below the minimum");
        ok(VoxlinPresets.resolutionPercent("lite") == 50 && VoxlinPresets.resolutionPercent("balanced") == 75 && VoxlinPresets.resolutionPercent("quality") == 100, "resolution");
        ok(VoxlinPresets.sustained("lite") && VoxlinPresets.sustained("balanced") && !VoxlinPresets.sustained("quality"), "sustained");
        System.out.println("VoxlinPresets OK");
    }
}
