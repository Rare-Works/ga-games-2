# Notes on the game-assets tool (written as it happened)

- **Icosa, Poly Pizza and Polyfork dropped out of searches** ("asked too often", "too slow right now"), even on the very first search of the day. Two other sessions were using the tool too. So some results were never seen.
- **Name matches that are something else.** "Scavenger" gave a flying monster head, a motorbike and a metal pipe; "mutant" and "man" gave branded toy turtles; "hot dog" came up for "mutated dog". Search has no "person" filter.
- **"Animated" in the query does not filter.** "wild boar animated" listed still models first. There is no filter for "has clips", so each one must be opened to find out.
- **Pack ids can't be previewed for sound.** Several music and reload packs showed "no preview" and needed a second call with the full file name. It could show the first file.
- **Names mislead for sound:** the pack "Dark Ambient" by ahratmihmet holds a file called "8bit2". Good that the preview shows the file name.
- **Mint people come in all sorts of poses** (hands in pockets, helmet under the arm). The result doesn't say whether a model can take animations; only the picture hints at it.
- **asset_place(moves=...) refuses a character without a skeleton** ("The character has no skeleton"), and neither search nor preview says beforehand that a model has none. All the good-looking people (Mint) are like this. Auto-rigging, or at least a "no skeleton" mark in search, would save the most time of anything on this list.
- **format=jpg failed for one texture of four** (texturecan:22: "height.png has 16 bits for each color"). It could skip only the height map and convert the rest.
- **Old Sketchfab materials:** "Barrels Rusty" uses a material kind three.js no longer reads. The tool did warn at placing, but only after I had picked it; the preview should say so.
- **Good:** sizes, facing direction, pivots, the loudness evening and the silence trimming were all reported and right to the point.
- **asset_preview failed with no reason** ("Error executing tool asset_preview") on six effect pictures from four sources. One bad id seems to sink the whole sheet, and it doesn't say which.
- The id that broke it: `freegame3d:decal/blood-impact-burst-large-radial-restaurant-overlay-094950`, also alone. Same bare error, so I left it out.
- **"Dry bush" also has the old Sketchfab material**, but this time placing gave no warning (for "Barrels Rusty" it did). In the game the bushes were plain beige boxes until I put the picture on in code.
- **Preview angles hide bad sides.** The ruined brick wall is plain on the back, and the sandstone rock looks like stacked buns from above. A second picture from behind and from above would show that before placing.
- **Hand weapons:** each model has its own size, axis and grip point (the revolver is 13 units long along x, the wrench 0.4 along y, the machete 0.66 along z). The tool gives sizes, but not which end is the grip or the muzzle. Fitting the wrench took four tries, more than any other prop.
- **asset_audit lists my three rigged people as "no record of where this came from".** They are copies of placed Mint models with a skeleton added. I found no way to mark a file as made from a placed asset.
