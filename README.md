# Printer simulations

3D printers in their own CAD, moved by their real firmware, in the browser: **https://raykholo.github.io/printer-simulations/**

![3DBenchy on a Printrbot Play](sims/printrbot-play-benchy/picture.jpg)

- The firmware is the real one, running on a simulated control board. The recording holds what the motors did, not what the G-code asked for.
- The model comes from the printer's CAD. Every part follows the joint it has there: screws and pulleys turn at their real ratio, the switch lever moves when the arm reaches it.
- The plastic is drawn from the G-code's lines. Each appears when the simulated extruder motor has pushed that line's filament.
- Fans turn when the firmware switches them on, about ten times slower than real ones so you can see it.

Turn and zoom the printer, hide the covers, follow the nozzle, press a line of G-code to jump there.

## Use it in your page

```html
<iframe src="https://raykholo.github.io/printer-simulations/view/?sim=printrbot-play-benchy&embed=1" width="100%" height="560" style="border:0" title="Printrbot Play printing a 3DBenchy"></iframe>
```

`?model=NAME` instead of `?sim=NAME` gives the machine alone, with a slider for each axis. `&t=SECONDS` and `&speed=N` set where and how fast it starts.

## Add a printer or a print

See [ADDING.md](ADDING.md).

## Licences

