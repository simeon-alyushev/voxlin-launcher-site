"""Three Bedrock-style touch control schemes for the Amethyst engine (see mobile/CONTROLS.md), generated from the engine's own default layout:
  classic   - joystick + jump/sneak/sprint, camera by swiping, TAP = use/place, HOLD = break (Amethyst gestures on)
  dpad      - four arrows + centre sprint toggle instead of the joystick, same tap/hold gestures
  crosshair - joystick + dedicated Attack and Use buttons, gestures OFF: the screen only turns the camera
Pure data transformation (no Android): build() + check() are unit-tested in test_controls.py."""
import copy, json

W_ALLOWED = {32, 65, 68, 83, 87, 69, 70, 256, 340, 341, -2, -3, -4, -6, -9}   # keys used by the generated buttons (GLFW codes / Amethyst specials)

def button(proto, name, keys, x, y, size=64.0, toggle=False):
    b = copy.deepcopy(proto)
    b.update({"name": name, "keycodes": list(keys) + [0] * (4 - len(keys)), "dynamicX": x, "dynamicY": y, "width": size, "height": size,
              "isToggle": toggle, "isSwipeable": False, "passThruEnabled": False, "displayInGame": True, "displayInMenu": False})
    return b

def build(default):
    """default = Amethyst's default.json (dict). Returns {scheme: {"layout": dict, "disableGestures": bool}}."""
    btns = default["mControlDataList"]; proto = next(b for b in btns if b["name"] == "Jump")
    out = {}
    classic = copy.deepcopy(default); out["classic"] = {"layout": classic, "disableGestures": False}

    dpad = copy.deepcopy(default); dpad["mJoystickDataList"] = []
    cell = lambda c, r: ("${margin} * 2 + ${width} * %s" % c, "1 * ${screen_height} - ${height} * %s - ${margin} * 2" % (r + 1))
    for name, key, (c, r), tog in (("Up", 87, (1, 2), False), ("Left", 65, (0, 1), False), ("Right", 68, (2, 1), False), ("Down", 83, (1, 0), False), ("Sprint", 341, (1, 1), True)):
        x, y = cell(c, r); dpad["mControlDataList"].append(button(proto, "↑←→↓"[["Up", "Left", "Right", "Down"].index(name)] if name != "Sprint" else "Sprint", [key], x, y, toggle=tog))
    out["dpad"] = {"layout": dpad, "disableGestures": False}

    cross = copy.deepcopy(default)
    ax, ay = "1 * ${screen_width} - ${width} * 2.4 - ${margin} * 3", "0.30 * ${screen_height}"
    cross["mControlDataList"].append(button(proto, "Attack", [-3], ax, ay, size=80.0))
    cross["mControlDataList"].append(button(proto, "Use", [-4], ax, "0.30 * ${screen_height} + ${height} * 1.25", size=80.0))
    out["crosshair"] = {"layout": cross, "disableGestures": True}
    return out

def check(scheme, layout):
    """Invariants of each scheme; raises AssertionError."""
    names = [b["name"] for b in layout["mControlDataList"]]; keys = {k for b in layout["mControlDataList"] for k in b["keycodes"] if k}
    joy = len(layout["mJoystickDataList"])
    assert "Jump" in names and "Pause" in names or "Menu" in names, scheme + ": jump and a menu button stay"
    if scheme == "dpad":
        assert joy == 0 and {87, 65, 83, 68} <= keys, "dpad: no joystick, WASD arrows"
    else:
        assert joy == 1, scheme + ": joystick present"
    if scheme == "crosshair":
        assert {-3, -4} <= keys and "Attack" in names and "Use" in names, "crosshair: attack/use buttons"
    else:
        assert "Attack" not in names, scheme + ": tap/hold gestures do the attacking"
    for b in layout["mControlDataList"]: assert len(b["keycodes"]) == 4, "four key slots"
    return True

def dump(default_path, outdir):
    d = json.load(open(default_path, encoding="utf-8")); res = build(d)
    for k, v in res.items():
        check(k, v["layout"]); json.dump(v["layout"], open(f"{outdir}/voxlin_controls_{k}.json", "w", encoding="utf-8"), ensure_ascii=False)
    return {k: v["disableGestures"] for k, v in res.items()}
