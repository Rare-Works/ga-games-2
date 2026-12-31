# TOOL-NOTES: game-assets tool while building zombie-1

Written as it happened, 2026-12-25.

1. **Small, confusing:** `project_style` fails on a new game until the folder exists ("make the folder first"), though its own help says "Setting makes the game folder when only that is missing". Reading first (as told) is what fails.
2. **Missing:** "HAS walk, attack, hit, die" is only checked for the first 12 characters of a page, so with 247 zombies most stay unknown. The realistic ones (Sketchfab) nearly all have one single clip.
3. **Missing:** no full 4-direction pixel zombie or survivor with walk, attack, hurt and die was found in one set (NES zombie is close, but attack and die exist only facing east). That is why the "pixel" look here became low-res 3D with pixel textures instead of sprites.
4. **Risky results:** a horror search brings a lot of fan art. The tool's LOOK TWICE warning caught 'Silent Hill', 'fnaf' and 'Minecraft', but NOT 'Castlevania 3 characters PSX', and nothing warns about a model that only LOOKS like a known one (the zombie search showed a soldier zombie and a garden-game style zombie with cone-head proportions). I left those out by eye.
5. **Slow:** four searches sent together wait on each other (it says so).
6. **Failed:** `asset_place(moves=...)` on sketchfab:25c230a1... (Zombie by DJMaesen): "no bones that could be recognized as: left thigh, right thigh". The preview had printed nothing at all about that model's skeleton, so it looked fine until placing. Same silence in the preview for sketchfab:1dbd7d0a..., d21dc0fb... and cb4302ee...: no line saying "couldn't read this one".
7. **Missing:** `moves` takes one library, but a zombie needs two: the walk and the scratch are in Universal Animation Library 2, falling over (Death01) and hits only in library 1. "Neither has a clip for dying" is a good warning, but there is no way to add it. Worked around in code.
8. **Wrong scale:** the detective is 2.83 units high, a zombie 3.38, the snatcher 0.91, the horror monster 0.12. Every game must rescale; a "make it 1.8 m" option on asset_place would save that.
9. **Failed, no retry:** placing many slots in one call hit Sketchfab's limit (HTTP 429) after about 14 downloads. The rest of the slots failed and the tool neither waited nor tried again; I had to repeat the call for the ones left over.
10. **Slow:** search answers are very long. A few searches with several results each fill a lot of an agent's memory; a short list first (name, license, size, clips) with details on request would help.
11. **Failed again:** a second model by the same maker (DJMaesen) failed with `moves` for the same reason as note 6. Knowing that per maker or per skeleton would save the download.
12. **Missing:** sounds can only be judged by their words and wave picture. I picked groans, creaks and music without hearing them, so a person has to listen.
13. **Heavy files:** some placed models are very big for a browser game (a chest of 103,000 triangles and 5 MB, a candle set of 9 MB, a zombie of 9 MB even with jpg pictures of at most 1024). There is no option to lower the triangle count, and no warning when placing.
14. **Wrong:** the hospital boss came out of `moves` with its zero point about 0.5 above its lowest point, so it floated or sank until the game corrected it.
15. **Missing:** several things in one file cannot be split when placing: a row of ammunition, six zombies in one file, a notice board with a big black backdrop. Cut apart in code here.
16. **Missing:** which way the front of a prop faces is not reported. Filing cabinet, cupboard, desk, bed and the hospital door each faced another way (the door showed its blank back first).
17. **Confusing:** Kenney's space station "door" is one solid piece with a hole in it, not a frame with a door that opens. The name and picture do not tell you that.
18. **Hard to find:** a realistic old medicine bottle not made by AI. The one used in the manor is AI-made.
19. **Hard to see in the preview:** the wall texture "Rusty Chipped Paint of Metal" looks like rust up close and like blood spatter across a whole room. A preview tiled on a wall would show that.
20. **Failed:** after the session was interrupted, the tool no longer connected ("MCP server game-assets connection timed out after 30000ms"), so the final `asset_audit` was NOT run.
