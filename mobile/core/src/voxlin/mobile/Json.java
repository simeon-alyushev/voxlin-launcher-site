package voxlin.mobile;

import java.util.*;

/** Minimal JSON parser (no dependencies, so the core builds with plain javac on any machine). Objects → Map, arrays → List, numbers → Double. */
public final class Json {
    private final String s; private int p;
    private Json(String s) { this.s = s; }
    public static Object parse(String text) {
        Json j = new Json(text); j.ws(); Object v = j.value(); j.ws();
        if (j.p != j.s.length()) throw new IllegalArgumentException("trailing data at " + j.p);
        return v;
    }
    private void ws() { while (p < s.length() && Character.isWhitespace(s.charAt(p))) p++; }
    private Object value() {
        if (p >= s.length()) throw new IllegalArgumentException("unexpected end");
        char c = s.charAt(p);
        if (c == '{') { p++; Map<String, Object> m = new LinkedHashMap<>(); ws();
            if (s.charAt(p) == '}') { p++; return m; }
            while (true) { ws(); String k = str(); ws(); expect(':'); ws(); m.put(k, value()); ws();
                char d = s.charAt(p++); if (d == '}') return m; if (d != ',') throw new IllegalArgumentException("expected , or } at " + p); } }
        if (c == '[') { p++; List<Object> l = new ArrayList<>(); ws();
            if (s.charAt(p) == ']') { p++; return l; }
            while (true) { ws(); l.add(value()); ws(); char d = s.charAt(p++); if (d == ']') return l; if (d != ',') throw new IllegalArgumentException("expected , or ] at " + p); } }
        if (c == '"') return str();
        if (s.startsWith("true", p)) { p += 4; return Boolean.TRUE; }
        if (s.startsWith("false", p)) { p += 5; return Boolean.FALSE; }
        if (s.startsWith("null", p)) { p += 4; return null; }
        int st = p; while (p < s.length() && "+-0123456789.eE".indexOf(s.charAt(p)) >= 0) p++;
        if (st == p) throw new IllegalArgumentException("bad token at " + p);
        return Double.parseDouble(s.substring(st, p));
    }
    private void expect(char c) { if (s.charAt(p++) != c) throw new IllegalArgumentException("expected " + c + " at " + (p - 1)); }
    private String str() {
        expect('"'); StringBuilder b = new StringBuilder();
        while (true) { char c = s.charAt(p++);
            if (c == '"') return b.toString();
            if (c != '\\') { b.append(c); continue; }
            char e = s.charAt(p++);
            switch (e) { case 'n': b.append('\n'); break; case 't': b.append('\t'); break; case 'r': b.append('\r'); break; case 'b': b.append('\b'); break; case 'f': b.append('\f'); break;
                case 'u': b.append((char) Integer.parseInt(s.substring(p, p + 4), 16)); p += 4; break; default: b.append(e); } }
    }
}
