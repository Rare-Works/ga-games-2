# game-assets tool: notes while building forest-1

What was slow, confusing, wrong or missing, in the order it happened.

1. **Slow, partial searches.** The first four searches sent together each lost a source: "polypizza failed: too slow right now", "icosa failed: too slow right now". Several waited 21 to 31 seconds for each other. icosa failed in most searches of the session.
2. **No "blocky" look.** The style only knows pixel, lowpoly, realistic, painted. For a blocky/voxel game "lowpoly" is the nearest, so round low poly bushes and pines rank beside cube ones, and I had to put "voxel", "cube" or "blocky" in every query.
3. **Kenney blocky-characters preview is misleading.** All 18 render folded in half with the arms over the head (looks like the bind pose or a broken pose). I could not judge how they really stand, and went for another pack.
4. **Kenney cube-pets preview is tipped over.** Bunny and bee are shown lying on their side at an odd angle.
5. **"LOOK TWICE" fires on a mention, not on a copy.** Many Sketchfab models are flagged "named after minecraft" or "roblox" only because of a tag. Useful as a warning, but it doesn't say whether the name is in the title, the tags or the text, so I skipped flagged ones without knowing.
6. **An obvious brand copy was not flagged:** `sketchfab:1cb23077254f4c7a9f45d376f48c43a1` "Wii Truth Or Square - Tree" (from a SpongeBob game) and "Voxel peter griffin" (`sketchfab:8c99ac9c682647c49b80ac9908d5fd3e`) came through with no warning. Left out by me.
7. **Search without `project` hides credit art.** `source=sketchfab` without the project path gave 0 results because credit was off, although the project allows it. The message explained it well.
8. **`opengameart:cube-tree-lowpoly` previews bright magenta** (missing material). It isn't said whether the placed file has the same problem.
9. **Nothing for mythical creatures in a blocky style that also moves.** Unicorn, dragon, pegasus, griffin: only separate models by different makers, none with clips.
10. **"(Animated)" models without animation.** The "Voxel 32x32 (Animated)" set (fairy fountain, moss arch, mirror lake, mushrooms and more, by Max3nce_3D) arrived with no clips at all. Nothing in the answer said the title promises movement the file doesn't have.
11. **mp3 for the music was refused for the wrong reason.** `format=mp3` kept the .ogg because mp3 wasn't smaller. I wanted mp3 so it surely plays on an iPad, not for size. It worked only after adding `sound=even` and placing it again.
12. **Textures bring maps nobody asked for.** Grass and path each came with ao, height, metalness, normal and roughness. The game uses only color, so 10 of the 12 files are dead weight, and I found no way to ask for color alone.
13. **No path to go with the grass.** The grass texture's pack had no matching sand or dirt, so the path is from another place and I softened both in code to make them sit together.
14. **Friendly game voices are hard to find.** No child-friendly "ready or not" or "found you" lines, and scary voices were mixed into the results. The game uses giggles and written words.
15. **A picture can't tell how music sounds.** The preview of a sound is a waveform, so I picked music and effects by title, length and shape. Nobody has listened to them yet.
16. **Worked well:** `asset_audit` was quick and clear (62 placeholders, 6.1 MB, 0 problems), and the credit file wrote itself and could be shown in the game as it is.
