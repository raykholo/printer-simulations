"""A signal at the Arduino's pin must light the LED on the RAMPS above it. python3 -B tools/test_stacked.py [PARTS REPO]"""
import sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(Path(sys.argv[1] if len(sys.argv) > 1 else HERE.parent.parent / "3d-printer-vitamins") / "tools")]
import board_data, leds

top = {"part": "Mega", "board": "arduino-mega2560-r3", "place": [0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 100, 20, 5, 1], "wires": {"PB7": {"fan": "x"}},
       "sockets": {"SHIELD": {"board": "ramps-1.4", "part": "RAMPS", "sockets": {"X": "silentstepstick-tmc2209", "Y": None, "Z": None, "E0": None, "E1": None}}}}
all_ = {b["part"]: b for b in leds.stacked(top, board_data)}
assert set(all_) == {"Mega", "RAMPS", "Mega/SHIELD.X"}
r = all_["RAMPS"]; assert r["wires"].get("LED") == {"fan": "x"}, "the Mega's D13 (PB7) is the RAMPS's net LED"
got, unknown = leds.resolve(board_data.load(board_data.find("ramps-1.4")), {}, r, {}, {"switch": {}, "heater": {}, "fan": {"x": [(1.0, 1.0), (3.0, 0.0)]}}, 5.0)
assert got["RAMPS/LED LED1"][2] == [[0.0, 1], [1.0, 0], [3.0, 1]] or [list(map(float, q)) for q in got["RAMPS/LED LED1"][2]] == [[0, 1], [1, 0], [3, 1]], got["RAMPS/LED LED1"][2]
assert "RAMPS/LED LED2" in unknown, "an output nobody wired stays unknown"
p = r["place"]; at = [p[0] * 0 + p[4] * 6.985 + p[12], p[1] * 0 + p[5] * 6.985 + p[13], p[14]]
assert [round(v, 3) for v in at] == [100, 20, 17.6], at                                        # RAMPS (0, 6.985, 0) lies over the Mega's corner, 12.6 up
bare = {"part": "Printrboard", "board": "printrboard-f5"}; assert leds.stacked(bare, board_data) == [bare]
top["sockets"]["SHIELD"]["sockets"]["X"] = "ramps-1.4"
try: leds.stacked(top, board_data)
except SystemExit as e: assert "doesn't fit" in str(e)
else: raise SystemExit("a wrong module went through")
print("ok")