| What | Licence |
|---|---|
| Viewer and tools | MIT ([LICENSE](LICENSE)) |
| `models/engravinator` (the build guide) | [The Engravinator](https://github.com/ManiacalLabs/Engravinator) by Maniacal Labs (Adam Haile, Patrick Connelly), [CERN OHL 1.2](https://ohwr.org/cern_ohl_v_1_2.txt), changed: put together in CAD with screws, wiring and electronics added. Photos by Maniacal Labs from their [build guide](https://github.com/ManiacalLabs/Engravinator.com), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); the steps are written after that guide and carry the same licence |
| `models/printrbot-play` | Printrbot's CAD of the Play, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), changed: screws, cables, belts, spring and fans added, joints made; the board's copper and print drawn from Printrbot's own [Printrboard files](https://github.com/Printrbot/Printrboard) (CC BY-SA 3.0). The #4-20 screws, spacers, insert and press-in nuts are catalogue models (McMaster-Carr, PEM), under their makers' terms. Same licence, **except** the USB and microSD connectors: models by Amphenol Communications Solutions, 10118194-0001LF and 114-00841-68, from their product pages, Amphenol's copyright |
| `models/dice`, `models/dice-airbrush` | DICE by René Jurack, [CC BY-NC-SA](https://creativecommons.org/licenses/by-nc-sa/4.0/), changed: joints, screws and wiring added. Non-commercial use only. V6 and Titan by E3D. Cohesion3D Mini designed by Ray Kholodovsky, Cohesion3D, CC BY-SA 4.0 |
| `models/printrbot-go-large` | Printrbot's cutting drawings of the Go Large (1408) by Brook Drumm, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), changed: put together from the flat sheets, with motors, hot ends, screws, belts and wiring added; the boards drawn from Printrbot's own [Printrboard](https://github.com/Printrbot/Printrboard) and Extrudrboard files (CC BY-SA 3.0). Same licence |
| `models/printrbot-lc` | Printrbot's laser cutting drawings of the LC (1308) by Brook Drumm, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), changed: put together from the flat sheets, with screws, bearings, belts, gears and wiring added after a photo; the board drawn from Printrbot's own [Printrboard files](https://github.com/Printrbot/Printrboard) (CC BY-SA 3.0). Same licence |
| `models/simple-metal` | Printrbot's CAD of the Simple Metal (1403), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), changed: rebuilt with screws, cables, belts and fans, joints made; the board drawn from Printrbot's own [Printrboard files](https://github.com/Printrbot/Printrboard) (CC BY-SA 3.0), with simplified USB and card sockets. Bought parts are shown as catalogue shapes. Same licence |
| `models/reprap-darwin` | CAD of the Darwin by Ed Sells and the RepRap project, [GPL 2.0 or later](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html), changed: joints added by the Printer Museum, colours by us. Same licence. Source: the [design file](https://github.com/printermuseum/archives/tree/main/brands/reprap/darwin/model). |
| `models/reprap-mendel` | CAD of the Mendel by Ed Sells and the RepRap project, [GPL 2.0 or later](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html), changed: screws, bearings, motors, wiring, joints and colours added by the Printer Museum. Its Gen3 boards by the RepRap Research Foundation and MakerBot Industries, GPL 2.0, from the [museum's boards](https://github.com/printermuseum/boards). Same licence. Source: the [design file](https://github.com/printermuseum/archives/tree/main/brands/reprap/mendel/model). |
| `models/reprap-huxley` | CAD of the Huxley by Ed Sells and the RepRap project, [GPL 2.0 or later](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html), changed: joints added by the Printer Museum, colours by us. Same licence. Source: the [design file](https://github.com/printermuseum/archives/tree/main/brands/reprap/huxley/model). |
| `models/thing-o-matic` | MakerBot Industries' drawings of the Thing-O-Matic and its Generation 4 boards, [GPL 3.0](https://www.gnu.org/licenses/gpl-3.0.html), as MakerBot's specification sheet and the boards say, changed: put together from the flat drawings; screws, belts, cables, print head details and joints added by the Printer Museum; the Arduino Mega from Arduino's reference design (CC BY-SA). Same licence. Source: the [design file](https://github.com/printermuseum/archives/tree/main/brands/makerbot/thing-o-matic/model). |
| `models/ultimaker-original` | Ultimaker's CAD of the Original, [CC BY-NC 3.0](https://creativecommons.org/licenses/by-nc/3.0/): **no commercial use**, changed: joints, cables, screws and belts added by the Printer Museum; the shield 1.5.7 and the controller panel drawn from Ultimaker's own board files in the same [UltimakerOriginal repository](https://github.com/Ultimaker/UltimakerOriginal). Same licence, **except** the Arduino Mega 2560, by Arduino, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Bought parts are shown as catalogue shapes |
| `models/lulzbot-mini-2` (also the build guide) | Aleph Objects' CAD of the LulzBot Mini 2, [release 2.0.7](https://download.lulzbot.com/Mini/2.0.7/), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), changed: joints, belts, wiring, screw threads, colours, reel and print on the bed added, two bearing holders and the tool head in LulzBot's later versions; the wiring is estimated. Einsy Retro board from UltiMachine's files, CC BY-SA, its reset switch drawn as a plain shape. The order of the build guide is ours, not the factory's. Same licence |
| `models/mendelmax` (also the build guide) | MendelMax 1.0 by Maxbots, STEP file of [thing 12645](https://www.thingiverse.com/thing:12645), with the Prusa Mendel iteration 2 carriage by Josef Průša and the extruder by Wade Bortz and Greg Frost. No licence statement found in the MendelMax files. Joints, belts, boards, wiring, supply, reel and colours added by us, partly estimated. The order of the build guide is ours |
| `models/orca-v0-2` (also the build guide) | ORCA 0.2 by Mendel-parts (Gubbels Engineering), 2011. No licence statement found in the files. Joints, belts, screw threads, wiring, supply, reel and colours added by us, partly estimated. Guide in our own words and pictures, in the order of the maker's manual |
| `models/orion` (also the build guide) | SeeMeCNC's CAD of the [Orion Delta](https://github.com/seemecnc/Orion_Delta), assembly 87999, 2013, "free to use/modify/share as you like". Heated bed by partdaddy, open-source hardware with attribution. Cross head screws, nuts and washers from the Printer Museum parts, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Controller parts, belts, wiring, reel and colours added by us, partly estimated. The order of the build guide is ours. Every part: `models/orion/CREDITS.md` |
| `models/lulzbot-mini` (also the build guide) | LulzBot's own assembly of the [Mini](https://devel.lulzbot.com/mini/Gladiola/Assembly/) and its [1.04 release](https://download.lulzbot.com/Mini/1.04/), Aleph Objects, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Mini RAMBo by UltiMachine, CC BY-SA 4.0. Joints, wiring, threads, colours, fitted hardware and the guide are ours. Credits: `models/lulzbot-mini/CREDITS.md` |
| `models/ultimaker-2-plus`, `models/ultimaker-2-ext-plus` (also the build guides) | Ultimaker's mechanical release of the [Ultimaker 2 Extended+](https://github.com/Ultimaker/Ultimaker2ExtendedPlus/tree/2c9bd49dd562e6d5974d0ed5b4fb57d2ee41cb5e), 2016, and the shorter panels of the [Ultimaker 2](https://github.com/Ultimaker/Ultimaker2). [CC BY-NC 3.0](https://creativecommons.org/licenses/by-nc/3.0/): these two models and guides are for non-commercial use only. Fitted hardware, wiring, colours, movable axes and the guides are ours. Credits: `models/ultimaker-2-plus/CREDITS.md` |
| `models/e3d-toolchanger` | CAD by E3D-Online (parts) and EdwardMakesThings (assembly), [GPL 3.0 or later](https://www.gnu.org/licenses/gpl-3.0.html), changed: joints added by the Printer Museum, catalogue hardware replaced by plain shapes. Same licence. Source: the [design file](https://github.com/printermuseum/archives/tree/main/brands/e3d/toolchanger/model). |
| 3DBenchy | public domain, by Creative Tools and NTI Group |
| `view/lib` | three.js, MIT ([its licence](view/lib/LICENSE-three)) |
