# Screens on the machines

Every lit dot comes from a display controller decoded from the simulated board's pins.
The viewer has no menu text, fonts or status icons of its own.

## Add a panel

Put this in the model's `machine.json` and regenerate `motion.json` as in [ADDING.md](../ADDING.md).
Keep the glass and knob as separate named parts if you join meshes.

```json
{
  "screens": [{
    "name": "lcd", "part": "LCD GLASS",
    "corners": [[-39,-1,19.8],[39,-1,19.8],[39,-1,-19.8],[-39,-1,-19.8]],
    "on": "#f0f6ff", "off": "#183cc8", "colourSource": "assumed",
    "dot": 0.92, "brightness": 1
  }],
  "knob": {"part":"KNOB","axis":[0,-1,0],"at":[90,-23,-28],"degrees":-18,"travel":1.5},
  "buzzerHz": 2000
}
```

These dimensions belong to the test rig. Measure the lit rectangle of a real module in the glass part's local millimetres.
List top left, top right, bottom right, bottom left as seen from the front. The viewer applies the part's home transform,
then follows its movement and visibility. The screen has its own light in both themes.

White on blue is **assumed** for both ST7920 and HD44780. A photo of the lit screen takes precedence.
Set the model's `on` and `off` to the observed colours and replace `colourSource` with the photo reference.
The model overrides the recording defaults. Dot fill and the active buzzer's pitch are also estimates here.

The optional knob is a fixed panel part. Give its centre and outward axis at the machine's home position,
signed degrees per detent and inward travel in mm. For the AVR simulator, put `note knob turn N` immediately
before `turn N` in the scenario to mark a turn. A click already logs `knob pressed`.

## Recording

`tools/pack_run.py` preserves the time of every changed picture and buzzer edge, including 2 ms clicks.
It prints the compressed size of each screen. The example contains 198 pictures in 240.3265 seconds,
273,582 bytes as JSON and 10,340 bytes gzipped. In the complete compressed run they add 10,887 bytes.
Keeping independent pictures makes seeking cheap in either direction.

- `run.screens.lcd` has `w`, `h`, optional `cell`, the palette and `frames` as pairs of seconds and base64.
  Each row has ceil(w / 8) bytes with the high bit on the left. The first row is the top.
  The last picture at or before the playhead holds until it changes. Before the first the backlight is blank.
- ST7920 uses a 128 by 64 grid. HD44780 uses 100 by 32 dots with `cell: [5,8]` and a gap between cells.
  The canvas uses eight texels per dot pitch and one pitch of margin. It updates only on a change of frame.
- `run.events` includes `[seconds,"beep",on,hz]`. Zero Hz denotes an active buzzer with its own pitch.
  Sound starts muted. Only forward playback after pressing the speaker button can sound a recorded pulse.
- `run.knob` contains `[seconds, signedDetents]` with zero for a press. Replay follows these inputs.
  For interactive turns and clicks, the local simulator supplies `SIM_LIVE` and accepts steps via its controls.

## Test printer

No suitable display part was identified in the six public models. The fixture is a small original Cartesian rig.
It uses the recording from Creality 1.1.6 running on the simulated 8-bit board. It contains no private CAD.
The menu opens at 10 s, moves to Prepare and back, then the whole small SD print runs.

From the viewer root with a fresh absolute output path in `OUT`, generate an isolated copy with
`node tests/panel/model.mjs "$OUT"`. Its viewer address is `view/?sim=panel`. Choose **LCD** under **Look at**.
`node tests/panel/check.mjs` checks forward and backward seeks, cells, the knob and opt-in audio.
Pass the original events.jsonl as the last argument to compare all frames and beep edges.
With PW and CHROME set for `tools/shoot.mjs`, run `bash tests/panel/shoot.sh "$OUT"` for phone and desktop
in both themes. Playwright answers requests from disk without a server.

To repeat the recording from the simulator tree with the viewer in site/ and a fresh OUT folder, run

```sh
parts/fw-sim-avr/sim/sim run ender-3 --scenario site/tests/panel/print.toml --out "$OUT"
sed 's/{NOZZLE}/200/g;s/{BED}/60/g' parts/fw-sim-avr/scenarios/gcode/small.gco > "$OUT/print.gcode"
python3 site/tools/pack_run.py "$OUT/events.jsonl" "$OUT/print.gcode" "$OUT/packed"
```

### Colour panels and browser checks

A screen track with `format: "rgb565be"` carries two bytes per pixel, high
byte first, red in bits 15–11, green in 10–5 and blue in 4–0. Frames are
base64 in row order just like monochrome screens. The viewer uses the recorded
colour directly, without the assumed LCD palette, margin or dot gaps.

The screenshot test covers the test rig and both Printrbot recordings in light
and dark at 1440×800, 1280×640 and 390×844. It seeks with the slider, checks
the control row and desktop panel fit, compares LCD dots, and counts Web Audio
starts before and after enabling sound.
