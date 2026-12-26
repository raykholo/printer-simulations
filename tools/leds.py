#!/usr/bin/env python3
"""leds.py EVENTS MACHINE [--vitamins DIR] [--run run.json.gz] [--out leds.json]: what every LED of the boards shows during a run.

EVENTS   a simulator's events.jsonl, or a packed run.json.gz.
MACHINE  the model's machine.json. Its "boards" list says which control boards the printer has and how it is wired:

    "boards": [{"part": "Duet 2 WiFi",           the board's part in the model
                "board": "duet2-v1.06",           its <board>.board-data.json
                "place": [16 numbers],            design frame to model, column by column like parts[].m (only for lamps)
                "wires": {"X_STOP_CONN": {"switch": "x", "wiring": "NC"},    a net of the board (or an LED's label)
                          "E0-": {"heater": "extruder"}, "OUT_1_NEG": {"fan": "part"}},
                "rails": {"USB": 0}}]             a rail that differs from the run: no USB cable

A board that carries others says which: "sockets": {"X": "stepstick-a4988", "E1": null}, as in boards/MODULES.md of the parts
repo; an entry there may have its own "part", "wires", "rails". Signals and wiring reach a module's LEDs through the pins.

Wiring belongs to the printer, never to the board. NC: the contact is closed at rest and opens when pressed. NO: the reverse.

Where a level comes from, first hit: the run's own "signal" for the net (through <board>.sim-nets.json), else the printer's wiring
with the run's switch, heater and fan events, else the net's rail. None of these: unknown, drawn dark and listed.

LEVEL TO LOOK. The output is, per LED, [seconds, light] pairs, each lasting until the next. light is the share of full light, 0 to 1,
in LINEAR light: a PWM duty of 0.4 is light 0.4. Draw it as linear colour = light * strength * on.color (on.color decoded from
sRGB), and let the renderer's own sRGB output curve do the rest; no other gamma. Switching faster than 60 Hz is already averaged
here; slower blinking stays blinking, and a player that runs faster than real time averages over the time one frame covers.
"""
import argparse, gzip, json, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
EYE = 1 / 60
SIZES = {"0603": [1.6, 0.8, 0.6], "0805": [2.0, 1.25, 0.7], "1206": [3.2, 1.6, 1.0]}


def read_run(path):
    """-> signals {name: [(t, value, hz)]}, switches/heaters/fans {name: [(t, value)]}, end"""
    path = Path(path); sig, ev, end = {}, {"switch": {}, "heater": {}, "fan": {}}, 0.0
    if path.name.endswith(".json.gz"):
        run = json.loads(gzip.decompress(path.read_bytes())); end = run["end"]
        for e in run["events"]:
            if e[1] in ("switch", "fan"): ev[e[1]].setdefault(e[2], []).append((e[0], float(e[3])))
            elif e[1] == "heater": ev["heater"].setdefault(e[2], []).append((e[0], float(e[4])))
        return sig, ev, end
    with open(path) as f:
        for line in f:
            e = json.loads(line); k, t = e["kind"], e["t"]; end = max(end, t)
            if k == "signal": sig.setdefault(e["name"], []).append((t, float(e["value"]), e.get("hz", 0)))
            elif k == "endstop" and ("pressed" in e or "closed" in e):    # the 8-bit simulator says "closed" for triggered
                ev["switch"].setdefault(e["name"], []).append((t, float(e.get("pressed", e.get("closed")))))
            elif k == "heater": ev["heater"].setdefault(e.get("heater") or e.get("name"), []).append((t, float(e.get("duty", e.get("power", 0)))))
            elif k == "fan": ev["fan"].setdefault(e["name"], []).append((t, float(e.get("duty", e.get("power", 0)))))
    return sig, ev, end


def at(steps, t, before):
    v = before
    for s, x in steps:
        if s > t: break
        v = x
    return v


def combine(level, rail, f):
    """f(level, rail) at every moment either changes; both are step lists that start at 0."""
    out, i, j, a, b = [], 0, 0, level[0][1], rail[0][1]
    for t in sorted({t for t, _ in level} | {t for t, _ in rail}):
        while i < len(level) and level[i][0] <= t: a = level[i][1]; i += 1
        while j < len(rail) and rail[j][0] <= t: b = rail[j][1]; j += 1
        out.append((t, f(a, b)))
    return out


def blinks(samples, end):
    """A PWM slower than the eye becomes what it is: on for the duty's share of each period."""
    out = []
    for n, (t, v, hz) in enumerate(samples):
        if not (0 < v < 1 and 0 < hz < 60): out.append((t, v)); continue
        stop, p = samples[n + 1][0] if n + 1 < len(samples) else end, 1 / hz
        while t < stop:
            out.append((t, 1.0))
            if t + v * p < stop: out.append((t + v * p, 0.0))
            t += p
    return out


