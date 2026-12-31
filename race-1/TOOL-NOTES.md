# game-assets tool: notes from building race-1

Written while working, 2026-12-30. Version seen in the session: the live MCP server on this PC.

## Slow
- Three to five searches sent together wait for each other (8, 9, 11, 12 and 23 seconds extra). The answer does say so.
- `3dassets` answered "too slow right now" in every model search of this session, so nothing from there was ever seen. `freegame3d` did it once too.

## Confusing
- `polyfork:shopping-cart-369d44` is called "Shopping Cart" but the picture is a whole checkout counter.
- "granny" as a search returns a lot that is not a granny: granny smith apple, grandma's TV, grandma's house, a gingerbread man called "Grandma 65", cactus. Only 3 of 40 were usable. kind=model has no "only characters" filter.
- `asset_choices`/search has no way to ask for "people from this one maker, women only". `woman by:gobkit` gave knights, orcs and soldiers too, so I had to preview 16 at a time to find who could pass as a granny.
- Brief search lines for one pack don't say what the thing looks like (kenney3d:mini-shop has "floor", "column"), so every pack needs a second round with preview.
- Icons: `PNG/White/2x/forward.png` and `cart.png` don't exist in the pack, and the answer was "2 files are called forward.png. Give the whole id": it offered Black/1x and White/1x, but didn't say that the 2x one I asked for is not there.
- Gobkit characters: all bones have random names (`0ddr7xp`, `1jtgqkt`), different in each file although the skeleton is the same. To make a granny hold a cart handle I had to work out the arms from bone positions. The preview says "13 bones", but not that the names are useless for code.
- The effect pictures (`fx-star`, `fx-puff` and so on) came as light on a solid black background with no see-through part. Nothing at placing said so, and in the game they were black squares. An "alpha or black background" note on the preview, or an option to turn black into see-through, would have saved a round. Turned see-through in the game's code.
- `asset_audit` said "every slot is named in the game's code" while six slots were only in a loading list and never shown or played. I found those by hand.

## Wrong
- 'Special' and 'Attack' clips are listed in a different order for each character; harmless, but one can't use the number of a clip.
- The preview label shows "0.56 ▯ 0.5 ▯" for the multiplication sign in hoze titles (missing letter in the sheet's font).
- The credit line repeats every change per file ("made 2.8 times quieter, made 3.0 times quieter, ..."), and the heading's own instruction sentence sits among the lines to show. Copied straight to a credits screen it reads oddly; the game shortens it.

## Missing
- The aisle sign model has "A-07" painted into its picture, and there is no way to ask for one with no words. Covered with our own words.
- No way to recolor on placing. I needed the same hair in grey and the same cart in six colors. Every Gobkit and Kenney model has a palette picture, so "make this color that color" would be a very useful option. Done in the game's code instead.
- No voices of older women who are happy: "granny voice" 0, "old lady" gave 15 with screams in them, "yippee", "woohoo", "wow" and "yay" 0. I used three ordinary giggles.
- A laugh search returns "Terrified Screams", "Woman Insane Laughter" and "laughing sexily" next to normal laughs. For a kids' game a "suitable for kids" filter would save reading every line.
- A shopping cart rolling on a floor: 0 results. I used a recording of carts rattling by.
- I can't hear anything. Length, loudness and pitch help, but "is this funny or creepy" stays a guess from the title.
- `asset_lod` can't work here: "needs the optional glTF Transform CLI". The step 5 text of the tool recommends it for web games, but nothing at `project_style` says it is not installed. The ball-pit balls (572 triangles each, hundreds of them) had to stay heavy, so the pit has fewer balls.
