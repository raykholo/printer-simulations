# Ecksbot 2012 · credits and reuse

## Design

EckerTech released the Ecksbot as a development of the RepRap Prusa 2 and Sells Mendel. Source is eckertech/ecksbot at 3aa1234577d6150ddb9be365742b67c07ddf60de, Assembly.STEP, 1 August 2012. The archive README says “the ecksbot is released on the GPL license”. It gives no version. Keep the GPL, the attribution, changes and corresponding design source with any distribution. The 95 named occurrences, authors, licences, file references and measurements are in [maker-parts.csv](maker-parts.csv). Four catalogue replacements are identified there.

The following EckerTech GPL files were used for measurements only. No external STL is in the page.

* Plastic Parts/STL, BeltPulleyx2.STL, Eckstruder-16mm-insertx1.stl and Eckstruder_NoInsert.stl
* Prusa Carriage Mod, With Hook/Eckstruder-16mm-insertx1.STL and No Hook/Eckstruder-16mm-insert-NoHook.STL

The [switch measurements](switches.csv) compare profiles and depths. The three lever stops use the project library redraw of Printrbot's Simple v1.03 or Alu Extruder v1 switch. Source is Lever end stop.sc, Printrbot, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), per the library index. The reconstruction keeps the case and three terminals per switch, reorients the assemblies and redraws the three pivot leaves. Keep that credit, change notice and share-alike licence with the switch assets.

## New work

The reconstruction project made the guide text, side and detail views, timeline, motion and remaining estimated shapes. The project used native ISO catalogue hardware, six estimated 608 assemblies, the heater and clips, feed shaft, springs, belts, plugs, harness, card slot and supply. All CAD-derived renders retain the applicable design credits above.

|Board or marking|Source for the new drawing|Artwork used|
|---|---|---|
|Mega 2560 controller|EckerTech kit list and black kit view|Estimated board, processor and headers|
|RAMPS 1.4 shield|EckerTech shop-Ramps|Estimated terminals, pins and pads, hand-drawn component identifiers|
|X, Y, Z and feeder StepStick-type drivers|EckerTech kit list and shop-Ramps|Four estimated boards with ICs, coolers and adjusters|
|SD RAMPS reader|EckerTech kit accessory list|Estimated board and slot|
|12 V 20 A supply board|EckerTech black kit view|Estimated substrate, reservoir and transformer|
|Bed heater|EckerTech kit description and red view|Plain heater, glass and amber film|

No third-party board CAD, circuit artwork, logos, warning artwork or screen image was copied. Product names identify the parts. Any integral maker lettering remains part of the GPL solid. The new work is released with the model under the GPL.

## References

The guide's order and words are ours. EckerTech's electronics instructions, shop and blog pictures and the RepRap wiki page were only looked at. None of their pictures or text is included.

## Viewer

Three.js, OrbitControls and RoomEnvironment are by the Three.js authors, MIT, with the full notice in [view/lib/LICENSE-three](view/lib/LICENSE-three).

## Guide and viewer

The reconstruction project revised the guide order, camera framing, installation tracks, part families and shared viewer packaging. The maker geometry and measurements are retained. The project revised the cable routes and display surfaces. See SOURCE.md and COPYING for delivery of corresponding sources.

## Ecksbot display and fit

The project supplied the black kit reconstruction, original assembly text for this guide, two card pictures and the square model picture. The pictures are renders of the credited parts. The board legends and pads are our drawings based on the RAMPS view. Motor sticker print and the supply warning could not be read. We used blank patches. No screen is visible on this kit.

The wire colours, cable lengths, terminations, tie locations, sleeve winding, filament curve, bed layers, electronics, lever shapes, 608 stacks, belt tooth phase and assembly order are estimates. The model uses 5 mm belt pitch. Travel limits are based on clearance in the assembly with the other axes at home. The flexible curves preserve their endpoints but can change length. They do not specify cut lengths or safe powered travel.

The maker's shapes remain intact. Eckertech_End_Stop_Holderx3 3 shares 483.2261 mm³ with Bar_Clampx8 6. The gear-side 608 seat in Eckstruder-16mm-insertx1 1 obstructs the outer bearing and shaft. The outer race enters the insert by 141.4013 mm³. Ecksbot_x_end_motorx1 1 and Ecksbot_x_end_idlerx1 1 each share 137.6381 mm³ with a Z drive rod at the lower seat and web. These are retained features of the source geometry. This guide describes a reconstruction and does not establish physical assembly clearance.
