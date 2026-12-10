package voxlin.mobile;

import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.nio.charset.Charset;
import java.util.*;

/** Skins and capes (port of launcher/src/main/core/skins.js): PNG validation by Mojang's rules, safe texture URLs, profile parsing,
 *  multipart upload body. No networking here — the Android layer sends the requests with the account's access token. */
public final class SkinApi {
    private SkinApi() {}
    public static final String PROFILE = "https://api.minecraftservices.com/minecraft/profile";
    public static final int MAX_SKIN_BYTES = 24 * 1024;                    // Mojang rule: PNG up to 24 KB
    private static final byte[] SIG = { (byte) 0x89, 'P', 'N', 'G', 0x0d, 0x0a, 0x1a, 0x0a };

    /** Error key (the UI shows a translated text for it), like 'err:skinSize|30|24' in the desktop launcher. */
    public static final class SkinException extends Exception { public final String key; SkinException(String key) { super(key); this.key = key; } }

    public static final class PngInfo { public final int w, h, size; PngInfo(int w, int h, int s) { this.w = w; this.h = h; size = s; } }
    public static final class Cape { public final String id, alias, url; public final boolean active; Cape(String i, String a, String u, boolean on) { id = i; alias = a; url = u; active = on; } }
    public static final class Profile { public String id = "", name = ""; public boolean slim; public String skinUrl = ""; public final List<Cape> capes = new ArrayList<Cape>(); }

    private static int be(byte[] b, int o) { return ((b[o] & 255) << 24) | ((b[o + 1] & 255) << 16) | ((b[o + 2] & 255) << 8) | (b[o + 3] & 255); }

    /** 64x64 or 64x32 PNG, up to 24 KB. */
    public static PngInfo checkPng(byte[] b) throws SkinException {
        if (b == null || b.length < 33) throw new SkinException("skinNotPng");
        for (int i = 0; i < 8; i++) if (b[i] != SIG[i]) throw new SkinException("skinNotPng");
        if (b[12] != 'I' || b[13] != 'H' || b[14] != 'D' || b[15] != 'R') throw new SkinException("skinNotPng");
        if (b.length > MAX_SKIN_BYTES) throw new SkinException("skinSize|" + ((b.length + 1023) / 1024) + "|24");
        int w = be(b, 16), h = be(b, 20);
        if (w != 64 || (h != 64 && h != 32)) throw new SkinException("skinDim|" + w + "|" + h);
        return new PngInfo(w, h, b.length);
    }

    /** Only textures.minecraft.net/texture/<hex>; links from API answers are untrusted data. Returns "" when not allowed. */
    public static String textureUrl(String u) {
        try {
            URI x = new URI(String.valueOf(u));
            if (!"textures.minecraft.net".equals(x.getHost()) || x.getPath() == null || !x.getPath().matches("/texture/[0-9a-fA-F]{16,80}")) return "";
            return "https://textures.minecraft.net" + x.getPath();
        } catch (Exception e) { return ""; }
    }

    @SuppressWarnings("unchecked")
    public static Profile parseProfile(String json) {
        Profile p = new Profile();
        Object o = Json.parse(json); if (!(o instanceof Map)) return p;
        Map<String, Object> m = (Map<String, Object>) o;
        p.id = str(m.get("id")); p.name = str(m.get("name"));
        for (Object s : list(m.get("skins"))) { Map<String, Object> sk = (Map<String, Object>) s; if ("ACTIVE".equals(sk.get("state"))) { p.skinUrl = textureUrl(str(sk.get("url"))); p.slim = "SLIM".equalsIgnoreCase(str(sk.get("variant"))); break; } }
        for (Object c : list(m.get("capes"))) {
            Map<String, Object> cp = (Map<String, Object>) c; String id = str(cp.get("id"));
            if (!id.matches("[0-9a-fA-F-]{36}") || p.capes.size() >= 30) continue;
            String alias = str(cp.get("alias")); if (alias.length() > 40) alias = alias.substring(0, 40);
            p.capes.add(new Cape(id, alias, textureUrl(str(cp.get("url"))), "ACTIVE".equals(cp.get("state"))));
        }
        Collections.sort(p.capes, new Comparator<Cape>() { public int compare(Cape a, Cape b) { return a.alias.compareTo(b.alias); } });
        return p;
    }
    private static String str(Object o) { return o instanceof String ? (String) o : ""; }
    @SuppressWarnings("unchecked") private static List<Object> list(Object o) { return o instanceof List ? (List<Object>) o : new ArrayList<Object>(); }

    /** JSON body for PUT /capes/active. */
    public static String capeBody(String capeId) throws SkinException {
        if (capeId == null || !capeId.matches("[0-9a-fA-F-]{36}")) throw new SkinException("skinBad");
        return "{\"capeId\":\"" + capeId + "\"}";
    }

    /** multipart/form-data body for POST /skins (fields: variant, file). The PNG is validated again here. */
    public static byte[] uploadBody(byte[] png, boolean slim, String boundary) throws SkinException {
        checkPng(png);
        try {
            Charset u = Charset.forName("UTF-8"); ByteArrayOutputStream o = new ByteArrayOutputStream();
            o.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"variant\"\r\n\r\n" + (slim ? "slim" : "classic") + "\r\n").getBytes(u));
            o.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"skin.png\"\r\nContent-Type: image/png\r\n\r\n").getBytes(u));
            o.write(png); o.write(("\r\n--" + boundary + "--\r\n").getBytes(u));
            return o.toByteArray();
        } catch (java.io.IOException e) { throw new IllegalStateException(e); }
    }
}
