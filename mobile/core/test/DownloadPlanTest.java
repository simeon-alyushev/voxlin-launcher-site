import voxlin.mobile.*;
import java.io.*;
import java.nio.file.*;
import java.util.*;

/** Run: ./run-tests.sh   (plain javac + java -ea, no dependencies). */
public class DownloadPlanTest {
    static void eq(Object a, Object b, String m) { if (!Objects.equals(a, b)) throw new AssertionError(m + ": " + a + " != " + b); }
    static void fails(Runnable r, String m) { try { r.run(); throw new AssertionError(m + ": must fail"); } catch (IllegalArgumentException e) { /* expected */ } }
    static final String H1 = "a9993e364706816aba3e25717850c26c9cd0d89d", H2 = "0123456789abcdef0123456789abcdef01234567";
    static String ver(String libPath) {
        return "{\"id\":\"1.21.1\",\"downloads\":{\"client\":{\"url\":\"https://x/c.jar\",\"sha1\":\"" + H1 + "\",\"size\":3}},"
            + "\"assetIndex\":{\"id\":\"17\",\"url\":\"https://x/17.json\",\"sha1\":\"" + H2 + "\",\"size\":10},"
            + "\"libraries\":[{\"downloads\":{\"artifact\":{\"path\":\"" + libPath + "\",\"url\":\"https://x/a.jar\",\"sha1\":\"" + H1 + "\",\"size\":3}}},"
            + "{\"downloads\":{\"artifact\":{\"path\":\"a/a.jar\",\"url\":\"https://x/a.jar\",\"sha1\":\"" + H1 + "\",\"size\":3}}},"
            + "{\"downloads\":{\"artifact\":{\"path\":\"win/w.jar\",\"url\":\"https://x/w.jar\"}},\"rules\":[{\"action\":\"allow\",\"os\":{\"name\":\"windows\"}}]},"
            + "{\"name\":\"no-artifact\",\"downloads\":{}}]}";
    }
    public static void main(String[] x) throws Exception {
        DownloadPlan p = DownloadPlan.fromVersion(ver("a/a.jar"), "arm64", Set.of());
        eq(p.client.path, "versions/1.21.1/1.21.1.jar", "client path"); eq(p.client.size, 3L, "client size");
        eq(p.assetIndex.path, "assets/indexes/17.json", "index path");
        eq(p.libraries.size(), 1, "duplicate lib listed once, windows-only and artifact-less libs skipped");
        eq(p.libraries.get(0).path, "libraries/a/a.jar", "library path under libraries/");
        fails(() -> DownloadPlan.fromVersion(ver("../evil.jar"), "arm64", Set.of()), "path traversal rejected");
        fails(() -> DownloadPlan.fromVersion(ver("/abs.jar"), "arm64", Set.of()), "absolute path rejected");
        fails(() -> DownloadPlan.fromVersion(ver("C:/x.jar").replace("https://x/a.jar", "http://x/a.jar"), "arm64", Set.of()), "unsafe path / plain http rejected");
        fails(() -> DownloadPlan.fromVersion("{\"id\":\"1\"}", "arm64", Set.of()), "no client download");

        String idx = "{\"objects\":{\"icons/a.png\":{\"hash\":\"" + H1 + "\",\"size\":3},\"icons/copy.png\":{\"hash\":\"" + H1.toUpperCase() + "\",\"size\":3},\"b\":{\"hash\":\"" + H2 + "\",\"size\":7}}}";
        List<DownloadPlan.Item> a = DownloadPlan.assetObjects(idx);
        eq(a.size(), 2, "same hash listed once"); eq(a.get(0).path, "assets/objects/a9/" + H1, "asset path");
        eq(a.get(0).url, "https://resources.download.minecraft.net/a9/" + H1, "asset url"); eq(DownloadPlan.totalBytes(a), 10L, "total bytes");
        fails(() -> DownloadPlan.assetObjects("{\"objects\":{\"x\":{\"hash\":\"../../etc\"}}}"), "bad hash rejected");

        Path dir = Files.createTempDirectory("voxlin"); File f = dir.resolve("f").toFile();
        Files.write(f.toPath(), "abc".getBytes("UTF-8"));
        eq(DownloadPlan.sha1Hex(new ByteArrayInputStream("abc".getBytes("UTF-8"))), H1, "sha1 of abc");
        eq(DownloadPlan.isValid(f, p.client), true, "valid file");
        Files.write(f.toPath(), "abd".getBytes("UTF-8")); eq(DownloadPlan.isValid(f, p.client), false, "same size, wrong content");
        Files.write(f.toPath(), "abcd".getBytes("UTF-8")); eq(DownloadPlan.isValid(f, p.client), false, "wrong size");
        eq(DownloadPlan.isValid(dir.resolve("missing").toFile(), p.client), false, "missing file");
        System.out.println("download plan OK");
    }
}
