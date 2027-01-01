# Add a printer or a print

Two folders and a line in `simulations.json`, in a pull request.

## 1. The model: `models/NAME/`

| File | What |
|---|---|
| `model.glb.gz` | gzipped glTF binary, one node per part |
| `motion.json` | the machine's axes and one rule per part |
| `picture.jpg` | square, 480 x 480 |
| `origin.json` | recreation or mod, and what the check against the maker's files found |

`motion.json` has `machine` and `parts`. All lengths are in the CAD's millimetres, Z up.

- `machine.axes.x` (also `y`, `z`): `dir` the direction the part slides, `zero` the joint's value when the firmware says 0, `sign` 1 or -1, `limits` of the joint, `deg_per_mm` the motor pulley's or screw's turn, `start` the position when switched on. `e` has only `deg_per_mm`; with `limits` it gets a slider too.
- `machine.nozzle`: the nozzle tip with every joint at 0 (leave it out if there is none). `head`: the axes that move the nozzle, `["x", "z"]` if not given; the others move the bed. `follow`: another text for the "Follow the nozzle" button. `front`: degrees to turn the views if the front doesn't face -Y.
- `machine.switches`: end switches with a lever that moves: `axis`, `lever` and `button` (part names), `rides` (axes that carry the switch), `per_mm`, `offset`, `max` (lever degrees = per_mm x joint + offset, from 0 to max), `press` `{dir, per_deg, offset, max}` (how far the lever pushes the button).
- `machine.screens` and optional `machine.knob` attach a recorded LCD and its controls to named parts. See [tools/SCREENS.md](tools/SCREENS.md) for the glass corners, colour sources and example.
- `machine.lamps`: lights on parts, such as a probe's or the LEDs of a board. `part`, `at` (the lens's centre with every joint at 0), `colour`, and `radius` for a round lens or `size` `[x, y, z]` for a chip. `up`, the way the board faces, lets it light the board round it. What turns it on: `switch` (`"z"`: lit while the firmware sees that switch pressed) or `signal`, a name in the run's `leds`, a list of `[seconds, brightness 0 to 1]` where each brightness lasts until the next. `off`: the lens's colour when dark; `strength`: 1 if not given. `rest`: the brightness on the model's own page, where nothing runs.
- `machine.boards`: the control boards and how this printer is wired; `tools/leds.py` turns them and a run into `lamps` and the run's `leds`. See [tools/LEDS.md](tools/LEDS.md).
- `machine.views`: more buttons in the row that says where to look from: `{"Board": {"part": "ELECTRONICS BOARD", "dir": [0.25, -0.35, -1], "hide": ["Covers"]}}`. `dir` points from the part to the eye, `hide` puts groups of `show` away.
- `machine.clear`: the "Clear nozzle view" tick box: `{"hide": ["Covers"], "names": "^Lower fan"}`, the groups of `show` and the other parts that hide the nozzle on this printer. `tools/clear_view.py models/NAME` lists what stands in the way. Every printer with a print should have it; `&clear=1` in the address starts with it on.
- `machine.belts`: a belt clamped to the carriage or the bed. `name` (one part), `axis`, `along` and `across` (0, 1, 2 for X, Y, Z: the way it runs, and the way its two runs lie apart), `ends` (pieces `[from, to]` along it that are clamped and move with the axis), `middle` (between the two runs), `back` (`[from, to]` across, the run that goes the other way). The viewer draws the 2 mm teeth.
- The guide reads `stock.glb.gz`. If that would be the same file as `model.glb.gz`, leave it out and put `"guide_model": "model"` in `machine.json`.
- Optional in the timeline: `part_numbers` `{"part name": "maker's number"}` shown under the name on its tile, `"printer": true` for a link from the guide to the printer page.
- Optional on an entry of `sources`: `"own": true` for steps we worked out from the model ourselves. The guide then shows only its `by` text, without a page and step.
- Optional extras, each its own small module: `belts[]` with `pitch` in mm, `only` (points above this value across follow the clamp) or `phases` (real teeth, `view/teeth.mjs`); `machine.sleeve` (a cable sleeve that bends with X and Z), `machine.tape` (bands round parallel leads), `machine.narrow` (an axis with less room when another stands high), `machine.opening` `{center, height, width, depth, dir}` for the first view, `machine.put_away` (names of `show` that go away as soon as an axis is moved, such as a printed bowl), a delta with `towers[].pairs` (`view/arms.mjs`), cables with `bow` and `length` (`view/bowline.mjs`), `routedBelts[]` with `centres` (`view/clamped.mjs`), `threads[]` with `"ribbon": true` when the mesh has its thread already.
- `machine.fans`, `heaters`, `show` (groups that can be hidden: `names`, a regular expression on part names, or `paths`, one on the assembly path), `credit`, `note`. Empty groups don't show.
- Only for the tool: `replace` (plain shapes for parts you may not share) and `paint` (colours for CAD that has none).
- `parts[]`: `n` node, `name`, `m` its place (16 numbers, column by column), `slide` the axes it slides with, `spin` `{by, axis, at, rate}` if it also turns, with `also` `{axis: rate}` if a second axis turns it too (CoreXY).

