# LEDs on the boards

How a board's LEDs get from a design and a simulator run into the viewer, and how they should look.

## The data, four layers, each fact once

| Layer | Where | What |
|---|---|---|
| LED type | `led_types` in `<board>.board-data.json` | package, lens, `off {color, opacity}`, `on.<colour> {color, strength}` |
| Board | `leds[]` in the same file | body name, place, and per channel colour, net, rail, `lit_when` |
| Printer | `machine.boards[]` in a model's `machine.json` | which board, where it sits, how it is wired (`NC`/`NO`), which output drives what |
| Run | `run.leds` | per lamp `[seconds, light 0..1]` |

`tools/leds.py` turns layers 1 to 3 plus a simulator's events into layer 4 and the `lamps` entries. Its head has the file format.

    python3 tools/leds.py events.jsonl sims/NAME/sim.json --run sims/NAME/run.json.gz --out leds.json

## From light to picture

- `light` is linear: a 40 % PWM duty is 0.4. Linear colour = `light * strength * on.color` (decoded from sRGB), then the renderer's sRGB output curve.
  That makes 50 % look about three quarters as bright, which is how the eye sees it. **No other gamma.**
  `view/viewer.js` now does `vL = pow(lit, .45)` and then applies the sRGB curve again in the halo, pool and lens shaders, so dim values read too bright:
  use `vL = lit` wherever the result still goes through `colorspace_fragment`.
- Faster than 60 Hz is already averaged in the data. Slower blinking is real on and off.
  Faster than real time, a lamp shows its mean over the time one frame covers (the viewer's 60 ms window does this: at 500x a blink shows its mean).
- On and off are instant.

## The look

1. **Unlit:** the lens at `off.color` with `off.opacity`. A clear chip LED is a pale yellow-white dot (the phosphor or die seen through the lens),
   not a dim version of its lit colour. A tinted through-hole LED keeps its tint.
2. **Lit lens:** emissive in the on colour, with a small core about a third of the lens wide, mixed some 40 % towards white. No bloom on the whole chip.
3. **Halo:** soft, additive, in the on colour, about 4 lens widths, never under 3 px (so it is still seen on the whole printer) and never over 48 px.
   Depth tested, so parts in front hide it. It is drawn in the 3D canvas only, under all HTML: it cannot cover text there; keep in-canvas labels
   in a layer drawn after the halo.
4. **Light on the board:** a flat pool about 5 lens sizes across on the face the LED sits on, strongest next to the lens, at most about half the lens's brightness.
5. **Light and dark page:** on a light background additive light disappears into white. Cover a little as well (premultiplied alpha, as now) and keep the
   core saturated. Check both themes with a red and a yellow-green lamp over a white part.
6. **Fast playback:** brightness is a smooth number, so nothing flickers. Don't threshold it.

## Lit colours

| Type | `on.color` | Why |
|---|---|---|
| red (AlInGaP, ~625 nm) | `#ff2a14` | deep orange-red, what a red indicator looks like lit |
| amber (~605 nm) | `#ffa200` | between orange and yellow |
| orange (~610 nm) | `#ff8a00` | redder than amber |
| yellow (~590 nm) | `#ffc400` | warm; a pure sRGB yellow looks greenish beside it |
| old green, GaP or AlInGaP (565 to 570 nm) | `#a6ff1f` | clearly yellow-green: the classic indicator |
| pure green, InGaN (~525 nm) | `#14ff7a` | blue-green, much brighter and cooler than the old one |
| blue (InGaN, ~470 nm) | `#1f8cff` | 470 nm is outside sRGB; this keeps the hue and some green so it isn't ink blue |
| white (blue die + phosphor) | `#f4f6ff` | slightly cool |

The exact colour of each LED on each board is in its board data, with the source in the `.notes.md` beside it. A colour nobody has proven is
`"unknown"` and drawn unlit. One exception is marked in the notes as assumed: the Printrboard's power LED is taken as green (yellow-green) until
its owner checks a powered board.

## What the simulators record

| Simulator | `signal` events |
|---|---|
| RepRapFirmware, Duet 2 | stop inputs `xstop ystop zstop e0stop e1stop`, heater pins `bedheat e0heat e1heat` (**low = heating**), `diag`, rails `rail:VIN rail:5V rail:3V3 rail:USB` |
| Klipper | every switch, heater and fan pin of the machine file by processor pin (`PC0`; heater high = heating on the SKR), and the same rails |
| 8-bit Marlin, STM32 Marlin, Bambu | none yet |

The DueX5's E2 to E6 outputs are not recorded (nothing is wired to them on our printers): its LEDs stay dark.

## The Printrbot Play example

`sims/printrbot-play-benchy` runs Klipper on a simulated **SKR Mini E3 V2**, but the Play's own board, the one in the CAD, is a **Printrboard**.
The Printrboard has one LED, power. So on the Play's model: draw that one LED, lit while powered, and nothing that follows switches or heaters.
The SKR's seven LEDs can only be shown on a model that has an SKR as its board. A Play with the SKR fitted would need the SKR's part in the CAD.

To have the simulated board and the one in the CAD the same, record the run with the 8-bit simulator instead: its
`printrbot-play` machine already runs the Play's stock firmware on an AT90USB1286 (`sim/sim run printrbot-play`).
It writes no `signal` events, and the Printrboard's LED needs none.
