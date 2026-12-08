package voxlin.mobile;

import java.util.*;

/**
 * Decides whether a GitHub Release is newer than the installed app and where its APK is.
 * Pure logic (input: the JSON of /releases/latest), so it is tested with plain javac like the rest of the core.
 */
public final class UpdateCheck {
    public static final class Result {
        public final String latest, apkUrl, pageUrl; public final boolean newer;
        Result(String latest, String apkUrl, String pageUrl, boolean newer) { this.latest = latest; this.apkUrl = apkUrl; this.pageUrl = pageUrl; this.newer = newer; }
    }

    /** Compares dotted versions numerically: "v2.4.11" > "2.4.9"; a leading v and a suffix like "-beta" are ignored; missing parts count as 0. */
    public static int compare(String a, String b) {
        int[] x = parts(a), y = parts(b);
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length ? x[i] : 0, q = i < y.length ? y[i] : 0;
            if (p != q) return p < q ? -1 : 1;
        }
        return 0;
    }
    private static int[] parts(String v) {
        String s = v == null ? "" : v.trim();
        if (s.startsWith("v") || s.startsWith("V")) s = s.substring(1);
        String[] seg = s.split("\\.");
        int[] out = new int[seg.length];
        for (int i = 0; i < seg.length; i++) {
            int n = 0, k = 0;
            while (k < seg[i].length() && Character.isDigit(seg[i].charAt(k)) && k < 9) n = n * 10 + (seg[i].charAt(k++) - '0');
            out[i] = n;
        }
        return out;
    }

    @SuppressWarnings("unchecked")
    public static Result parse(String latestReleaseJson, String currentVersion) {
        Map<String, Object> r = (Map<String, Object>) Json.parse(latestReleaseJson);
        String tag = (String) r.get("tag_name");
        if (tag == null) throw new IllegalArgumentException("release has no tag_name");
        String page = (String) r.get("html_url"), apk = null;
        Object assets = r.get("assets");
        if (assets instanceof List) for (Object o : (List<Object>) assets) {
            Map<String, Object> a = (Map<String, Object>) o;
            String name = (String) a.get("name"), url = (String) a.get("browser_download_url");
            if (name != null && url != null && name.toLowerCase(Locale.ROOT).endsWith(".apk") && url.startsWith("https://")) { apk = url; break; }
        }
        boolean draft = Boolean.TRUE.equals(r.get("draft")) || Boolean.TRUE.equals(r.get("prerelease"));
        return new Result(tag, apk, page, !draft && compare(tag, currentVersion) > 0);
    }
}
