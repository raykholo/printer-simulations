# Editable public model and assembly guide

SeeMeCNC Rostock MAX v3, adapted 2026-12-31. The modified model and guide are released under GNU GPL version 3, without warranty. See COPYING. The original hardware archive is [SeeMeCNC's September 2016 design](https://github.com/seemecnc/Rostock-MAX-v3/tree/7565734bc1b962a3cf26159bd01bd19f8cf28af3). See maker-parts.csv for the original filenames, occurrences, comparisons and changes.

The public mesh and guide data are supplied here in full. Download model.glb.gz, timeline.json.gz, motion.json, machine.json, origin.json, COPYING and edit_model.py together. Use a separate editing directory. With Python 3 run `python edit_model.py unpack` there. This extracts the named glTF components and matrices into machine.gltf and mesh.bin, and all step text, timing, cameras and part assignments into timeline.json. No account, CAD kernel or external tool library is required for extraction.

Use millimetres, Z up. Keep node and mesh numbering stable. Motion entries use zero-based node numbers and column-major matrices. Match a changed rest placement in the guide part matrix and motion entry. Keep machine.json in sync with the machine section in motion.json. The ten extra nodes in the guide show the stationary sleeve, tube and their cores. The motion file supplies flexible paths for the machine.

Run `python edit_model.py pack` to reassemble the two gzip files after edits. Keep stock.glb.gz as a relative link to model.glb.gz for the guide. The shared viewer source lives in the adjacent site view directory. No manufacturer illustration, manual or firmware is required for editing.
