# Notes on the game-assets tool

Written while building Scrapline (three looks, 25 December 2026). Newest at the bottom of each list.

## Wrong
- **A model fitted with borrowed moves came out lying on its side.** The Low poly Cowboy Mercenary was placed with moves from the Universal Animation Library. Nothing in the answer said the body was tipped over. In the game it lay flat, and I had to turn it 90 degrees in code. The Gunslinger and the Mutant came out standing.
- The same model got its pivot about 8 units below its feet and off to one side. The answer did give the numbers.
- **Frame size guess for the goblin sheet:** it said 24 x 8 frames of 256x128. It is 48 x 8 of 128x128. The longsword sheet got no guess.
- **The tree sheet** looked like 384x512 frames to me at first. It is 384x768. The tool gave no hint, and I had to measure it.
- **"Wreck", "bandit" and similar searches return art from real games.** Examples: "Brute from Amnesia The Dark Descent", "Stalker (Mercenary)", "KF2 Gunslinger". They came without the LOOK TWICE warning, so you have to know the names yourself.
- Titles promise other things than the model: "Retro Post Apocalyptic Mercenary Bradley" is a tank, "Gas Station" is one pump.
- **"Double rusty russian garage" is far too low for its width.** It stands lower than a man, so I stretched it to almost twice its height. No warning.
- The Mutant's fall stretches a piece of skin into a spike. That is the fitting of the borrowed move to its body. A preview of the last frame would have shown it.

## Missing
- **No way to see an animation before placing.** A preview of a character shows one pose. I wanted "show Death01 on this model" and "show row 5 of this sheet as frames".
- **Sprite sheets do not say which row faces which way, or which frames are which move.** I worked out all four sheets (hero, skeleton, goblin, minotaur) by eye and with a small script.
- **No layered preview.** The hero is a body, a head and a weapon on separate sheets. I could only see them together in the game.
- **Search results do not say whether a model has bones and moves.** Only the preview does, for four models at a time. Finding realistic characters that can move took most of the search time.
- No realistic, animated wasteland gunman with a gas mask or scrap armor turned up that was not from a real game. I used a cowboy mercenary.
- No snow or dust that falls or drifts as a ready effect. I used a soft glow and a smoke puff picture, and the game moves them.
- Weapons do not say which end is the grip or which way the barrel points. The hero's revolver was backwards in the hand until I flipped it.
- The hobgoblin archer and the troll exist only as .blend files, with no sheet and no preview, so I could not use them.

## Confusing
- **Icons come with a solid black square behind them** unless you ask for `format=clear`. I only noticed in the game and placed all nine again. For an icon, clear should be the default, or the answer should mention it.
- A search for an animation called "reload" finds nothing, though the Universal Animation Library has Pistol_Reload. The list of its clips is cut off with "...", so I guessed the names. They worked.
- When a pack holds two files, asset_place stops with "Choose one of these". Search shows it as one result, so this comes as a surprise. It happened with the typewriter font.
- "White on black" effect pictures (muzzle flashes) are not see-through. Drawn over a game they show as a black box. The answer could say "no see-through parts, black is the background".
- "isometric" together with another word often finds things that match only one of the two words.
- Several packs have no preview picture, such as two parchment UI kits. One water tower preview showed a texture instead of the model, and one gas station preview was blank.
- The Cool Plunger has little stick arms and legs. They are hardly visible in the preview. The game hides them.

## Slow
- Searches answer one after the other. Four at once took 4 to 9 seconds each.
- Search answers are very long. Most lines were about things I did not need.
- Large sheets preview as a field of dots (4096x1024 with 45 pixel figures). Each needed two or three more zoom calls.
- **No size warning before a download.** One roar was a 25 MB wav, and the tree sheet was 18 MB for the four trees I use. I replaced the roar and cut the trees.

## Good
- Borrowed moves on three quite different bodies worked with no work in Blender. That made the realistic look possible.
- The same slot names in every look. The game code stays almost the same for all three.
- Cutting numbered pieces out of a sheet, several slots in one call.
- Sizes, pivots and hand bone names in the answer. They fed straight into the code.
- The credits file writes itself. The game reads the same record for its credits page.
- `sound="even, trim"` gave sounds that fit together at once.
