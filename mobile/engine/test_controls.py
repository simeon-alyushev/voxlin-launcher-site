import json, sys, pathlib, copy
sys.path.insert(0, str(pathlib.Path(__file__).parent)); import controls as C
btn = lambda n, k: {"name": n, "keycodes": [k, 0, 0, 0], "dynamicX": "0", "dynamicY": "0", "width": 69.6, "height": 69.6, "isToggle": False, "isSwipeable": False, "passThruEnabled": False, "displayInGame": True, "displayInMenu": False, "opacity": 1}
D = {"mControlDataList": [btn("Jump", 32), btn("Menu", -9), btn("Crouch", 340)], "mJoystickDataList": [{"name": "j"}], "scaledAt": 100, "version": 8}
src = copy.deepcopy(D); R = C.build(D)
assert D == src, "the engine's default layout is not modified"
assert set(R) == {"classic", "dpad", "crosshair"} and [R[k]["disableGestures"] for k in ("classic", "dpad", "crosshair")] == [False, False, True]
for k, v in R.items(): assert C.check(k, v["layout"])
assert len(R["dpad"]["layout"]["mControlDataList"]) == 3 + 5 and R["dpad"]["layout"]["mJoystickDataList"] == []
assert [b["name"] for b in R["crosshair"]["layout"]["mControlDataList"]][-2:] == ["Attack", "Use"]
sprint = [b for b in R["dpad"]["layout"]["mControlDataList"] if b["name"] == "Sprint"][0]; assert sprint["isToggle"] and sprint["keycodes"][0] == 341
for k, v in R.items(): json.dumps(v["layout"])
bad = copy.deepcopy(R["classic"]["layout"]); bad["mJoystickDataList"] = []
try: C.check("classic", bad); raise SystemExit("check must reject a classic layout without a joystick")
except AssertionError: pass
print("controls OK")
