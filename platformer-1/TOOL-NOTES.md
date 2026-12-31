# Notes on the game-assets tool

Written while building this game. Nothing in the tool was changed.

## Wrong or misleading

1. **License conflict only shows at the last step.** Search and preview list the ansimuz packs (Sunny Land Forest, Gothicvania Swamp, Gothicvania Town and so on) as CC0 with no warning. `asset_place` then refused all five: "Blocked, nothing was added. ... its license file is not CC0". A whole look had been chosen from them by then. Search or preview should say it.
2. **Kind labels are off.** Tile sheets are listed as backgrounds or sprites, and some sheets as "NOT SURE: kind".
3. **"pixel" also covers 512 px AI pictures** that only look like pixel art. There is no real pixel grid, so they can't sit beside a 32 px tileset. A "real grid" flag would help.
4. **Single poses are ranked as animations.** Results with "Run" or "Anim" in the name (Toon Explorer) are one still picture.
5. **Frame size guesses are sometimes wrong.** The poof strip is 7 x 32 px, the coin 4 x 10 px, but a three-legged vine is guessed as 14 x 14. Marked as a guess, so fair, but each one has to be checked.

## Missing

6. **No warning when a name points at a real game.** "Green Hill Platformer" (music), a "piranha-plant" sprite, "Gothicvania" and "Legend of Faune" show up like everything else. They had to be caught by eye.
7. **`moves` can't ask for real animation frames.** Most characters answer "don't say", and nothing had all of idle, run, jump, fall, land and hit. The 2D heroes were found by opening packs one at a time.
8. **Sounds can't be heard, only measured.** The waveform and the few words help, but whether a tune is lively or a jump sounds right is a guess. Nothing says if a tune loops, and many end in 2 to 3 seconds of silence (the "trim" option did cut that well).
9. **No filter for a full platformer set.** Tiles, spikes, spring, ladder, flag and goal from one maker is the hard part. Only the candy pack had them all.

## Confusing

10. **Pack previews pick a poor first file.** A dust strip, an 11 x 4 px bullet, one plain tile, a flat gradient (Moon and Sea shows an empty sky; the moon and clouds are files 2 and 3). You have to open the pack to judge it.
11. **"no preview (the pack has no picture; open it)"** on CraftPix packs that are full of pictures.
12. **Numbered files are split at page borders** in long packs, so one animation is spread over two pages.
13. **Many words, many weak matches.** "cake tiles", "land thud" and "candy music" (14,052 results) mostly match one word.
14. **Small pixel sprites are tiny in the preview sheet.** A 48 px monster is shown at about its own size in a 260 px cell, so a face or a pose is hard to judge. Scaling them up in whole steps would fix it.

## Slow

15. **Searches wait for each other** when sent together, 5 to 6 seconds each.
16. **Polyfork said "too slow right now" twice** and was left out of the results.

## Found at the end

17. **The audit named slots that one look builds another way** (the 3D look's hero is one model, not four strips). `without` settles it, but only once you know it exists; the audit line does explain it.
18. **Some art comes in the wrong direction and nothing says so.** The pixel sign points left and had to be flipped in code. Which way a sprite faces would be a useful line in the preview.

## Good

- `slots` with short file names filled 20 slots from one pack in one call. It saved the most time.
- `why`, the credit file and `clips` (keeps only the animations you name) worked as described.
- "even, trim" made sounds from four packs about equally loud.
- The size and pivot lines for models were right and could go straight into code.
