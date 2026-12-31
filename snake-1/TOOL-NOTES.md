# game-assets tool notes (snake-1, 2026-12-25)
Written while building. Slow, confusing, wrong or missing.

## Searching
- **Wrong:** `opengameart:snake-game-assets` is a plain copy of a well-known search engine's Snake game (board, blue snake, apple, even the score plate). No LOOK TWICE warning. Left out. The warning only reads names, so a copy with a neutral name gets through.
- **Missing:** nothing seen from straight above for a snake: no top-down head, body or tail in pixel art except single 16 px beads. For a game this common that is a real gap. I had to use a 3D snake and the skin of a side-view one.
- **Confusing:** "naga read as dragon" and 396 dragons then filled a search that was about snakes.
- **Slow:** one 8-word search returns 40 to 80 results of two lines each. Most of the reading was AI-made or off-topic entries. A short mode (id, size, looks) would help.
- **Confusing:** `fsd50k` music and sounds say nothing about what they sound like until previewed; "win jingle" gave 262 results and only one pack that is really a set.
- **Slow:** `smithsonian failed: too slow right now` came back on three searches that had nothing to do with museum pieces.

## Previews
- **Wrong:** the preview of `quaternius3d:texturedfantasynature__Bush` shows a white barrel-like thing, not a bush.
- **Wrong:** `openassets:pbr-nature-textures/mat-slime-toxic` is listed as realistic and is a cartoon drawing.
- **Confusing:** `cut="zoom 0,1500 256,1000"` failed: zoom wants two corners, while box wants x,y,width,height. Two rules for the same kind of numbers.
- **Missing:** a tall sheet (256x3392) can't be read in one preview; it took three zooms, and the numbers to cut by still had to be worked out by hand.
- **Missing:** no way to see a model from straight above or from the game's own camera angle, which is what matters for a game seen from above.
- **Missing:** I can't hear sounds. The waveform and pace help, the mood is still a guess from the title.

## Placing
- **Confusing:** in one `slots` call, a pack with one file is placed and a pack with several is refused, so 6 of 7 went in and one needed a second call (scorpion, dust).
- **Good:** one call with many slots, the same slot names in each look, size and pivot of each model, and "it faces -z" saved a lot of time.

## Using the art in the game
- **Wrong:** the white rat (`sketchfab:847629266c0f442da74fb132f46f3baf`) looks fine in the preview, but in three.js its gums and teeth float above its back once it moves. Hid those parts in code.
- **Confusing:** Kenney's nature models (rocks, stumps, fence, bushes) come out in pale peach and mint, and vanished on the picnic blanket. I gave each material a deeper color in code. The preview can't show a model on the game's own floor.
- **Confusing:** the star picture for the picnic particles is white on black, not see-through. Placed as an effect it drew black squares until I used it as a mask. A line "no transparency, black background" on placing would have saved that.
- **Missing:** the snake head for the cellar has its mouth wide open and no way to shut it. I bent a closed version in code. "Has no open and shut mouth" can't be searched for.
- **Missing:** nothing matches the color of one asset to another. The realistic head is dark olive and the skin red, so the tint is by hand.
- **Slow:** portal, crate and snake models stay at 2.3 to 3.2 MB each with `max_px=1024`. All three looks together are 32 MB.

## Checking
- **Confusing:** `asset_audit` lists 11 slots the jungle look "lacks". They are built from its tile sheet and food sheet, which is normal for pixel art. It does name the way to settle it.
- **Good:** `ASSET_CREDITS.md` has a ready section of the lines a game must show. The credits screen reads it as it is.
