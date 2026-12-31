# Mini Kossel V-Slot (2014) · sources and credits

## Model identification

UltiBots is the kit maker identified by the Mini Kossel V-Slot printed part set and product descriptions. Johann C. Rocholl designed the related Mini Kossel. For the MKVS print files and integral lettering, **no licence statement found**. Their inclusion does not grant reuse rights or imply endorsement.

Printer Museum reconstructed the mechanism, placements, motion, harness, appearances and assembly sequence. The 2014 account is incomplete. The guide is an independent visual study. Physical fit and electrical connections are unverified. No licence for the complete collection is asserted.

## Print files and marks

Source collection [MKVS](https://github.com/printermuseum/MKVS), attributed to UltiBots. Individual designers are unidentified. The following are the installed designs from the May 27 kit, with the stop button from the alternative archive. The same attribution and absence of a licence statement apply to every row. The installation omits breakaway material. The detailed measurement register is in origin.json.

| Part | Source file |
|---|---|
| Lower drive corner | mk_frame_motor.stl |
| Upper return corner | mk_frame_top.stl |
| Carriage front | mk_carriage_front.stl |
| Carriage back | mk_carriage_back.stl |
| Effector | mk_effector.stl |
| End switch bracket | mk_endstop_mount.stl |
| Extruder housing | mk_extruder_body.stl |
| Feed idler | mk_extruder_idler.stl |
| Motor cooling duct | mk_extruder_motor_fan_duct.stl |
| Part cooling duct | mk_parts_fan_duct.stl |
| Bed support | mk_heat_bed_mount.stl |
| Bed clamp | mk_heat_bed_clamp.stl |
| Display front | mk_lcd_controller_front.stl |
| Display back | mk_lcd_controller_back.stl |
| Knob | mk_lcd_controller_knob.stl |
| Stop button | mk_lcd_controller_stop_button.stl |
| Controller cradle | mk_ramps_mount.stl |
| Inlet enclosure | mk_psu_box.stl |
| Spool bracket | mk_spool_mount.stl |
| Filament guide | mk_spool_guide.stl |

The lettering on both wings of the motor and idler corners follows the recesses in those models. No separate logo file was used. Board designators on RAMPS follow the board. TAURINO, ULTIPANEL, EXP and STEP legends and the estimated Y on the motor label were drawn for this study. Names and marks belong to their respective owners.

## Boards and purchased components

| Item and author | Source, treatment and licence |
|---|---|
| Arduino Mega 2560 Rev3, Arduino | [Arduino A000067](https://docs.arduino.cc/resources/schematics/A000067-schematics.pdf), page 3, as identified by the supplied Arduino library README. The Taurino proxy adapts the board, headers, processor, USB details and legends. Arduino-derived geometry remains [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). |
| RAMPS 1.4, Johnny Russell and contributors | Supplied RAMPS board layout, component manifest and STEP exports. White finish, reconstructed headers and contacts, copper and legends. The supplied RAMPS 1.4 notice identifies GPL without specifying its version. The individual standard package authors and complete redistribution terms are unconfirmed. No separate licence grant is asserted. |
| A4988 StepStick carriers | Printer Museum mechanical drawings from the supplied carrier photograph and socket spacing. Allegro chip designation. Board designer and photo author unknown. No original artwork included. |
| Ultipanel character display and control board | Printer Museum approximation of the RepRapDiscount style controller named by UltiBots, including encoder and printed legends. Original layout and board author unverified. |
| Wei Hao 12 V 29 A supply and converter board | Printer Museum illustration based on the exterior. The internal components, buses and terminal details are estimates. No vendor layout supplied. |
| Fan assemblies and lever switches | Printer Museum Printer parts library, Axial fan and Micro switch. [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). |
| 20-tooth GT2 pulleys and 625 bearings | Printrbot CAD, adapted by Printer Museum. Pulley thread spans and installed finish added. Bearing reused for wheels and spool. [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). |
| Drive hob and collar, stepper and D shaft | Printer Museum kit drawings after Printrbot Simple v1.03 or Alu Extruder v1 and kit references. Bore, shaft and motor details adapted. [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). |
| Feed bearings | Printer Museum twin-shield interpretation of the 624ZZ specified by UltiBots. The earlier Printrbot 624Z envelope is credited under CC BY-SA 3.0. |
| Towers, rails and rolling stock | Printer Museum drawings of OpenBuilds dual V wheels, 20 mm V-Slot and Misumi profiles. BOLTS dimensional references by Johannes Reinhardt, 2013–14. No library code or drawings distributed. |
| Head | Printer Museum interpretation of Minebea PG35L-D48 from PG35 page 1, red heat sink and J-Head Mk V-BV, brass heater and cartridge from UltiBots kit specifications. |
| Frame and motion hardware | Printer Museum reconstructions of GT2 belts and returns, Traxxas 5347 rod ends, Goodwinds tubes, balls, spacers, slot nuts, metric fasteners, switches and spool hardware. Sizes from UltiBots kit listings and assembly observations. |
| Bed, supply hardware and harness | Printer Museum drawings of Borofloat glass, Kapton heater, shims, power entry, plugs, terminals, leads, ribbon, braid, ties and reel. Based on kit dimensions and visual estimates. |

The share-alike notices apply to the respective adaptations. See the included CC BY-SA 3.0 text. No other supplier files are offered for download. This site uses the Printer Museum simulation and guide viewer and Three.js by the Three.js authors under the included MIT licence. Parts pictures are generated from the model in the browser. No reference photograph, manual, copied guide prose or separate brand graphic is included.

## Reference pictures and drawings, not distributed

* UltiBots, individual photographer unidentified, article.jpg and img_2538, 2539, 2599, 2601, 2603, 2604, 2605, 2606, 2607, 2608, 2610, 2611, 2613, 2614, 2615, 2616, 2617, 2654, 2655, 2656, 2657, 2658 and 2662 (.jpg). The matched views use 2617, 2615, 2605 and 2656.
* September 7, 2014 blargh kit builder, IMG_5022, 5023, 5024, 5026, 5027, 5029, 5030, 5033, 5039, 5040, 5046, 5639, 5644, 5646, 5649, 5651, 5653, 5654, 5656, 5658, 5659, 5660, 5661, 5662, 5663, 5664, 5666, 5668 and 5669 (.JPG).
* BOLTS reference illustrations openbuildsdualvwheel.png, openbuildssolidvwheel.png and vslot20x20.png, individual illustrators unidentified. Minebea PG35.pdf drawings. Board images stepstick-top.jpg and board.webp, authors unknown. Owner review images mk.jpg and browser.jpg.
* No redistribution permission established for the pictures. All comparison pages, six-sided views and inspection renders by Printer Museum are excluded too. Model thumbnails are made live.
