import voxlin.mobile.*;
import voxlin.mobile.TouchControls.*;

public class TouchControlsTest {
    static void ok(boolean c, String m) { if (!c) throw new AssertionError(m); }
    static Element el(TouchControls t, Kind k) { for (Element e : t.elements) if (e.kind == k) return e; return null; }
    public static void main(String[] a) {
        TouchControls c = new TouchControls(Scheme.CLASSIC, 2000, 1000, false);
        ok(c.has(Kind.JOYSTICK) && !c.has(Kind.DPAD) && !c.has(Kind.ATTACK) && !c.has(Kind.FLY) && !c.hasCrosshair(), "classic layout");
        Element j = el(c, Kind.JOYSTICK);
        c.down(1, j.cx, j.cy, 0); c.move(1, j.cx, j.cy - j.r, 10);
        float[] m = c.move(); ok(m[0] == 0 && m[1] > 0.99f, "joystick up = forward");
        c.move(1, j.cx + 5 * j.r, j.cy, 20); m = c.move(); ok(m[0] > 0.99f && Math.abs(m[1]) < 0.01f, "clamped to 1, right = strafe");
        c.move(1, j.cx + 2, j.cy, 30); m = c.move(); ok(m[0] == 0 && m[1] == 0, "dead zone");
        // multi-touch: second thumb looks on the world while the first keeps moving
        c.move(1, j.cx, j.cy - j.r, 40);
        c.down(2, 1000, 300, 50); c.move(2, 1040, 280, 60);
        float[] l = c.takeLook(); ok(l[0] == 40 && l[1] == -20, "look delta");
        ok(c.takeLook()[0] == 0, "look delta is consumed");
        ok(c.move()[1] > 0.99f, "moving while looking (multi-touch)");
        c.up(2, 70); ok(!c.takeTapUse(), "a drag is not a tap");
        c.up(1, 80);
        // tap = use/place, long press = hold attack/break
        c.down(3, 900, 400, 100); c.up(3, 200); ok(c.takeTapUse() && !c.takeTapUse(), "short tap = one use");
        c.down(4, 900, 400, 1000); c.tick(1200); ok(!c.attack(), "not yet a hold");
        c.tick(1400); ok(c.attack(), "long press = attack held"); c.up(4, 1500); ok(!c.attack() && !c.takeTapUse(), "release stops attack, no tap");
        // buttons
        Element jp = el(c, Kind.JUMP); c.down(5, jp.cx, jp.cy, 0); ok(c.jump(), "jump held"); c.up(5, 1); ok(!c.jump(), "jump released");
        ok(el(new TouchControls(Scheme.CLASSIC, 2000, 1000, true), Kind.FLY) != null, "fly button when flying is allowed");
        // D-pad: 4 discrete directions
        TouchControls d = new TouchControls(Scheme.DPAD_TAP, 2000, 1000, false);
        Element p = el(d, Kind.DPAD); ok(d.has(Kind.DPAD) && !d.has(Kind.JOYSTICK), "dpad layout");
        d.down(1, p.cx, p.cy, 0); d.move(1, p.cx - p.r * 0.8f, p.cy - p.r * 0.2f, 1);
        m = d.move(); ok(m[0] == -1 && m[1] == 0, "dpad left"); d.move(1, p.cx + 1, p.cy + p.r * 0.8f, 2); m = d.move(); ok(m[0] == 0 && m[1] == -1, "dpad down = back");
        // crosshair scheme: buttons attack/use, the world never triggers tap/hold
        TouchControls x = new TouchControls(Scheme.CROSSHAIR, 2000, 1000, false);
        ok(x.hasCrosshair() && x.has(Kind.ATTACK) && x.has(Kind.USE) && x.has(Kind.JOYSTICK), "crosshair layout");
        x.down(1, 900, 400, 0); x.tick(1000); x.up(1, 1001); ok(!x.attack() && !x.takeTapUse(), "no tap/hold in crosshair scheme");
        Element at = el(x, Kind.ATTACK); x.down(2, at.cx, at.cy, 0); ok(x.attack() && !x.use(), "attack button"); x.up(2, 5); ok(!x.attack(), "attack released");
        Element us = el(x, Kind.USE); x.down(3, us.cx, us.cy, 0); ok(x.use(), "use button");
        for (Scheme s : Scheme.values()) for (Element e : new TouchControls(s, 2340, 1080, true).elements) ok(e.cx - e.r >= 0 && e.cx + e.r <= 2340 && e.cy - e.r >= 0 && e.cy + e.r <= 1080, s + " " + e.kind + " fits on a 19.5:9 phone");
        System.out.println("TouchControls OK");
    }
}
