# game-assets tool notes (cat-1)

Written while building, in the order things came up.

1. **Missing: a cute cat that walks.** 449 hits for "cat, kitten", but no rounded, cartoon CC0 cat with walk, run and jump clips. The best looking ones (Grab3D Cute Cat, Cute Kitten) are single still meshes that sit or lie down. The search says "a model with a skeleton can get moves", but nothing can give a skeleton to a still four-legged model. I had to join the kitten's head to the Cute Dog's body from the same kit and write the leg movement in code.
2. **Missing: a pose filter.** "Standing", "sitting" and "lying" are not in the results. I only found out by previewing that every cute cat was sitting or lying.
3. **Confusing: `moves` only looks at the first 12.** The one rigged Grab3D cat (maine-coon-cat~rigged, 800,000 triangles) was further down the list and showed no HAS line saying it had been left unchecked.
4. **Wrong: horror characters in a search for a kind grandma.** "granny" gives "Granny (7)", "Granny" by wub, "Granny 3 - Grandpa" and "granny 3 map", which look like fan copies from the Granny horror game going by their names. None had the LOOK TWICE mark, though "Old Woman with Broom" (Disney) did.
5. **Wrong: scary and adult results with no warning.** Looking for a friendly old lady's voice gives evil laughs, screams, swearing and a moan. There is no "for kids" filter for a kids' game.
6. **Missing: friendly grandma voice lines.** Nothing like "Oh dear!", "Hey!" or "Uh oh!" from an older woman. I used a soft laugh instead.
7. **Wrong: LODs asked for, none made.** `lod=[0.4]` on 33 models was skipped every time, because the glTF Transform CLI is not on PATH, and it was repeated 33 times in the answer. Four of them also said "does not support this model's GLB extensions". It could check once, before placing. I simplify the models in the game code instead.
8. **Wrong: dead download.** `openassets:hexp43-sfx-footsteps-cozy-chimes/sfx-fc43-ui-musicbox-levelup-arp` is in the search but its file gives HTTP 404 (openvfx.ai).
9. **Slow or long: answers are huge.** Three full searches of one source gave about 64 long lines each. `brief=true` fixes that but then hides size and triangles, which I needed for furniture.
10. **Missing: rounded, friendly fonts.** "rounded bubbly" found only a digits-only font. Fonts can't be searched by how they look. I found Free Cheese by paging through the whole list.
11. **Confusing: preview of 14 or more sounds.** I can see length, loudness and pitch, but can't tell whether a "meow" sounds cute or upset, so nobody has listened to these picks yet.
12. **Good:** Grab3D had everything else in one matching look (grandma with 5 clips, 19 pieces of furniture, 14 props), all CC0, with real sizes and pivots on the floor. That saved a lot of time.
13. **Missing: a warning about texture seams.** The Grab3D animals' textures are many small islands with little padding, so thin light lines show on the model at normal game distance. The preview is too large to show it. I had to turn mipmaps off for the cat.
14. **Confusing: bone names change in three.js.** The file says `upperArm.L`, three.js loads it as `upperArmL`. The preview lists clips and the number of bones, but not the bone names.
15. **Missing: soft patterned wallpaper.** "pastel wallpaper pattern" gave mostly realistic materials and icons, so the walls are plain colors.
