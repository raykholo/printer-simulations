# Corresponding source

Ecksbot by EckerTech, August 2012: <https://github.com/eckertech/ecksbot/tree/3aa1234577d6150ddb9be365742b67c07ddf60de>. Its README says "the ecksbot is released on the GPL license" and names no version. We use version 3, see COPYING. No warranty.

The editable form of this public model is supplied here in full. Download model.glb.gz, timeline.json.gz, motion.json, machine.json, origin.json, COPYING and edit_model.py into a directory of their own. `python edit_model.py unpack` writes the named parts and their places as machine.gltf and mesh.bin, and every step as timeline.json. `python edit_model.py pack` puts them back. Millimetres, Z up.

Our changes: screws, nuts and washers, bed and hot end details, electronic boards and plugs, switch levers, wiring, belts, movement, colours, a reduced display mesh and the build guide. maker-parts.csv lists all 95 parts of EckerTech's assembly with their measurements. The lever switches are adapted from Printrbot's and keep CC BY-SA 3.0, see CREDITS.md.
