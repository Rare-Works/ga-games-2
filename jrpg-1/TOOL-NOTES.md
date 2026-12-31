# Tool notes: game-assets, from building jrpg-1 (2026-12-25)

Written down as they happened. Kinds: slow, confusing, wrong, missing.

1. **Confusing: Duelyst comes up as a normal CC0 pixel source.** "rpg battler animated" returns `github/open-duelyst` near the top. The licence is really CC0, but it is the art of a real, known game. Nothing says so (Sketchfab results do get a LOOK TWICE line). I left it out by my own knowledge.
2. **Missing: `moves` needs a skeleton, and the best realistic people have none.** Nearly all Mint characters say "no skeleton", so `asset_place(moves=...)` stops with "The character has no skeleton". An automatic skeleton for a standing figure would open a few hundred characters. No filter for "rigged only" either: "rigged" as a search word does not filter.
3. **Slow: long listings.** One search with 80 results is about 10,000 tokens, most of it the same words ("model, 3d, AI-made, glb, NOT SURE: look"). Inside one pack the shared part is folded away, which is much better; a search from one source could do the same.
4. **Confusing: multi-word things in one comma search.** "adventurer knight mage rogue animated" found nothing by that name and then showed anything with one word. The tool says so, but only after the long list.
5. **Confusing: the same song as ogg, wav and mp3 counts as "a pack of 3 things".** `asset_place` refused "RPG Battle Theme II" and "Evil boss music" because each holds one song in several formats. With `format=mp3` given it could just take one.
6. **Missing: what a song sounds like.** The preview gives length, pace and bright/dark, which helps, but the 16 numbered tracks of the RPG battle pack can't be told apart as town, battle or boss. I had to choose by title elsewhere, unheard.
7. **Wrong: `format=webp` on a list with one sky in it.** The three textures went in, the hdri failed with "Only a picture can become webp". A format that doesn't apply could be ignored for that slot with a note.
8. **Wrong (art): green edges on the OpenAssets spell pictures.** `fourteen-element-spell-vfx-sprites` still has green left from its cut-out (fire, holy, arcane ring). The preview shows it, the listing doesn't. I take the green out in the game's shader.
9. **Missing: fan-art search noise.** Sketchfab results for "sci-fi rigged" mix in Slendytubbies, Among Us and a Psyche model; only some carry LOOK TWICE.
10. **Good:** paths that stay the same in every look, the size, pivot and facing notes after placing, and `clips` that keep only what the game plays.
11. **Missing: rigging was the biggest detour of this build.** Because of note 2 I wrote my own Blender script (`tools/rig.py`) that fits a skeleton and the library's moves to 11 characters. This is what `moves` would do if it could make a skeleton.
12. **Confusing: the audit calls own-made files "no record of where this came from"** until `made_from` is typed into `game-assets.json` by hand. The audit does explain it well; there is just no tool call for it.
13. **Missing: nobody in the tool can say whether a sheet holds a full battler.** For side-view fights you need stand, attack, cast, hit and fall for each hero in one style. Finding out which pack has all five took previewing sheet by sheet.
14. **Good:** the audit's list of slots one look lacks, and the credit line the game must show, ready to copy.
