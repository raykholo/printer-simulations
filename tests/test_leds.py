"""python3 -m unittest discover -s tests    (needs ../3d-printer-vitamins beside this repo, or VITAMINS=its folder)

The recordings in tests/leds are the "signal" and "endstop" lines of real simulator runs (a homing move each):
RepRapFirmware on a Duet 2, and Klipper on an SKR Mini E3 V2."""
import json, os, sys, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "tools"))
VITAMINS = Path(os.environ.get("VITAMINS", HERE.parent.parent / "3d-printer-vitamins"))
if VITAMINS.is_dir(): sys.path.insert(0, str(VITAMINS / "tools"))
import leds                                                                                    # noqa: E402


def board(name):
    import board_data
    p = board_data.find(name)
    return board_data.load(p), json.loads(p.with_name(f"{name}.sim-nets.json").read_text())


def edges(points): return [t for t, _ in points[1:]]


@unittest.skipUnless(VITAMINS.is_dir(), "no board data: set VITAMINS")
class Leds(unittest.TestCase):
    def run_board(self, name, events, wires=None, drop=(), rails=None):
        sig, ev, end = leds.read_run(HERE / "leds" / events)
        for k in drop: sig.pop(k)
        data, nets = board(name)
        out, unknown = leds.resolve(data, nets, {"part": "B", "wires": wires or {}, "rails": rails or {}}, sig, ev, end)
        return {k.split("/")[1]: v[2] for k, v in out.items()}, unknown, sig, ev

    def test_x_stop_follows_the_switch_signal_nc(self):
        out, _, sig, ev = self.run_board("duet2-v1.06", "duet2-home.events.jsonl")
        x = out["LED X Stop"]
        self.assertEqual(x[0], [0, 1.0])                        # NC at rest: contact closed, lit
        self.assertEqual(edges(x), [round(t, 3) for t, *_ in sig["xstop"][1:]])
        self.assertEqual(edges(x), [round(t, 3) for t, _ in ev["switch"]["X"]])
        self.assertEqual([v for _, v in x], [1 - v for _, v, _ in sig["xstop"]])

    def test_x_stop_from_the_printers_wiring_alone(self):
        for wiring, rest in (("NC", 1.0), ("NO", 0.0)):
            out, _, _, ev = self.run_board("duet2-v1.06", "duet2-home.events.jsonl", {"X_STOP_CONN": {"switch": "X", "wiring": wiring}}, drop=["xstop"])
            x = out["LED X Stop"]
            self.assertEqual(x[0], [0, rest])
            self.assertEqual(edges(x), [round(t, 3) for t, _ in ev["switch"]["X"]])
            self.assertEqual(x[1][1], 1 - rest)                 # first press

    def test_power_and_no_usb(self):
        out, _, _, _ = self.run_board("duet2-v1.06", "duet2-home.events.jsonl", rails={"USB": 0})
        for name in ("LED VIN", "LED 3.3V", "LED 5V"): self.assertEqual(out[name], [[0, 1.0]])
        self.assertEqual(out["LED USB"], [[0, 0.0]])

    def test_heater_at_40_percent(self):
        sig = {"e0heat": [(0.0, 1.0, 0), (1.0, 0.6, 0), (2.0, 1.0, 0)], "rail:VIN": [(0.0, 1.0, 0)]}
        data, nets = board("duet2-v1.06")
        # the Duet 2 heats while the processor pin is low: 40 % duty is a pin high 60 % of the time
        out, _ = leds.resolve(data, nets, {"part": "B"}, sig, {"switch": {}, "heater": {}, "fan": {}}, 3.0)
        self.assertEqual(out["B/LED E0 Heat"][2], [[0, 0.0], [1.0, 0.4], [2.0, 0.0]])

    def test_slow_pwm_really_blinks_and_fast_switching_is_averaged(self):
        self.assertEqual(leds.thin(leds.blinks([(0.0, 0.25, 2.0)], 1.0), 1.0), [[0, 1.0], [0.125, 0.0], [0.5, 1.0], [0.625, 0.0]])
        fast = [(i * 0.005, i % 2) for i in range(200)]
        self.assertTrue(all(0.4 <= v <= 0.6 for _, v in leds.thin(fast, 1.0)[:-1]))

    def test_klipper_skr(self):
        out, unknown, sig, _ = self.run_board("btt-skr-mini-e3-v2.0", "skr-home.events.jsonl")
        self.assertEqual(out["LED Power"], [[0, 1.0]])
        self.assertIn("B/LED Status", unknown)


if __name__ == "__main__":
    unittest.main()
