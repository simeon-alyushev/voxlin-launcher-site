package voxlin.mobile;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.*;

/**
 * Lists every file a Minecraft version needs on disk (client jar, libraries, asset index, asset objects),
 * with download URL, SHA-1 and size, and checks files that are already downloaded.
 * Pure logic, no Android APIs and no networking: the app does the downloading, this decides WHAT and verifies it.
 * All local paths are relative to the game root and are checked, because version.json comes from the network.
 */
public final class DownloadPlan {
    public static final String ASSET_HOST = "https://resources.download.minecraft.net/";

    public static final class Item {
        public final String path, url, sha1; public final long size;
        Item(String path, String url, String sha1, long size) { this.path = path; this.url = url; this.sha1 = sha1; this.size = size; }
        @Override public String toString() { return path; }
    }

    public final String versionId;
    public final Item client, assetIndex;
    public final List<Item> libraries = new ArrayList<>();
    private DownloadPlan(String id, Item client, Item assetIndex) { this.versionId = id; this.client = client; this.assetIndex = assetIndex; }

    /** Client jar + libraries + asset index of one version. Libraries are filtered by the same rules as LaunchPlan. */
    @SuppressWarnings("unchecked")
    public static DownloadPlan fromVersion(String versionJson, String arch, Set<String> features) {
        Map<String, Object> v = (Map<String, Object>) Json.parse(versionJson);
        String id = (String) v.get("id");
        if (id == null) throw new IllegalArgumentException("version.json has no id");
        Map<String, Object> dls = (Map<String, Object>) v.get("downloads");
        Map<String, Object> cl = dls == null ? null : (Map<String, Object>) dls.get("client");
        if (cl == null) throw new IllegalArgumentException("version.json has no client download");
        Item client = item("versions/" + safe(id) + "/" + safe(id) + ".jar", cl);
        Map<String, Object> ai = (Map<String, Object>) v.get("assetIndex");
        if (ai == null) throw new IllegalArgumentException("version.json has no assetIndex");
        Item index = item("assets/indexes/" + safe((String) ai.get("id")) + ".json", ai);
        DownloadPlan plan = new DownloadPlan(id, client, index);
        Set<String> seen = new HashSet<>();
        for (Object o : (List<Object>) v.getOrDefault("libraries", Collections.emptyList())) {
            Map<String, Object> lib = (Map<String, Object>) o;
            if (!LaunchPlan.allowed((List<Object>) lib.get("rules"), arch, features)) continue;
            Map<String, Object> d = (Map<String, Object>) lib.get("downloads");
            Map<String, Object> art = d == null ? null : (Map<String, Object>) d.get("artifact");
            if (art == null) continue;                       // same choice as LaunchPlan: only plain artifacts
            Item it = item("libraries/" + safe((String) art.get("path")), art);
            if (seen.add(it.path)) plan.libraries.add(it);
        }
        return plan;
    }

    /** Asset objects from the downloaded asset index JSON. Many names share one hash, so each hash appears once. */
    @SuppressWarnings("unchecked")
    public static List<Item> assetObjects(String assetIndexJson) {
        Map<String, Object> root = (Map<String, Object>) Json.parse(assetIndexJson);
        Map<String, Object> objs = (Map<String, Object>) root.get("objects");
        if (objs == null) throw new IllegalArgumentException("asset index has no objects");
        Map<String, Item> byHash = new LinkedHashMap<>();
        for (Object o : objs.values()) {
            Map<String, Object> m = (Map<String, Object>) o;
            String h = (String) m.get("hash");
            if (h == null || !h.matches("[0-9a-fA-F]{40}")) throw new IllegalArgumentException("bad asset hash: " + h);
            h = h.toLowerCase(Locale.ROOT);
            String two = h.substring(0, 2);
            Object sz = m.get("size");
            byHash.putIfAbsent(h, new Item("assets/objects/" + two + "/" + h, ASSET_HOST + two + "/" + h, h, sz == null ? -1 : ((Double) sz).longValue()));
        }
        return new ArrayList<>(byHash.values());
    }

    /** Total bytes of known sizes, for a progress bar. */
    public static long totalBytes(Collection<Item> items) { long t = 0; for (Item i : items) if (i.size > 0) t += i.size; return t; }

    /** True if the file exists and matches the expected size and SHA-1 (unknown values are not checked). */
    public static boolean isValid(File f, Item it) {
        try {
            if (!f.isFile()) return false;
            if (it.size >= 0 && f.length() != it.size) return false;
            if (it.sha1 == null) return true;
            try (InputStream in = new java.io.FileInputStream(f)) { return it.sha1.equalsIgnoreCase(sha1Hex(in)); }
        } catch (IOException e) { return false; }
    }

    public static String sha1Hex(InputStream in) throws IOException {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] buf = new byte[64 * 1024]; int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
            StringBuilder b = new StringBuilder();
            for (byte x : md.digest()) b.append(String.format("%02x", x & 0xff));
            return b.toString();
        } catch (java.security.NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }

    private static Item item(String path, Map<String, Object> m) {
        String url = (String) m.get("url"), sha = (String) m.get("sha1"); Object sz = m.get("size");
        if (url == null || !url.startsWith("https://")) throw new IllegalArgumentException("download needs an https url: " + path);
        return new Item(path, url, sha, sz == null ? -1 : ((Double) sz).longValue());
    }

    /** Rejects absolute paths and ".." so a hostile version.json cannot write outside the game directory. */
    static String safe(String p) {
        if (p == null || p.isEmpty() || p.startsWith("/") || p.startsWith("\\") || p.indexOf(':') >= 0 || p.indexOf('\\') >= 0)
            throw new IllegalArgumentException("unsafe path: " + p);
        for (String part : p.split("/")) if (part.equals("..") || part.equals(".") || part.isEmpty()) throw new IllegalArgumentException("unsafe path: " + p);
        return p;
    }
}
