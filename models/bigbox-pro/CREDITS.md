# BigBox v1.1 Pro · Birch

BigBox by Greg Holloway and E3D, CC BY-SA 4.0

Recreation and guide by raykholo

Adapted from [E3D's BigBox by Bigbox3DP](https://www.thingiverse.com/thing:1521722), Greg Holloway and E3D. The authors of the original products have not reviewed this recreation. Brand names and the engraved case marks identify the machine. No trademark rights are granted.

The adapted model, new instructions and rendered illustrations are offered under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Retain attribution, identify changes and share adaptations alike. Original components retain the terms below.

## How to read the inventory

[inventory.csv](inventory.csv) names each body, occurrence, credit key and publication decision. [links.csv](links.csv) gives the files, linked seed names and source digests. Repeated parts share their seed's credit. [measured.csv](measured.csv) pairs the printed parts and panels with STEP slots and DXF files, including unused options. Paths below identify the local licence evidence. Only the public edition includes the public subset of these tables.

|Key|Author and work|Source and licence evidence|Decision|
|---|---|---|---|
|A|Bigbox3DP, Greg Holloway and E3D · BigBox v1.1.0 printed parts, BB_FRAME_M3_NUT_TRAP and DXF sheets including BigBox, Made in Britain and E3D front markings|inputs/bigbox/design/README.txt and LICENSE.txt, explicit CC BY-SA 4.0 in files/license.txt|Include. Separated imports, removed header metadata, closed profile gaps, layered faces, reproduced engraving, set colours and joints.|
|B|Bigbox3DP / E3D · X motor and idler carriages|inputs/bigbox/manual/downloads/printed-parts/README.md records the archived [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) grant|Include these individual files under their stated terms. They replace two open shells in A.|
|C|Printrbot · GT2 20 tooth pulley and screws, adapted by raykholo|inputs/library/LICENSE.md and Printrbot parts/NOTICE.md, CC BY-SA 3.0|Include configured pulley. Neither excluded Amphenol model is used.|
|D|raykholo · axial fans, radial blower, couplers, lead screws and nuts|inputs/library/LICENSE.md and Printer parts/LICENSE, [CC0](https://creativecommons.org/publicdomain/zero/1.0/)|Include with assembly lengths, fan depth and joints.|
|E|KiCad library contributors · component packages listed in links.csv|[packages3D](https://gitlab.com/kicad/libraries/kicad-packages3D), inputs/bought/board-parts/README.md, CC BY-SA 4.0 with library exception|Include positioned packages. The separately licensed USB-B model is unused.|
|F|raykholo · kit/parts/own rods and NEMA 17, catalogue hardware and all locally drawn additions|BigBox reconstruction, assembly scripts, catalogue.csv and options.mjs. New geometry and illustrations under the adaptation terms above|Include. Rods sized to fit. Motor internals, fasteners, loom, belts, clips, drive gear, reel and fluted sample are representations.|
|G|E3D · V6-175-ASSM, V6-175, V6-175-SINK, V6-175-BREAK, V6-BLOCK, V6-NOZZLE-175 drawings|inputs/bought/rumba/v6 PDF title blocks and inputs/bought/rumba/SOURCE.txt, [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/)|Exclude the 12 related bodies, even the ancillary cartridge, probe and liner details. No general commercial grant.|
|H|RepRapDiscount RUMBA layout reference, photographer and image rights unconfirmed|inputs/bought/rumba/SOURCE.txt records GFDL 1.2 for wiki text only. RRD-RUMBA_PCBLAYER.PNG supplies reference coordinates.|Exclude pictures, traces, pads and silk lettering. Include a plain local board with estimated packages and connector positions.|

## Electronics and pictures

The RepRapDiscount RUMBA ATmega2560, four plug-in driver boards, Full Graphic Smart Controller and SD interface, E3D PT100 amplifier, IR probe, heater PCB and WEHO S-400-24 supply are local representations (F, with E packages). The references are E3D Online's BigBox bill of materials, build pictures and H. There is no imported board layout or logo texture in the public files. Screen, labels and supply markings are reconstructed.

E3D Online's archived BigBox wiki is credited under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) unless individually marked, per inputs/bigbox/manual/NOTICE.md. The step sequence follows the subassembly and main assembly sections. All instructions and diagrams here were made for this model. No manual pages, original text or reference photographs are distributed. Reference filenames and rights are in the private pictures.csv.

The single picture.jpg is a local rendering by raykholo under CC BY-SA 4.0. The plain hot end is an independent visual approximation (F). No V6 geometry, board artwork, maker images or guide photographs are included. The shared viewer and guide player accompany the model unchanged. Three.js, OrbitControls and RoomEnvironment are by the Three.js authors under MIT, reproduced in view/lib/LICENSE-three.
