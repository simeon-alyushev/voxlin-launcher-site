import voxlin.mobile.*;
import java.util.*;

/** Run: ./run-tests.sh   (plain javac + java -ea, no dependencies). */
public class UpdateCheckTest {
    static void eq(Object a, Object b, String m) { if (!Objects.equals(a, b)) throw new AssertionError(m + ": " + a + " != " + b); }
    static String rel(String tag, String extra) {
        return "{\"tag_name\":\"" + tag + "\",\"html_url\":\"https://github.com/o/r/releases/tag/" + tag + "\"" + extra + ",\"assets\":["
            + "{\"name\":\"Voxlin-Setup-2.exe\",\"browser_download_url\":\"https://x/s.exe\"},"
            + "{\"name\":\"Voxlin-Mobile-2.4.11.apk\",\"browser_download_url\":\"https://x/m.apk\"}]}";
    }
    public static void main(String[] x) {
        eq(UpdateCheck.compare("v2.4.11", "2.4.9") > 0, true, "numeric, not text, order");
        eq(UpdateCheck.compare("2.4.10", "2.4.10"), 0, "equal");
        eq(UpdateCheck.compare("2.5", "2.4.99") > 0, true, "missing part is 0");
        eq(UpdateCheck.compare("v2.4.11-beta", "2.4.11"), 0, "suffix ignored");
        eq(UpdateCheck.compare("1.0.0", "2.0.0") < 0, true, "older");
        UpdateCheck.Result r = UpdateCheck.parse(rel("v2.4.11", ""), "2.4.10");
        eq(r.newer, true, "newer"); eq(r.latest, "v2.4.11", "latest"); eq(r.apkUrl, "https://x/m.apk", "apk, not exe");
        eq(UpdateCheck.parse(rel("v2.4.11", ""), "2.4.11").newer, false, "same version: no update");
        eq(UpdateCheck.parse(rel("v9.0.0", ",\"prerelease\":true"), "1.0.0").newer, false, "prerelease ignored");
        eq(UpdateCheck.parse("{\"tag_name\":\"v3\",\"assets\":[]}", "1").apkUrl, null, "release without apk");
        try { UpdateCheck.parse("{}", "1"); throw new AssertionError("must fail"); } catch (IllegalArgumentException e) { /* no tag */ }
        System.out.println("update check OK");
    }
}
