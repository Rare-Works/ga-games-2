# Notes on the game-assets tool (dragon-1)

In the order they came up.

- **Confusing (dragon search with `moves="fly, idle"`)**: the two Quaternius dragons were marked "HAS idle" only, though their clips are `Flying_Idle` and `Fast_Flying`; a third with the clip `Dragon_Flying` was marked "HAS none of the moves". "fly" should also match "flying".
- **Slow**: searches sent together queue up ("This search waited 15 seconds for others"). Sketchfab timed out twice (HTTP 408), and those results were just missing.
- **Missing: rounded, child-friendly fonts**. "fredoka" and "baloo" give 0. "rounded cartoon", "chunky", "kids" give nearly nothing; most hits are techno or stencil fonts.
- **Confusing (`by:kenney` UI search)**: "panel" and "bar" give 0 even though Kenney's UI packs are full of them, because the pack files are not searchable until the pack is opened.
- **Wrong (search words)**: birds that fly (parrot, flamingo, stork, with clips `parrot_A`, `flamingo_flyA`, `storkFly_B`) are said to have no "fly" move.
- **Not flagged**: gobkit "Ball Kid" holds a red and white ball that looks a lot like one from a known game. No LOOK TWICE warning, since it only checks names. Left out.
- **Wrong (`asset_search` on "city kit ... by:kenney")**: said "Little is named exactly that" while its first hits were exactly the Kenney city kits.
- **Confusing (`asset_place` with a pack and slots)**: `building_A.gltf` was refused because the ids carry no file ending, while the tool's own help shows endings (`chest.glb`). `building_A` alone also fits `building_A_withoutBase`, so it was not clear which one I would get. It picked the right ones.
- **Wrong hint (size)**: city pieces 2 units wide were called "about 50 times smaller than the other models here", only because the three birds are 80 to 200 units big. The birds were the odd ones.
- **Missing: a way to hear a sound**. Waveform and "bright, busy" words help, but I can't tell a happy tune from a sad one.
- **Good**: placing 17 pieces in one call, clip names, which way a model faces, silence trimmed and loudness evened.
- **Confusing (`by:kenney` effects search)**: star, glow and confetti gave 0, so the party stars are the star icon used as a particle.
- **Missing: brightness of a model's colors**. The pizza looked golden in the preview, but its colors are dark and 40% metal, so it came out brown in three.js. The preview warned about metal for another model, not for this one (it was one of 16, where such notes are left out).
- **Good**: `asset_audit short` found two pieces the code never used.