def thin(steps, end):
    """Drop repeats. Three or more changes each closer than the eye can follow become their mean light; anything slower stays exact."""
    s = []
    for t, v in steps:
        v = round(v, 3)
        if s and t - s[-1][0] < 1e-9: s[-1] = (s[-1][0], v)
        elif not s or v != s[-1][1]: s.append((t, v))
    out, i = [], 0
    while i < len(s):
        j = i
        while j + 1 < len(s) and s[j + 1][0] - s[j][0] < EYE: j += 1
        if j - i < 3: out.append(s[i]); i += 1; continue
        k = i
        while k < j:                                          # windows of 0.1 s inside the fast stretch
            m, area = k, 0.0
            while m < j and s[m][0] - s[k][0] < 0.1: area += s[m][1] * (s[m + 1][0] - s[m][0]); m += 1
            out.append((s[k][0], round(area / (s[m][0] - s[k][0]), 2))); k = m
        out.append(s[j]); i = j + 1
    clean = []
    for t, v in out:
        t = round(t, 3)
        if clean and t == clean[-1][0]: clean[-1] = [t, v]
        elif not clean or v != clean[-1][1]: clean.append([t, v])
    return clean


def resolve(data, nets, board, sig, ev, end):
    """-> {led name: (led, channel, [[t, light]])}, [names that could not be worked out]"""
    out, unknown = {}, []
    rails_map, net_map = nets.get("rails", {}), nets.get("nets", {})
    for led in data["leds"]:
        for c in led["channels"]:
            name = f"{board['part']}/{led['body']}" + (f"/{c['color']}" if len(led["channels"]) > 1 else "")
            net = c["net"]; m = net_map.get(net)
            wire = board.get("wires", {}).get(net) or board.get("wires", {}).get(led["label"])
            level = None
            if m and m["signal"] in sig:
                level = blinks(sig[m["signal"]], end)
                if m.get("invert"): level = [(t, 1 - v) for t, v in level]
            elif m and m["signal"].startswith("rail:"):                 # a run without rail signals was powered throughout
                level = [(0.0, 0.0 if m.get("invert") else 1.0)]
            elif wire and "switch" in wire:
                if wire.get("wiring") not in ("NC", "NO"): raise SystemExit(f"{name}: wiring must be NC or NO")
                rest = 0.0 if wire["wiring"] == "NC" else 1.0          # the pin's level while not pressed: NC pulls it low
                level = [(0.0, rest)] + [(t, v if wire["wiring"] == "NC" else 1 - v) for t, v in ev["switch"].get(wire["switch"], [])]
            elif wire and ("heater" in wire or "fan" in wire):          # low side switch: the net is low while the output is on
                kind = "heater" if "heater" in wire else "fan"
                level = [(0.0, 1.0)] + [(t, 1 - v) for t, v in ev[kind].get(wire[kind], [])]
            elif net is not None and net == c["rail"]:
                level = [(0.0, 1.0 if c["lit_when"] == "high" else 0.0)]
            if level is None and c["lit_when"] == "always": level = [(0.0, 1.0)]     # lit from its rail alone; the net may be unnamed
            rail = c["rail"]; short = (rails_map.get(rail) or f"rail:{rail}").split(":", 1)[1]
            forced = board.get("rails", {}).get(short, board.get("rails", {}).get(rail))
            power = [(0.0, float(forced))] if forced is not None else [(t, v) for t, v, _ in sig.get(f"rail:{short}", [])] or [(0.0, 1.0)]
            if level is None or c["lit_when"] == "unknown": unknown.append(name); out[name] = (led, c, [[0, 0]]); continue
            lit = {"high": lambda a, b: a * b, "low": lambda a, b: (1 - a) * b, "always": lambda a, b: b}[c["lit_when"]]
            # a signal is first written a few milliseconds after power on: it holds from 0
            level, power = [(0.0, level[0][1])] + level, [(0.0, power[0][1])] + power
            out[name] = (led, c, thin(combine(level, power, lit), end))
    return out, unknown


