# Notes on the game-assets tool, written while making this game

Slow, confusing, wrong or missing, in the order it happened.

1. **Slow:** two or more searches sent at the same time wait for each other ("This search waited 27 seconds"). A new game needs models, buttons, a font, music and sounds, so sending them together is natural.
2. **Failed sources:** freegame3d, polyfork and spritefetch each dropped out once with "too slow right now", so those results had holes.
3. **Confusing:** `credit=true` in project_style does not count for a search made without the `project` path. The first character search left out 3480 credit-only results although the project allows them.
4. **Confusing:** the pack "opengameart:cartoon-mobile-rounded-icon-buttons" lists 570 files, but it is the same 19 pictures in 10 colors and 3 sizes. The first page of 80 only shows blue and part of green. Listing it once with "also in these colors and sizes" would do. The ids are over 200 characters long, all nearly the same.
5. **Wrong:** asset_place refused "- @NathanLovatoArt/Blue/b_Background.png" as the end of a name, although only one file ends that way (the others sit in "Light Blue" or in "scaled-at" folders). "Light Grey/b_Play1.png" did work. The full id was needed for four files, and the refusal was printed four times with the same long list.
6. **Confusing:** in the first preview the Quaternius models from "quaternius3d" look dirty and dark, and Kenney's Cube Pets lie tilted. The same kind of animals from the "quaternius" pack look clean. It is easy to throw out good art because of the picture.
7. **Missing:** no undo arrow in the same look as the other buttons, and the search for one mostly gave plain icon sets. I mirrored the restart arrow.
8. **Missing:** nothing says how a sound feels beyond length, pitch and loudness. I can't listen, so happy or sad is a guess from the file name.
9. **Wasteful:** placing the water texture brought five pictures (3 unused), one of them a 750 KB height map, although max_px=512 and format=jpg were set. There is no way to ask for the color picture only.
10. **Missing:** a cart without wheels, for the level where the player draws them. Wagons come with their wheels on and only the preview of 4 or fewer says whether parts are loose. I used two crates.
11. **Confusing:** a search for "flower" gives crop plants without a blossom ("Flower_1" is two leaves). The name says nothing about it, only the picture does.
12. **Work left to the game:** the Quaternius models come out dull (metal 0.4, dark greens). I set metal to 0 and made the colors lighter in code. A "brighter" choice when placing would save that step.
13. **Not said:** door.glb has the door and its frame as two separate parts, which made opening it easy. The answer of asset_place doesn't mention parts, I found out by reading the file.
14. **Good, worth keeping:** one pack had the hero with wave, yes and no moves, the bee, trees, door, crate, star, clouds and grass blocks, so the look is one whole. The sizes and pivots in the answer were right and saved measuring.
