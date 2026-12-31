# game-assets: what was slow, confusing, wrong or missing (dinos-1)

Written while the game was being made, in order.

1. **Slow:** Sketchfab timed out (HTTP 408) in the first searches and in some later ones, and each of those searches waited for it.
2. **Good but hard to find:** the best set by far (Gobkit's 10 googly-eyed dinosaurs) is named by species. "dinosaur" with `moves` showed only 3 of the 10. The rest came up only with `dino by:gobkit`. The "Made to go together" line named Quaternius and Mint, not Gobkit, though Gobkit had the first three results.
3. **Confusing:** Gobkit's robots are named `human018-...` and are not mentioned as going with its dinosaurs, though the maker, eyes, colors and size match exactly. `like=` a dinosaur might be expected to say "same maker has robots".
4. **Slow:** six searches sent together: the last waited 31 seconds for the others. The tool says so, but only afterwards.
5. **Missing:** `kind=ui` with "pause icon, play icon, star icon, lock icon, joystick" gave 0 for each, though Kenney's Game Icons pack has them. Words inside a pack aren't searched, only the pack's name.
6. **Wrong or missing:** no round, kid-friendly font under "rounded bubbly, fredoka, baloo, kids" (0 results for the last three).
7. **Wrong:** the pack `openassets:h5-sfx-prehistoric-dinosaurs-creatures` lists 50 dinosaur sounds, exactly what this game wants, but all 7 I tried answer HTTP 404 at openvfx.ai. A dead pack should drop out of the search, or be marked, instead of coming first.
8. **Confusing:** the preview sheet for a pack id (`opengameart:game-icons`, `ui-pack`) shows only the maker's small poster, so choosing icons means listing the pack and guessing from file names.
9. **Confusing:** with `max_triangles` set, most Quaternius pack models are "NOT SURE: triangles", so the filter can't be relied on for exactly the packs that are light.
10. **Slow:** one search came back with six sources "too slow right now" (Poly Haven, ambientCG, 3dassets, SpriteFetch, freegame3d, Sketchfab).
11. **Confusing:** ice and snow props: "snowy pine tree" found 898 things, nearly all NOT SURE or Sketchfab, though Kenney's Holiday Kit has snowy trees in this very look. It never came up.
12. **Missing:** no quick "heart" icon in the same set as the UI pack or the Game Icons pack, so the heart on screen is a small picture of the 3D heart.
13. **Confusing:** models from one pack come in wildly different sizes (Gobkit dinos 5 high, robots 0.17, trees 790). The tool says so in words, but the game has to rescale each one by hand. An option like `height_m=1.6` on asset_place would save that.
14. **Good:** placing 15 to 24 things in one call, with size, pivot and clips in the answer, saved a lot of looking around.
15. **Wrong:** files called "jingle" (`openassets:wave11-music-fanfares-jingles/...`) are whole songs of about a minute, 0.9 MB each, not short jingles. The brief list doesn't show a length, so I only noticed after placing them. They now play as the music of the win screen.
16. **Confusing:** Kenney's Space Kit and Nature Kit models arrive unlit, next to lit models from other packs. The preview shows no difference; in the game they glow until the materials are replaced.
17. **Good:** `asset_audit short=true` named six placed files the game never used, and `asset_remove` took them out cleanly.
