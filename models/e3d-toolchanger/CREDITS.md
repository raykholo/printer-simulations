# E3D ToolChanger and Motion System, with four V6 Bowden tools

Recreation, shared under the GNU GPL version 3 or later, see [COPYING](COPYING). No warranty.

* **Design**: E3D-Online, the frame, bed, motion system, tool coupling, docks, Titans and V6 tools.
* **Assembly**: EdwardMakesThings, [E3D Tool Changer, Assembled](https://www.thingiverse.com/thing:3880296), version 2, which also supplied the bought parts.
* **Added by the Printer Museum**: joints and movement, plain shapes for bought parts, belts and 16-tooth pulleys, screws and washers, the wires with their plugs and sleeves, board lettering, the bed's grid, colours and the guide.

The order of the steps and the safety checks follow E3D's assembly guides by Dan Rock and Greg Holloway. The words are ours. None of E3D's pages or pictures is included, and no E3D or Duet logo is used.

## Editable form

Download model.glb.gz, timeline.json.gz, motion.json, machine.json, origin.json, COPYING and edit_model.py into a directory of their own. `python edit_model.py unpack` writes the named parts as machine.gltf and mesh.bin and every step as timeline.json; `python edit_model.py pack` puts them back. Millimetres, Z up. The CAD file is in the [museum's archive](https://github.com/printermuseum/archives/tree/main/brands/e3d/toolchanger/model).

## Where the model and the kit differ

Go by the parts in your kit. The assembly has some screws in another length than E3D's guides: panel screws 10 instead of 12 mm, the first Titan housing screw 12 instead of 10 mm, the latch stop 4 instead of 5 mm, three button screws 6 instead of 5 mm. The gear screw is M3 x 3 here and M4 x 3 in guide 08. Cable paths are ours and not a wiring diagram.

Some parts overlap in the assembly as published, and we left them alone: the XY and Titan motor housings, the electronics panel with the upright and the side panel, the dock pins with their docks.

Viewer: three.js, MIT, see view/lib/LICENSE-three.
