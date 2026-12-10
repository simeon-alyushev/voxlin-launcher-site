import voxlin.mobile.SkinApi;
import voxlin.mobile.SkinApi.*;
import java.util.*;

public class SkinApiTest {
    static void ok(boolean c, String m) { if (!c) throw new AssertionError(m); }
    static byte[] png(int w, int h, int len) {
        byte[] b = new byte[len]; byte[] sig = { (byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10 }; System.arraycopy(sig, 0, b, 0, 8);
        b[12] = 'I'; b[13] = 'H'; b[14] = 'D'; b[15] = 'R'; b[18] = (byte) (w >> 8); b[19] = (byte) w; b[22] = (byte) (h >> 8); b[23] = (byte) h; return b;
    }
    static String err(byte[] b) { try { SkinApi.checkPng(b); return null; } catch (SkinException e) { return e.key; } }
    public static void main(String[] a) throws Exception {
        ok(err(png(64, 64, 2000)) == null && err(png(64, 32, 2000)) == null, "64x64 and 64x32 are fine");
        ok("skinDim|128|128".equals(err(png(128, 128, 2000))) && "skinDim|64|48".equals(err(png(64, 48, 2000))), "wrong size");
        ok("skinSize|25|24".equals(err(png(64, 64, 24 * 1024 + 1))), "over 24 KB: " + err(png(64, 64, 24 * 1024 + 1)));
        ok("skinNotPng".equals(err(new byte[100])) && "skinNotPng".equals(err(null)) && "skinNotPng".equals(err(new byte[10])), "not a png");
        ok(SkinApi.textureUrl("http://textures.minecraft.net/texture/0123456789abcdef0123").equals("https://textures.minecraft.net/texture/0123456789abcdef0123"), "http upgraded, host kept");
        for (String bad : new String[] { "https://evil.com/texture/0123456789abcdef0123", "https://textures.minecraft.net.evil.com/texture/0123456789abcdef", "https://textures.minecraft.net/other/0123456789abcdef0123", "https://textures.minecraft.net/texture/zz", "not a url", "" })
            ok(SkinApi.textureUrl(bad).isEmpty(), "rejected: " + bad);
        String json = "{\"id\":\"abc\",\"name\":\"Steve\",\"skins\":[{\"state\":\"INACTIVE\",\"url\":\"https://textures.minecraft.net/texture/aaaaaaaaaaaaaaaa\",\"variant\":\"CLASSIC\"},{\"state\":\"ACTIVE\",\"url\":\"https://textures.minecraft.net/texture/bbbbbbbbbbbbbbbb\",\"variant\":\"SLIM\"}],"
            + "\"capes\":[{\"id\":\"11111111-1111-1111-1111-111111111111\",\"state\":\"INACTIVE\",\"alias\":\"Zeta\",\"url\":\"https://textures.minecraft.net/texture/cccccccccccccccc\"},"
            + "{\"id\":\"22222222-2222-2222-2222-222222222222\",\"state\":\"ACTIVE\",\"alias\":\"Alpha\",\"url\":\"https://evil.com/texture/cccccccccccccccc\"},{\"id\":\"bad\",\"alias\":\"X\"}]}";
        Profile p = SkinApi.parseProfile(json);
        ok(p.name.equals("Steve") && p.slim && p.skinUrl.endsWith("/bbbbbbbbbbbbbbbb"), "active skin and variant");
        ok(p.capes.size() == 2 && p.capes.get(0).alias.equals("Alpha") && p.capes.get(0).active && p.capes.get(0).url.isEmpty() && !p.capes.get(1).active, "capes sorted, bad id dropped, evil url dropped, active flag");
        ok(SkinApi.parseProfile("{}").capes.isEmpty() && SkinApi.parseProfile("[]").name.isEmpty(), "empty / odd profile");
        ok(SkinApi.capeBody("11111111-1111-1111-1111-111111111111").equals("{\"capeId\":\"11111111-1111-1111-1111-111111111111\"}"), "cape body");
        try { SkinApi.capeBody("\"}; drop"); ok(false, "bad cape id must throw"); } catch (SkinException e) { ok(e.key.equals("skinBad"), "bad cape id"); }
        byte[] body = SkinApi.uploadBody(png(64, 64, 500), true, "BND");
        String s = new String(body, "ISO-8859-1");
        ok(s.startsWith("--BND\r\nContent-Disposition: form-data; name=\"variant\"\r\n\r\nslim\r\n--BND\r\n") && s.contains("name=\"file\"; filename=\"skin.png\"") && s.endsWith("\r\n--BND--\r\n"), "multipart layout");
        ok(new String(SkinApi.uploadBody(png(64, 64, 500), false, "B"), "ISO-8859-1").contains("\r\n\r\nclassic\r\n"), "classic variant");
        try { SkinApi.uploadBody(png(10, 10, 500), false, "B"); ok(false, "invalid png must not be uploaded"); } catch (SkinException e) { ok(e.key.startsWith("skinDim"), "validated again before upload"); }
        System.out.println("SkinApi OK");
    }
}
