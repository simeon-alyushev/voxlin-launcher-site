package voxlin.mobile;

import java.io.*;
import java.util.*;
import java.util.regex.*;
import java.util.zip.*;

/** Auto Fix, step 1 (port of launcher/src/main/core/rollback.js): which mod's code crashed the game.
 *  The root cause is the LAST "Caused by" block; a mod is blamed when frames of that block belong to classes inside its jar.
 *  If only the game itself is in the stack nobody is blamed — we say "cause not found" instead of guessing. Pure Java 8, no Android APIs. */
public final class CrashBlame {
    private CrashBlame() {}

    public static final class Block { public final String head; public final List<String> frames = new ArrayList<String>(); Block(String h) { head = h; } }
    public static final class Suspect {
        public final String file, topClass, error; public final int frames, first; public final boolean strong;
        Suspect(String f, String c, String e, int n, int first) { file = f; topClass = c; error = e; frames = n; this.first = first; strong = first < 6; }
    }

    private static final Pattern AT = Pattern.compile("^\\s+at ([\\w.$]+)\\.[\\w$<>]+\\(");
    private static final Pattern HEAD = Pattern.compile("^(?:Caused by: )?([\\w.$]+(?:Error|Exception|Throwable)[^\\n]*)$");

    private static String outer(String cls) { int i = cls.indexOf('$'); return i < 0 ? cls : cls.substring(0, i); }

    /** Stack blocks in order; blocks without frames are dropped. */
    public static List<Block> stackBlocks(String text) {
        List<Block> blocks = new ArrayList<Block>(); Block cur = null;
        for (String line : String.valueOf(text).split("\\r?\\n")) {
            Matcher at = AT.matcher(line);
            if (at.find()) { if (cur == null) { cur = new Block(""); blocks.add(cur); } cur.frames.add(outer(at.group(1))); continue; }
            Matcher h = HEAD.matcher(line.trim());
            if (h.matches()) { String s = h.group(1); cur = new Block(s.length() > 200 ? s.substring(0, 200) : s); blocks.add(cur); }
        }
        List<Block> out = new ArrayList<Block>();
        for (Block b : blocks) if (!b.frames.isEmpty()) out.add(b);
        return out;
    }

    /** classes: jar file name -> set of top-level class names inside it. Up to 3 suspects, strongest evidence first. */
    public static List<Suspect> blame(String crashText, Map<String, Set<String>> classes) {
        List<Block> blocks = stackBlocks(crashText); List<Suspect> res = new ArrayList<Suspect>();
        if (blocks.isEmpty()) return res;
        Block root = blocks.get(blocks.size() - 1);
        List<String> top = root.frames.subList(0, Math.min(12, root.frames.size()));
        Map<String, int[]> acc = new LinkedHashMap<String, int[]>(); Map<String, String> topClass = new HashMap<String, String>();
        for (int idx = 0; idx < top.size(); idx++) {
            String cls = top.get(idx);
            for (Map.Entry<String, Set<String>> e : classes.entrySet()) {
                if (!e.getValue().contains(cls)) continue;
                int[] a = acc.get(e.getKey()); if (a == null) { a = new int[] { 0, idx }; acc.put(e.getKey(), a); topClass.put(e.getKey(), cls); }
                a[0]++; break;
            }
        }
        for (Map.Entry<String, int[]> e : acc.entrySet()) res.add(new Suspect(e.getKey(), topClass.get(e.getKey()), root.head, e.getValue()[0], e.getValue()[1]));
        Collections.sort(res, new Comparator<Suspect>() { public int compare(Suspect a, Suspect b) { return a.first != b.first ? a.first - b.first : b.frames - a.frames; } });
        return res.size() > 3 ? new ArrayList<Suspect>(res.subList(0, 3)) : res;
    }

    /** Top-level class names inside a mod jar ('com.foo.Bar'; nested $Inner collapse to the outer class). Unreadable jar -> empty set. */
    public static Set<String> jarClasses(File jar) {
        Set<String> set = new HashSet<String>();
        ZipFile z = null;
        try {
            z = new ZipFile(jar);
            for (Enumeration<? extends ZipEntry> en = z.entries(); en.hasMoreElements(); ) {
                String n = en.nextElement().getName();
                if (n.endsWith(".class")) set.add(outer(n.substring(0, n.length() - 6).replace('/', '.')));
            }
        } catch (IOException ignored) { } finally { if (z != null) try { z.close(); } catch (IOException ignored) { } }
        return set;
    }

    /** All mod jars in a mods folder -> their classes. Only *.jar (already disabled *.jar.disabled files are skipped). */
    public static Map<String, Set<String>> scanMods(File modsDir) {
        Map<String, Set<String>> m = new LinkedHashMap<String, Set<String>>();
        File[] fs = modsDir == null ? null : modsDir.listFiles();
        if (fs != null) { Arrays.sort(fs); for (File f : fs) if (f.isFile() && f.getName().endsWith(".jar")) m.put(f.getName(), jarClasses(f)); }
        return m;
    }

    /** Safe, reversible "fix": mod.jar -> mod.jar.disabled (loaders ignore it; renaming back restores it). Returns the new file or null. */
    public static File disable(File jar) {
        if (jar == null || !jar.isFile() || !jar.getName().endsWith(".jar")) return null;
        File to = new File(jar.getParentFile(), jar.getName() + ".disabled");
        return !to.exists() && jar.renameTo(to) ? to : null;
    }

    /** Whole diagnosis from the log text and the mods folder; null when nobody can be blamed. */
    public static Suspect diagnose(String log, File modsDir) {
        List<Suspect> s = blame(log, scanMods(modsDir));
        return s.isEmpty() ? null : s.get(0);
    }
}