`tools/build_model.py` writes both files. It needs the machine exported at home and once more with each motor turned a little (`tools/poses.py` does that with [SolidCraft](https://solidcraft.io)), finds each part's rule from the difference and checks it against the CAD's own places. Any other CAD program that exports GLB works the same way.

Cables between moving parts: give the design a SolidCraft route with a length, then `tools/cables.py` saves its shape at 17 places of the axis as `cables.json` beside `machine.json`. The viewer blends between them. Leads that ride along whole go in `machine.json` under `rides`, with the axes that carry them.

`boards` can have `"artwork": {"folder", "size", "padHeight"}`: `top.webp` and `bottom.webp` in that folder (height, roughness, ink and coverage of a real board's copper, mask and print) take the place of the board's flat faces; `view/board.js` draws them. `occurrence_names` is a regex of paths whose parts take the name of their place instead of their body's, for shared screws and ties.

Every wire must reach its part at both ends. `machine.json` says under `wires` what each one ends in: `{"are": regex of the wires' names, "gap": 0.5, "ends": [[regex of wire names, regex of the parts at one end, regex of the parts at the other end], ...]}`. `tools/wire_ends.py MODEL_DIR` measures both ends of every wire in the packed model, in three places of the machine; `tools/build_model.py` runs it and gives no model if a wire ends in the air. `--list` shows the parts nearest to each end, to write the rules from.

### Recreation or mod

A model is one of two things, and its page says which:

- **Recreation:** every part of the maker has the maker's shape. Holes, slots, pockets and cuts the maker didn't make are not in it, also not to clear an overlap, seat a screw or pass a wire. If two parts of the maker's own file touch, write it down and leave it. Bought parts (screws, bearings, motors, boards, belts) may be truer than the maker drew them.
- **Mod:** somebody's changes, with their name, on top of a recreation. The maker's name stays on the original.

`origin.json` holds the result of measuring the published model against the maker's own files: how many of the maker's parts are unchanged, and for every difference what it is and the evidence for it (the maker's file, photo or text, the owner's photo, a datasheet). "We needed room" is not evidence. `tools/validate.mjs` and `tools/pages.py` refuse a model without it, and one that was changed after the check.

## 2. The print: `sims/NAME/`

| File | What |
|---|---|
| `run.json.gz`, `print.gcode.gz` | made by `tools/pack_run.py EVENTS.jsonl PRINT.gcode sims/NAME` |
| `sim.json` | `title`, `model`, `about`, `speed` (left out: real time), `colour` of the filament |
| `picture.jpg` | 960 x 600 |

Only when the machine needs it, in `sim.json`: `"colours":["#…",…]` one per nozzle; `"dcExtruder":true` when M101 and M103 switch the extruder motor; `"conveyor":{"start":s,"end":s,"ramp":{…}}` when a belt carries the part out; `"firmwarePage":true` with a `firmware.html` beside it. In `machine.json`: `"tools":[{"nozzle":[dx,dy,dz]},…]` for several nozzles, `"signal"` on fans that share one output, `"wood"` for plywood, `"threads"` to have screw threads drawn on smooth lead screws and bed sensors (see `view/thread.js`), `"finishes"` for real surfaces: plain bare metal (`aluminium`), `brushed` only where a photo of the real part shows the lines, polished metal, powder coat, printed plastic, clear acrylic (see `view/finish.js`).

**Real colours and surfaces, always.** Every part has the colour and surface of the real one, taken from photos of the machine. A frame in the design program's plain grey is not finished. A bed sensor shows the thread on its barrel: `node tools/sensors.mjs models/NAME` finds smooth ones and the site's check refuses them. Never put a picture of something else on a page to fill a gap. In `simulations.json`, `"covers":true` keeps the covers on in the card.

`EVENTS.jsonl` has one JSON object per line, from any simulator, or logged from a real printer:

```
{"t": 12.34, "kind": "axis", "axis": "x", "pos": 41.02}
{"t": 12.34, "kind": "heater", "heater": "extruder", "temp": 205.1, "duty": 0.4}
{"t": 12.34, "kind": "fan", "name": "part", "duty": 1}
{"t": 12.34, "kind": "endstop", "name": "x", "pressed": 1}
{"t": 12.34, "kind": "motor", "motor": "x", "on": 1}
{"t": 12.34, "kind": "serial", "dir": "from", "text": "ok"}
```

Positions every 15 to 40 ms make a smooth picture. The tool prints how far the motors were from the G-code; more than a few tenths of a millimetre means the recording and the file don't belong together.

## 3. Look at it

```
python3 -m http.server
```

Then open `http://localhost:8000/view/?sim=NAME`.

Each simulation and model has its own page, `sims/NAME/` or `models/NAME/`, so that a link to it shows its own picture. After adding yours to `simulations.json`, with the server still running: `node tools/cards.mjs http://localhost:8000 NAME`, then `python3 tools/pages.py`.

## 4. Run the Play with your own firmware

Open the [Printrbot Play](models/printrbot-play/) or either Play recording.
On a phone, scroll below the printer and unfold **Firmware**. On a larger
screen, choose **Firmware** in the right panel. Press **Run the real firmware**
and choose a Rev F Play 1.0 Intel HEX file built from `Play/source` in
[Printrbot’s repository](https://github.com/Printrbot/printrboardmodernmarlin).
Your files stay in the browser. You don’t need a printer.

Press **Print example** to watch four layers print, or choose your own
G-code and press **Print file**. **Fast** runs as fast as your device can
manage. **Restart** clears the bed. **Back** returns to the model or recording.

When updating `view/live/`, run `python3 tools/pages.py` and then
`python3 tools/pages.py --check` to refresh and check the file addresses.
Serve `.mjs` as JavaScript and keep firmware and saved board settings out of
the site. The worker compiles instructions into JavaScript functions.

## Before you send it

- You may publish the CAD files, and `credit` says whose they are and under which licence.
- No Wi-Fi passwords, addresses or names in the G-code or the messages.
- No meshes from part catalogues that forbid sharing. `replace` in `machine.json` swaps them for plain shapes.

### Optional model settings

- `pack_normals: true` stores normalized signed bytes with four-byte stride
  (KHR_mesh_quantization). Positions stay float32. The viewer expands normals before
  transforming them. Other models keep their original encoding.
- `ride_groups` maps name patterns to axis lists for sets of wires. An exact
  `rides` entry wins. A redraw in CAD need not have a moving node transform.
- List hollow live cables by name under `wires.hollow` to test their end rims
  against adjoining sleeves. Include inner strands among the possible contacts
  for incoming leads.
- In `boards[].artwork`, `faces` lists CAD body name prefixes for surfaces
  replaced by artwork (default PCB and Silk). With `omit_faces: true`, those
  triangles stay out of the download. Use only for exclusive surface materials.

Run `npm run validate` to check the models and recordings and `npm test` for
the panel, Play and LED tests. The Python LED suite looks for the sibling
3d-printer-vitamins checkout or the folder in `VITAMINS`.

### Suspended cables and routed belts

For a two-axis cable, replace the top-level axis fields in a cables.py job with
`"grid":[{"by":"x","from":0,"to":90,"joint":1,"deg_per_mm":1,"steps":7},{"by":"y","from":0,"to":80,"joint":2,"deg_per_mm":1,"steps":7}]`.
The first axis selects rows, the second selects columns. Both displace
the end selected by `start_moves`, unless overridden on the axis. Use
`sign:-1` on an axis where increasing joint values move toward negative
coordinates. Optional `samples` is a path pattern like `xy{i}.glb`
for existing exports in row-major order, with named cable meshes in
machine coordinates. The output stores the ticks under `grid[].at` and
a polyline per cell in `lines`. The viewer and wire check use the same
bilinear blend. Test lengths inside cells as well as at the samples.
Run `node tests/routes.mjs` to compare Play cable geometry with the original.

A `routedBelts` entry describes an open 6 mm GT2 belt. Provide `name`,
`colour`, centre height `z`, pitch line `length`, tooth side `sign` (1
for left, -1 for right) and `path`. Each point is [x,y,dx,dy] in mm
with the last two values set to 1 for axes carrying that point and 0
for fixed coordinates. Include the curves around idlers in the path.
The two clamps must keep the total length constant.

Use `spins` keyed by body name for an explicit spin rule in build_model.py
when a rotor is part of its housing in CAD. A lamp with `always:true`
and a unique signal name stays on in both model and recording views.

For active-high recorded outputs, `pack_run.py --signals led1,led2,led3,led4,play`
copies those named signal events to `run.leds`. A lamp with `heater` set to a
heater name follows its duty when the run has no separate LED track.

## Links

Share `sims/NAME/` or `models/NAME/`, with `?t=SECONDS` for a moment: each of those pages has its own preview picture. `view/?sim=NAME` goes on to that page by itself; only a page inside another page (`&embed=1`) stays there. Every new simulation or model needs its own `card.jpg` from `tools/cards.mjs`; `tools/pages.py` stops without one.

`machine.siblings` {key: title}: a menu under the title to switch between versions of one printer. `machine.ultimaker` loads `view/ultimaker/`: belts whose own teeth run round, clips that follow the head's sleeve, the vase and spool of the Ultimaker 2 family; cable samples come from `lines.bin.gz`.
`machine.miniSkin` loads `view/skinned.mjs`: joints, skinned wires and chains keyed per axis inside the glTF (LulzBot Mini).
`machine.special`: rules of one printer (`view/kossel/`, `view/tiny-m.mjs`). `machine.palettes`: colour choices (`view/palettes.mjs`). A cable grid may have three axes.