def stacked(top, board_data):
    """A board and every board plugged into it, each with what reaches it from the others: simulator signals, wiring, rails, its place."""
    if "sockets" not in top: return [top]
    import sockets
    s = sockets.Stack(top)
    if s.problems: raise SystemExit("\n".join(f"{top['part']}: {p}" for p in s.problems))
    own = {}
    for path, n in s.nodes.items():
        q = board_data.find(n["board"]); q = q.with_name(f"{n['board']}.sim-nets.json"); own[path] = json.loads(q.read_text()) if q.exists() else {}
    out = []
    for path, n in s.nodes.items():
        e = n["entry"]; names = {c[k] for l in n["data"].get("leds", []) for c in l["channels"] for k in ("net", "rail") if c[k]}
        got = {"nets": {}, "rails": {}}; wires, rails = dict(e.get("wires", {})), dict(e.get("rails", {}))
        for net in names:
            for there, other in s.same(path, net)[1:]:
                for k in got:
                    if other in own[there].get(k, {}): got[k].setdefault(net, own[there][k][other])
                x = s.nodes[there]["entry"]
                if other in x.get("wires", {}): wires.setdefault(net, x["wires"][other])
                if other in x.get("rails", {}): rails.setdefault(net, x["rails"][other])
        b = {"part": e.get("part") or f"{top['part']}/{path}", "board": n["board"], "wires": wires, "rails": rails, "reached": got}
        if path and top.get("place") and n["m"]:                    # place and m: columns after each other against rows
            p = [top["place"][i::4] for i in range(4)]; m = sockets.times(p, n["m"]); b["place"] = [m[i][j] for j in range(4) for i in range(4)]
        elif not path and top.get("place"): b["place"] = top["place"]
        out.append(b)
    return out


def lamp(led, c, board, name):
    """The viewer's lamp entry, from the board's place in the model."""
    p = board["place"]; size = SIZES.get(led["package"]); h = size[2] if size else 1.0
    col = lambda i: p[4 * i:4 * i + 3]
    put = lambda v: [round(sum(col(j)[i] * v[j] for j in range(3)) + col(3)[i], 3) for i in range(3)]
    q = led["at"]; out = {"part": board["part"], "at": put([q[0], q[1], q[2] - h / 2]), "up": [round(x, 3) for x in col(2)],
                          "colour": c["on"]["color"], "off": led["off"]["color"], "signal": name}
    if c["on"].get("strength", 1) != 1: out["strength"] = c["on"]["strength"]
    if c["net"] == c["rail"] or c["lit_when"] == "always": out["rest"] = 1      # a power LED is on where nothing runs, too
    if size:
        w = [size[1], size[0], h] if round((led.get("rotation_deg") or 0) / 90) % 2 else size
        out["size"] = [round(sum(abs(col(j)[i]) * w[j] for j in range(3)), 3) for i in range(3)]
    else: out["radius"] = 1.5
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("events"); ap.add_argument("machine"); ap.add_argument("--vitamins", default=HERE.parent.parent / "3d-printer-vitamins")
    ap.add_argument("--model", help="models/NAME: write the lamps into its machine.json and motion.json (lamps on an end switch stay)")
    ap.add_argument("--run", help="a run.json.gz to add the leds to"); ap.add_argument("--out", help="write leds and lamps here")
    a = ap.parse_args()
    sys.path.insert(0, str(Path(a.vitamins) / "tools")); import board_data
    machine = json.loads(Path(a.machine).read_text()); machine = machine.get("machine", machine)
    sig, ev, end = read_run(a.events)
    leds, lamps, parts = {}, [], {}
    if a.model:                                                     # a board without "place" sits where its part does
        for p in json.loads((Path(a.model) / "motion.json").read_text())["parts"]: parts.setdefault(p["name"], p["m"])
    for board in [b for top in machine.get("boards", []) for b in stacked(top, board_data)]:
        path = board_data.find(board["board"]); data = board_data.load(path)
        np = path.with_name(f"{board['board']}.sim-nets.json"); nets = json.loads(np.read_text()) if np.exists() else {}
        nets = {k: {**board.get("reached", {}).get(k, {}), **nets.get(k, {})} for k in ("nets", "rails")}
        if a.model and board["part"] not in parts: raise SystemExit(f"{a.model} has no part {board['part']!r}")
        if not board.get("place") and board["part"] in parts: board = {**board, "place": parts[board["part"]]}
        got, unknown = resolve(data, nets, board, sig, ev, end)
        for name, (led, c, points) in got.items():
            leds[name] = points
            if board.get("place") and led["at"] and c["on"]: lamps.append(lamp(led, c, board, name))
            print(f"{name:40} {c['color']:8} {len(points):6} points" + ("   unknown: dark" if name in unknown else ""))
    if a.out: Path(a.out).write_text(json.dumps({"leds": leds, "lamps": lamps}, separators=(",", ":")) + "\n")
    if a.model:
        for name, indent in (("machine.json", 1), ("motion.json", None)):
            f = Path(a.model) / name; d = json.loads(f.read_text()); m = d["machine"] if name == "motion.json" else d
            m["lamps"] = [l for l in m.get("lamps", []) if "signal" not in l] + lamps
            f.write_text(json.dumps(d, indent=indent, ensure_ascii=False, separators=None if indent else (",", ":")) + ("\n" if indent else ""))
    if a.run:
        r = Path(a.run); run = json.loads(gzip.decompress(r.read_bytes())); run["leds"] = {**run.get("leds", {}), **leds}
        r.write_bytes(gzip.compress(json.dumps(run, separators=(",", ":")).encode(), 9, mtime=0))


if __name__ == "__main__":
    main()
