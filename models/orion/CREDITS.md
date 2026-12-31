# SeeMeCNC Orion Delta · side feed

## Machine and boards

SeeMeCNC designed and published the Orion. The source is the SeeMeCNC Orion_Delta repository at b9d941266f76f50b008c7c161b50c4f5ea3d7691. The assembly is CAD/IGES/87999 ORION.IGS, exported on 2 October 2013. The archive README.txt says the files are “free to use/modify/share as you like”. This is the maker's permission. The archive specifies no named hardware licence.

* [Maker parts](maker.csv) gives each solid, part name, individual file, file digest, author or publishing organisation, permission and disposition. [Assembly references](references.csv) includes the other occurrences, including hardware without individual files. SeeMeCNC supplied these representations of the purchased items. Their suppliers are not credited as authors of separate CAD files. The three tower motors use the supplied extruder motor shape by dimensional analogy.
* **ORION heated bed** by partdaddy. Source ORION HEATED BED.IGS, assembly item 27. HEATED_BED/README.md says “Released as open-source hardware with attribution”. The revision of the PCB is uncertain.
* **RepRapDiscount Smart Controller**, LCD, dial, beeper and switch. The board and LCD geometry comes from the SeeMeCNC archive under the same sharing permission. The display text and dial detail are drawn here. No electronics layout from RepRapDiscount is included.
* **RAMBo** by UltiMachine. SeeMeCNC's RAMBo Board Model Only.IGS is an envelope, replaced here. The local RAMBo 1.1b reference table supplied with the TAZ study identifies component positions and package names. [Board parts](board-parts.csv) lists the reference designators, suppliers and part numbers where known. Layout artwork, board files, photos and vendor component models are excluded. The board, package outlines, open pins and reference lettering are geometric reconstructions from dimensions. The source table has no separate redistribution grant. Component suppliers are identified for reference only.

## Other shapes and code

The Printer Museum parts collection lists **6-32 UNC cross head screw**, **6-32 UNC hex nut** and **Number 6 washer** in kit/parts/index.json under Creative Commons Attribution-ShareAlike 3.0 Unported. The source gives no individual drafter. These fasteners and the adaptations here, including changes in diameter, length, drive, nut insert and seat, are distributed under [the same licence](CC-BY-SA-3.0.txt). The M3 fasteners are native catalogue shapes. The GT2 section uses the BigBox Pro dimensions recorded in kit/belts.py. No BigBox model is included.

The square picture.jpg is an original front render of the assembled reconstruction from show.png. It shares the hardware credits and adaptation terms above. The board package geometry uses the printer project’s local board_c.py reconstruction. No component supplier CAD is embedded.

The wiring, contacts, glass, clips, pulley details, reel, roller covers, lamp, bowl, blade and housing details, controls, illustrated routes, guide, captions and preview renderings are work for this reconstruction. The earlier Orion rounds and the printer project supplied the construction and presentation code. The public viewer is the project's 31 December 2026 edition. Three.js, OrbitControls and RoomEnvironment are by the three.js authors under the MIT licence, reproduced in view/lib/LICENSE-three.

## Pictures and marks

No manufacturer picture or manual is distributed here. These were visual references only. No separate permission to publish them was established.

* SeeMeCNC supplied the front view 10-orion.jpg. The museum photos.yaml credits the manufacturer.
* The SeeMeCNC Orion user manual image collection supplied lcd cable detail.jpg, lcd cables.jpg, get-power-switch.jpg, voltage-switch.jpg, spool-holder.jpg, filament-hotend.jpg, filament-hang.jpg, end-stop-tape.jpg and orion-signon.jpg. Individual photographers are not listed. The Orion user manual editions were consulted for setup and dimensions only.
* The RAMBo study supplied d-board.png. The image author and licence are unspecified.

ORION, SeeMeCNC, Repetier and RAMBo are identifying names. The LCD uses an original dot grid and the circuit labels use plain lettering. No logo graphic, screenshot or manual page is included. No endorsement is implied.
