# Rostock MAX v2 source · 31 December 2026

SeeMeCNC designed the printer. These links identify the source revisions
used for the kit. The source register gives the individual drawing paths.

* [RostockMAXv2](https://github.com/seemecnc/RostockMAXv2/tree/cac0cde9e6110313d3af7a23fb37a28aa325bab1) — CAD_FILES/STL and REV4 cut sheets.
* [RostockMAX](https://github.com/seemecnc/RostockMAX/tree/6387636202ac739f5bd51ad106bb3e5a9a2755dd) — CAD_FILES/STLs and IGES, including 68303 and 68309.
* [Orion Delta](https://github.com/seemecnc/Orion_Delta/tree/b9d941266f76f50b008c7c161b50c4f5ea3d7691) — common head and bearing drawings.
* [Onyx](https://github.com/seemecnc/Onyx/tree/9fd06bd6e96684996aff742401b51cf5e7371009) — 58742 revision 5 outline and drill coordinates.

The project contributors assembled the 2014 roller kit from positioned
and loose parts, fitted the matching deck, placed six arms, repaired
mesh seams and added separate hardware, wiring, roof lettering, display
characters and estimated electronic assemblies. The board layouts are
replaced by diagrams. The build tessellates the surfaces, splits face
normals and applies colours, motion and assembly instructions. The
[register](part-credits.csv) records dimensions, pose differences and
replacements. The name across the lid identifies the original product.

The editable form of this public model is supplied here in full. Download model.glb.gz, timeline.json.gz, motion.json, machine.json, origin.json, COPYING and edit_model.py into a directory of their own. `python edit_model.py unpack` writes the named parts and their places as machine.gltf and mesh.bin, and every step as timeline.json. `python edit_model.py pack` puts them back. Millimetres, Z up. See [CREDITS.md](CREDITS.md) and [COPYING](COPYING).
