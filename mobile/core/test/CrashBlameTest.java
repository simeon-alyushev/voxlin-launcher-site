import voxlin.mobile.CrashBlame;
import java.io.*;
import java.util.*;
import java.util.zip.*;

public class CrashBlameTest {
    static void ok(boolean c, String m) { if (!c) throw new AssertionError(m); }
    static String crash(String cls) { return "---- Minecraft Crash Report ----\nDescription: Rendering overlay\n\njava.lang.NoSuchMethodError: 'void net.minecraft.Foo.bar()'\n\tat " + cls + ".render(X.java:10)\n\tat net.minecraft.client.Main.run(Main.java:5)\n"; }
    public static void main(String[] a) throws Exception {
        Map<String, Set<String>> files = new LinkedHashMap<String, Set<String>>();
        files.put("dh.jar", new HashSet<String>(Arrays.asList("com.seibel.distanthorizons.core.Render")));
        files.put("o.jar", new HashSet<String>(Arrays.asList("org.other.Thing")));
        List<CrashBlame.Suspect> b = CrashBlame.blame(crash("com.seibel.distanthorizons.core.Render"), files);
        ok(b.size() == 1 && b.get(0).file.equals("dh.jar") && b.get(0).strong, "mod in the stack is blamed");
        ok(b.get(0).error.startsWith("java.lang.NoSuchMethodError"), "error head kept");
        ok(CrashBlame.blame(crash("net.minecraft.Only"), files).isEmpty(), "only the game in the stack: nobody blamed");
        ok(CrashBlame.blame("no stack here", files).isEmpty(), "no stack: nobody blamed");
        String nested = "java.lang.RuntimeException: wrap\n\tat net.minecraft.A.b(A.java:1)\nCaused by: java.lang.IllegalStateException: x\n\tat org.other.Thing$Inner.go(T.java:3)\n";
        ok(CrashBlame.blame(nested, files).get(0).file.equals("o.jar"), "root cause = last Caused by; nested class collapses to the outer one");
        // real jar on disk
        File f = File.createTempFile("mod", ".jar"); f.deleteOnExit();
        ZipOutputStream z = new ZipOutputStream(new FileOutputStream(f));
        for (String n : new String[] { "com/x/Foo.class", "com/x/Foo$Bar.class", "fabric.mod.json" }) { z.putNextEntry(new ZipEntry(n)); z.write(1); z.closeEntry(); }
        z.close();
        Set<String> c = CrashBlame.jarClasses(f);
        ok(c.size() == 1 && c.contains("com.x.Foo"), "jar classes: nested collapse, non-class ignored: " + c);
        ok(CrashBlame.jarClasses(new File("/nonexistent.jar")).isEmpty(), "unreadable jar -> empty");
        // whole flow on a real mods folder
        File dir = java.nio.file.Files.createTempDirectory("mods").toFile(); dir.deleteOnExit();
        File dh = new File(dir, "dh.jar"), other = new File(dir, "o.jar");
        for (Object[] x : new Object[][] { { dh, "com/seibel/distanthorizons/core/Render.class" }, { other, "org/other/Thing.class" } }) {
            ZipOutputStream zz = new ZipOutputStream(new FileOutputStream((File) x[0])); zz.putNextEntry(new ZipEntry((String) x[1])); zz.write(1); zz.closeEntry(); zz.close();
        }
        CrashBlame.Suspect s = CrashBlame.diagnose(crash("com.seibel.distanthorizons.core.Render"), dir);
        ok(s != null && s.file.equals("dh.jar"), "diagnose finds the jar in the mods folder");
        ok(CrashBlame.diagnose(crash("net.minecraft.Only"), dir) == null, "game-only crash: no suspect");
        File off = CrashBlame.disable(new File(dir, s.file));
        ok(off != null && off.getName().equals("dh.jar.disabled") && !dh.exists() && off.exists(), "disabled = renamed, not deleted");
        ok(CrashBlame.diagnose(crash("com.seibel.distanthorizons.core.Render"), dir) == null, "disabled jar is no longer scanned");
        ok(off.renameTo(dh) && dh.exists(), "reversible");
        ok(CrashBlame.disable(new File(dir, "nothing.jar")) == null && CrashBlame.disable(null) == null, "missing file: nothing happens");
        System.out.println("CrashBlame OK");
    }
}
