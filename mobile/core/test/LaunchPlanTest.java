import voxlin.mobile.*;
import java.util.*;

/** Run: ./run-tests.sh   (plain javac + java -ea, no dependencies). */
public class LaunchPlanTest {
    static void eq(Object a, Object b, String m) { if (!Objects.equals(a, b)) throw new AssertionError(m + ": " + a + " != " + b); }
    static final String V121 = "{\"id\":\"1.21.1\",\"mainClass\":\"net.minecraft.client.main.Main\",\"javaVersion\":{\"majorVersion\":21},\"assetIndex\":{\"id\":\"17\"},"
        + "\"libraries\":[{\"downloads\":{\"artifact\":{\"path\":\"a/a.jar\"}}},"
        + "{\"downloads\":{\"artifact\":{\"path\":\"win/w.jar\"}},\"rules\":[{\"action\":\"allow\",\"os\":{\"name\":\"windows\"}}]},"
        + "{\"downloads\":{\"artifact\":{\"path\":\"lin/l.jar\"}},\"rules\":[{\"action\":\"allow\",\"os\":{\"name\":\"linux\"}}]},"
        + "{\"downloads\":{\"artifact\":{\"path\":\"x86/x.jar\"}},\"rules\":[{\"action\":\"allow\",\"os\":{\"arch\":\"x86\"}}]},"
        + "{\"downloads\":{\"artifact\":{\"path\":\"notmac/n.jar\"}},\"rules\":[{\"action\":\"allow\"},{\"action\":\"disallow\",\"os\":{\"name\":\"osx\"}}]}],"
        + "\"arguments\":{\"jvm\":[\"-Djava.library.path=${natives_directory}\",{\"rules\":[{\"action\":\"allow\",\"os\":{\"name\":\"windows\"}}],\"value\":\"-XX:HeapDumpPath=x\"},\"-cp\",\"${classpath}\"],"
        + "\"game\":[\"--username\",\"${auth_player_name}\",{\"rules\":[{\"action\":\"allow\",\"features\":{\"is_demo_user\":true}}],\"value\":\"--demo\"},"
        + "{\"rules\":[{\"action\":\"allow\",\"features\":{\"has_custom_resolution\":true}}],\"value\":[\"--width\",\"${resolution_width}\"]},\"--gameDir\",\"${game_directory}\"]}}";
    public static void main(String[] x) {
        Map<String, String> vars = Map.of("auth_player_name", "Steve", "game_directory", "/data/g", "natives_directory", "/data/n", "classpath", "CP", "resolution_width", "1280");
        LaunchPlan p = LaunchPlan.build(V121, vars, "arm64", Set.of("has_custom_resolution"));
        eq(p.mainClass, "net.minecraft.client.main.Main", "main"); eq(p.javaMajor, 21, "java"); eq(p.assetIndex, "17", "assets");
        eq(p.classpath, List.of("a/a.jar", "lin/l.jar", "notmac/n.jar"), "libraries: linux yes, windows no, x86-only no (device is arm64)");
        eq(p.jvmArgs, List.of("-Djava.library.path=/data/n", "-cp", "CP"), "jvm args: windows-only flag dropped, variables substituted");
        eq(p.gameArgs, List.of("--username", "Steve", "--width", "1280", "--gameDir", "/data/g"), "game args: demo off, custom resolution on");
        eq(LaunchPlan.build(V121, vars, "x86", Set.of()).classpath, List.of("a/a.jar", "lin/l.jar", "x86/x.jar", "notmac/n.jar"), "x86 device gets x86 lib");
        LaunchPlan old = LaunchPlan.build("{\"mainClass\":\"M\",\"assets\":\"legacy\",\"minecraftArguments\":\"--username ${auth_player_name} --gameDir ${game_directory}\",\"libraries\":[]}", vars, "arm64", Set.of());
        eq(old.gameArgs, List.of("--username", "Steve", "--gameDir", "/data/g"), "pre-1.13 format"); eq(old.javaMajor, 8, "default Java 8"); eq(old.assetIndex, "legacy", "legacy assets");
        eq(LaunchPlan.build(V121, Map.of(), "arm64", Set.of()).gameArgs.get(1), "${auth_player_name}", "unknown variable is left visible, not silently emptied");
        try { Json.parse("{\"a\":"); throw new AssertionError("must fail"); } catch (RuntimeException e) { /* broken JSON is rejected */ }
        eq(((Map<?, ?>) Json.parse("{\"a\":[1,true,null,\"\\u0041\\n\"]}")).get("a"), Arrays.asList(1.0, true, null, "A\n"), "json basics");
        System.out.println("mobile core OK");
    }
}
