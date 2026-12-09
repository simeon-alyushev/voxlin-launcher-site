package voxlin.mobile;

import java.util.*;

/**
 * Bedrock-style touch controls (pure Java, no Android classes, unit-testable on a JVM).
 * Three schemes (see mobile/CONTROLS.md): CLASSIC = joystick + tap to interact,
 * DPAD_TAP = arrows + tap to interact, CROSSHAIR = joystick + centre crosshair with attack/use buttons.
 * Coordinates are pixels; layout is computed from the screen size. Multi-touch: every pointer is tracked by id,
 * so one thumb can move while the other looks.
 */
public final class TouchControls {
    public enum Scheme { CLASSIC, DPAD_TAP, CROSSHAIR }
    public enum Kind { JOYSTICK, DPAD, JUMP, SNEAK, FLY, ATTACK, USE }

    public static final class Element {
        public final Kind kind; public final float cx, cy, r;
        Element(Kind k, float cx, float cy, float r) { kind = k; this.cx = cx; this.cy = cy; this.r = r; }
        boolean hit(float x, float y) { float dx = x - cx, dy = y - cy; return dx * dx + dy * dy <= r * r; }
    }

    public static final long HOLD_MS = 350;      // press longer than this on the world = hold (break), shorter = tap (use/place)
    public static final float TAP_SLOP = 18f;    // finger travel (px) still counted as a tap
    public static final float LOOK_SENS = 1f;

    public final Scheme scheme; public final float w, h;
    public final List<Element> elements = new ArrayList<>();
    private final Map<Integer, P> ptr = new HashMap<>();
    private float lookX, lookY;                  // accumulated look delta since last takeLook()
    private final Set<Kind> held = new HashSet<>();
    private boolean worldHold, tapUse;           // attack held by long press / one-shot use from a tap

    private static final class P { Element el; float sx, sy, x, y; long t; boolean world, moved, holding; }

    public TouchControls(Scheme s, float w, float h, boolean canFly) {
        scheme = s; this.w = w; this.h = h;
        float u = Math.min(w, h) * 0.13f;        // base unit: scales with the screen, not with density
        if (s == Scheme.DPAD_TAP) elements.add(new Element(Kind.DPAD, u * 1.9f, h - u * 1.9f, u * 1.7f));
        else elements.add(new Element(Kind.JOYSTICK, u * 1.9f, h - u * 1.9f, u * 1.6f));
        elements.add(new Element(Kind.JUMP, w - u * 1.4f, h - u * 1.6f, u * 0.8f));
        elements.add(new Element(Kind.SNEAK, w - u * 3.0f, h - u * 1.0f, u * 0.6f));
        if (canFly) elements.add(new Element(Kind.FLY, w - u * 1.4f, h - u * 3.4f, u * 0.6f));
        if (s == Scheme.CROSSHAIR) {
            elements.add(new Element(Kind.ATTACK, w - u * 2.2f, h * 0.45f, u * 0.9f));
            elements.add(new Element(Kind.USE, w - u * 2.2f, h * 0.45f + u * 2.0f, u * 0.9f));
        }
    }

    public boolean hasCrosshair() { return scheme == Scheme.CROSSHAIR; }
    public boolean has(Kind k) { for (Element e : elements) if (e.kind == k) return true; return false; }
    private Element at(float x, float y) { for (int i = elements.size() - 1; i >= 0; i--) if (elements.get(i).hit(x, y)) return elements.get(i); return null; }

    public void down(int id, float x, float y, long t) {
        P p = new P(); p.sx = p.x = x; p.sy = p.y = y; p.t = t; p.el = at(x, y); p.world = p.el == null; ptr.put(id, p);
        if (p.el != null && p.el.kind != Kind.JOYSTICK && p.el.kind != Kind.DPAD) held.add(p.el.kind);
    }

    public void move(int id, float x, float y, long t) {
        P p = ptr.get(id); if (p == null) return;
        if (p.world) {
            lookX += (x - p.x) * LOOK_SENS; lookY += (y - p.y) * LOOK_SENS;
            if (Math.abs(x - p.sx) > TAP_SLOP || Math.abs(y - p.sy) > TAP_SLOP) p.moved = true;
        }
        p.x = x; p.y = y; tick(t);
    }

    /** Call regularly (or on any event): promotes a still long press on the world to "hold" = attack/break. */
    public void tick(long t) {
        if (scheme == Scheme.CROSSHAIR) return;  // crosshair scheme uses buttons, the world is only for looking
        for (P p : ptr.values()) if (p.world && !p.moved && !p.holding && t - p.t >= HOLD_MS) { p.holding = true; worldHold = true; }
    }

    public void up(int id, long t) {
        P p = ptr.remove(id); if (p == null) return;
        if (p.el != null && p.el.kind != Kind.JOYSTICK && p.el.kind != Kind.DPAD) held.remove(p.el.kind);
        if (p.holding) { worldHold = false; for (P o : ptr.values()) if (o.holding) worldHold = true; }
        else if (p.world && !p.moved && scheme != Scheme.CROSSHAIR && t - p.t < HOLD_MS) tapUse = true;
    }

    /** Movement vector, x = strafe right, y = forward, each in -1..1. Joystick is analogue, D-pad is 4 discrete directions. */
    public float[] move() {
        for (P p : ptr.values()) {
            if (p.el == null) continue;
            float dx = (p.x - p.el.cx) / p.el.r, dy = (p.y - p.el.cy) / p.el.r;
            if (p.el.kind == Kind.JOYSTICK) {
                float len = (float) Math.sqrt(dx * dx + dy * dy); if (len > 1) { dx /= len; dy /= len; }
                if (len < 0.15f) return new float[] { 0, 0 };   // dead zone
                return new float[] { dx, -dy };
            }
            if (p.el.kind == Kind.DPAD) {
                if (Math.abs(dx) < 0.25f && Math.abs(dy) < 0.25f) return new float[] { 0, 0 };
                return Math.abs(dx) > Math.abs(dy) ? new float[] { Math.signum(dx), 0 } : new float[] { 0, -Math.signum(dy) };
            }
        }
        return new float[] { 0, 0 };
    }

    /** Look delta since the last call (the mod turns it into mouse motion). */
    public float[] takeLook() { float[] r = { lookX, lookY }; lookX = lookY = 0; return r; }
    public boolean jump() { return held.contains(Kind.JUMP); }
    public boolean sneak() { return held.contains(Kind.SNEAK); }
    public boolean fly() { return held.contains(Kind.FLY); }
    /** Attack/break is held: by the button (crosshair scheme) or by a long press on the world (tap schemes). */
    public boolean attack() { return held.contains(Kind.ATTACK) || worldHold; }
    /** Use/place: button held (crosshair scheme) — for tap schemes see takeTapUse(). */
    public boolean use() { return held.contains(Kind.USE); }
    /** One-shot: a short tap on the world happened (use item / place block / hit what is under the touch). */
    public boolean takeTapUse() { boolean r = tapUse; tapUse = false; return r; }
}
