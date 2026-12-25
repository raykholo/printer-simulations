# Screens on the machines

The pixels are what the simulated firmware sent to the display controller, decoded by a model of that controller
(ST7920, HD44780). Nothing is drawn from an imitation of the menu.

## The data

The simulator logs `{"t", "kind": "screen", "name": "lcd", "w", "h", "frame", "cell"?}` when the picture changes, and
`{"t", "kind": "beep", "name": "buzzer", "on", "hz"}`. `tools/pack_run.py` puts them in the run:

    run.screens = {"lcd": {"w": 128, "h": 64, "frames": [[seconds, base64], ...]}}
    run.events  has [seconds, "beep", on, hz]

A frame is 1 bit a dot, rows from the top, `ceil(w / 8)` bytes a row, the high bit is the left dot.
The frame at time `t` is the last one with `seconds <= t` (binary search). Before the first one the screen is blank.

| Controller | `w` x `h` | |
|---|---|---|
| ST7920 (RepRapDiscount full graphic, Creality CR-10 and Ender 3) | 128 x 64 | one even dot grid |
| HD44780 20 x 4 | 100 x 32, `cell: [5, 8]` | 20 x 4 cells of 5 x 8 dots with a gap between cells |

## Where it sits in a model

Proposed entry in a model's `machine.json` (no model has a screen part with it yet):

    "screens": [{"name": "lcd", "part": "LCD GLASS",
                 "corners": [[x,y,z], [x,y,z], [x,y,z], [x,y,z]],   // lit area in the part's coordinates: top left, top right, bottom right, bottom left, as read by the user
                 "on": "#eef4ff", "off": "#1a3cc0", "dot": 0.92, "brightness": 1.0}]

## Drawing it

1. A canvas texture, not the 1-bit data itself: each dot is `S` texels (S = 8), of which `round(S * dot)` are filled and the rest
   is left in the backlight colour. That gives the gaps between dots.
2. For cells, place dot `k` at `k + floor(k / cell)`: one empty dot pitch after every cell, across and down. Unlit dots of a cell
   are faintly visible on the real glass (draw them 3/4 `off` + 1/4 `on`); between cells there is nothing.
3. A margin of one dot pitch of `off` around the area. The quad has the four corners above, the texture its full canvas.
4. `magFilter = NearestFilter` (no smeared dots close up); `minFilter = LinearMipmapLinearFilter` with mipmaps (no moire far away).
5. The backlight is its own light: an unlit (basic) material, colour times `brightness`, not shaded by the scene, sRGB texture.
   None of these three screens has backlight or contrast control in the firmwares simulated here: it is on whenever the board has power.
6. Update the texture only when the frame index changes.

`sim/screen.py` in the simulator draws the same picture and is the reference.

## Input

Only a live simulation can answer a hand: the viewer's replay is a recording. `sim live MACHINE` reads one step a line:
`turn N` (knob, N detents), `click`, `card 0|1`, `press PIN SECONDS`. A knob in the viewer would send these.

## Not settled

- **Colours.** White dots on blue is assumed for all three. It needs a photo of each lit screen (`boards/README.md` in the
  vitamins repository lists them).
- The lit area and dot size must come from the model or the module's drawing; none has been measured here.
