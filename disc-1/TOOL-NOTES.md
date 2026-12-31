# game-assets tool notes (disc-1)

Everything slow, confusing, wrong or missing, in the order it happened.

1. **Wrong:** searching "frisbee" is "read as ultimate". That fills the list with "Ultimate Low Poly Guns", "Ultimate Jedi", "Ultimate Spider Man" and so on, 898 of them, in place of flying discs.
2. **Wrong:** "disc golf basket" gave the brake disc, a compact disc and laundry baskets high places. The good basket (sketchfab "Disc Golf Goal") only turned up in a second search with other words.
3. **Slow / failed:** sketchfab timed out (HTTP 408) for "disc" on the first search, so part of the list was missing.
4. **Confusing:** results for a source like gobkit say "Gobkit's free packs", but pack="gobkit" is refused; it has to be source="gobkit".
5. **Confusing:** the preview lists no triangle count or file size for models, and the brief list has none either, so a heavy basket or disc is only noticed after placing it.
6. **Missing:** no warning that the basket model carries lettering of what may be a real brand ("Disc Domination"). I only saw it in the "from behind" picture.
7. **Missing:** no disc golf set at all (driver, midrange and putter shapes, tee pad, tee sign). One disc model has to stand in for every type.
8. **Confusing:** Kenney's nature kit previews in teal leaves and orange rocks, which looks unlike the kit's own green pictures. Not clear if the preview or the file is off.
9. **Missing:** "no_ai" is only useful for the whole search; there is no short mark in brief lists for which packs mix AI-made and hand-made files (openassets has both).
10. **Slow:** several searches sent together wait on each other (up to 16 s), and one of them lost six sources to "too slow right now".
11. **Wrong:** openassets "Soft Meadow Grass Footstep, A" is listed but its file is gone (HTTP 404), so it can't be previewed or placed.
12. **Missing:** the UI pack is only found by its raw file names; there is no "give me a matching button set" and the "Default is also in Double" line is repeated six times.
13. **Missing:** hardly any rounded, readable cartoon font with small letters: "nunito, fredoka, baloo, lilita" all give 0.
14. **Missing:** sounds can only be judged from a waveform picture, so whether a chain sounds like basket chains is a guess.
15. **Wrong / missing:** asset_lod refused the basket ("does not support this model's GLB extensions") without naming the extension (the file's only one is KHR_materials_specular). So the "low" basket stays at 79,824 triangles and 3.7 MB, though asset_place happily took it.
16. **Confusing:** the grass and water textures that say "stylized" are detailed paintings and clash with flat-coloured low poly kits. Nothing says "flat colour ground", so the terrain is plain coloured geometry in the kit's own greens.
17. **Confusing:** a wrong id in asset_preview shifts all the later numbers on the sheet.
18. **Good:** placing 18 models from one pack in one call, clip trimming (golfers went to 100 KB) and the sound levelling all worked first time.
19. **Missing:** asset_remove takes one slot per call, so clearing 5 unused pieces took 5 calls.
20. **Confusing:** asset_audit short=true, run after I had removed the 5 unused slots, answers only "placeholder: 66, final: 0, problems: 0". It does not say outright that every slot is named in the code, so I can't tell if that was checked. I had found the 5 with my own script first.
