package voxlin.mobile;

import java.util.*;

/**
 * Turns a Mojang version.json into what a JVM needs: classpath entries, JVM args, game args, main class, Java major.
 * Pure logic, no Android APIs: this part is shared by any front end (Android app, tests, a desktop harness).
 * Android runs a Linux-like JRE, so rules are evaluated as os.name=linux with the device architecture.
 */
public final class LaunchPlan {
    public final String mainClass, assetIndex; public final int javaMajor;
    public final List<String> classpath = new ArrayList<>(), jvmArgs = new ArrayList<>(), gameArgs = new ArrayList<>();
    private LaunchPlan(String m, String a, int j) { mainClass = m; assetIndex = a; javaMajor = j; }

    /** vars: ${auth_player_name}, ${game_directory}, ... → values; unknown variables stay untouched so the caller can see them. */
    @SuppressWarnings("unchecked")
    public static LaunchPlan build(String versionJson, Map<String, String> vars, String arch, Set<String> features) {
        Map<String, Object> v = (Map<String, Object>) Json.parse(versionJson);
        Map<String, Object> jv = (Map<String, Object>) v.get("javaVersion");
        int java = jv == null ? 8 : ((Double) jv.get("majorVersion")).intValue();
        Map<String, Object> ai = (Map<String, Object>) v.get("assetIndex");
        LaunchPlan plan = new LaunchPlan((String) v.get("mainClass"), ai == null ? (String) v.get("assets") : (String) ai.get("id"), java);
        for (Object o : (List<Object>) v.getOrDefault("libraries", java.util.Collections.emptyList())) {
            Map<String, Object> lib = (Map<String, Object>) o;
            if (!allowed((List<Object>) lib.get("rules"), arch, features)) continue;
            Map<String, Object> dl = (Map<String, Object>) lib.get("downloads");
            Map<String, Object> art = dl == null ? null : (Map<String, Object>) dl.get("artifact");
            if (art != null) plan.classpath.add((String) art.get("path"));   // natives for other OSes have no "artifact" for linux — not added
        }
        Map<String, Object> args = (Map<String, Object>) v.get("arguments");
        if (args != null) {
            collect((List<Object>) args.get("jvm"), plan.jvmArgs, vars, arch, features);
            collect((List<Object>) args.get("game"), plan.gameArgs, vars, arch, features);
        } else if (v.get("minecraftArguments") != null) {                 // pre-1.13 format
            for (String a : ((String) v.get("minecraftArguments")).split(" ")) plan.gameArgs.add(sub(a, vars));
        }
        return plan;
    }
    @SuppressWarnings("unchecked")
    private static void collect(List<Object> src, List<String> out, Map<String, String> vars, String arch, Set<String> features) {
        if (src == null) return;
        for (Object o : src) {
            if (o instanceof String) { out.add(sub((String) o, vars)); continue; }
            Map<String, Object> m = (Map<String, Object>) o;
            if (!allowed((List<Object>) m.get("rules"), arch, features)) continue;
            Object val = m.get("value");
            if (val instanceof String) out.add(sub((String) val, vars)); else for (Object x : (List<Object>) val) out.add(sub((String) x, vars));
        }
    }
    private static String sub(String a, Map<String, String> vars) {
        for (Map.Entry<String, String> e : vars.entrySet()) a = a.replace("${" + e.getKey() + "}", e.getValue());
        return a;
    }
    /** Mojang rule semantics: no rules = allowed; the last matching rule decides; a rule with no matching condition does not apply. */
    @SuppressWarnings("unchecked")
    static boolean allowed(List<Object> rules, String arch, Set<String> features) {
        if (rules == null || rules.isEmpty()) return true;
        boolean ok = false;
        for (Object o : rules) {
            Map<String, Object> r = (Map<String, Object>) o; boolean match = true;
            Map<String, Object> os = (Map<String, Object>) r.get("os");
            if (os != null) {
                if (os.get("name") != null && !"linux".equals(os.get("name"))) match = false;
                if (os.get("arch") != null && !os.get("arch").equals(arch)) match = false;
            }
            Map<String, Object> f = (Map<String, Object>) r.get("features");
            if (f != null) for (Map.Entry<String, Object> e : f.entrySet()) if (features.contains(e.getKey()) != Boolean.TRUE.equals(e.getValue())) match = false;
            if (match) ok = "allow".equals(r.get("action"));
        }
        return ok;
    }
}
