# Notes on the game-assets tool (forest-3)

Written while building, in the order it came up.

**Wrong or missing**
- The most used thing here, a blocky look, is no choice in `project_style`: "lowpoly" is the nearest. Results for "blocky" mix voxel art, smooth low poly and AI-made models; there is no filter for "built of cubes".
- `opengameart:55-voxel-creatures` and `voxel-creature-pack1`: the folder is called `models_with_textures`, but every model comes out white in the preview, and the placed `flying_dragon` GLB has no material and no picture at all (only UVs). `asset_place` reports success and says nothing about it. The `vertex_color_without_textures` version is white in the preview too. I color the dragon in code.
- `pixelatlas` models look like full voxel figures on the preview sheet, but are flat: the campfire is 0.75 x 1 x 0.19. Only the size line after placing shows it. The preview could say "flat, 0.19 deep".
- Previews of Sketchfab models are the uploader's own pictures, so angle, light and background differ for each; hard to compare next to rendered ones. Asking up to 4 at a time gives real renders, but that isn't said when it is needed.
- Blocky Characters are shown in a sitting/twisted pose from above (first clip?), which makes nice models look broken. Only the 4-at-a-time view shows them standing.

**Slow or confusing**
- "bush" for a cube world: 971 results, nothing usable near the top. I built trees and bushes from Kenney's Voxel pack tiles.
- `LOOK TWICE: named after minecraft` is very useful for a kids' game. It is also set for models that only have the word in a tag, so good ones are lost too.
- `asset_search` answers of 50 lines and up are long, even with `brief=true`; four in one go fill a lot of the conversation.
- Polypizza, Polyfork, Spritefetch and FreeGame3D were "too slow right now" now and then.
- Sounds: the measured words ("quiet, medium pitch") help, but nobody can tell from them if a giggle sounds nice.

**Good**
- `slots` with full ids from different sources in one call, `sound="even, trim"` with `format=mp3`, and the size, pivot and "19 separate pieces" lines saved much work.
- `asset_audit` said "every slot is named in the game's code" while the slot `fence` was in no code file. It probably counted another file. I found it by searching myself and removed it.

# The ready-made parts

**The way to move: Hopper** (`parts/controls/hopper.js`). The idea in GAME.md asks for a light, bouncy block person who goes at once where
you push, stops quickly and can hop, with a camera that never needs a second thumb. The high camera also lets a kid look over the bushes
and see the lantern coming, which is the whole game.

**What I changed in it:** nothing in the file, only settings: run 5.9, height 1.9, camera 8.6 back and 9.4 up, own clip names.
`pace` makes it faster on the unicorn and slower in water. Around it, in the game's own code: flying with the pegasus, bouncing on
mushrooms (`on.land` and `bounce()`), sitting on a creature, sinking a little in the pond.

**Used, all unchanged:** stage, assets, sound, flow, input, controls/base, controls/hopper, check.mjs.
**Not used:** runner, sneaker, rider and flyer (one way to move is enough for one game; the sneaker was the other candidate, but
hiding here is stepping into a bush, not creeping), `assets.many`, `flow.credits()`.

**Missing**
- Seeing the hero when a tree is between them and the camera. I wrote a see-through pattern for that; any game with trees and a fixed camera needs it.
- Characters that move by themselves: no walker, no finding a way around things. Both are in `src/actors.js` and `src/world.js` now.
- Marks at the edge of the screen for things out of sight.
- Merging a model of many pieces: the ruin pillars came in 52 pieces, each its own draw.

**Wrong or in the way**
- `flow.credits()` prints the whole list as the art tool wrote it, with file paths and "Change it there, not here". Not for kids, so I wrote a short one.
- `slide` in controls/base has no step up: walkers stop at a low edge. I lift them a little around the call.
- Putting the hero on a mount or in water has to be worked out by the game, through the model's inner height.
- `loop` never lets a step be longer than 0.05 s, so under 20 pictures a second the game runs in slow motion. That happens in a hidden browser pane (12 to 16 a second, also with drawing off). In Edge it ran at 120.
- The same slow pane makes `stage` lower the sharpness, and it never goes back up until the page is loaded again.

**check.mjs**
- Very useful, quick, and its one picture of all screens found most layout faults. It missed the title under the corner buttons in a
  window of 1017 x 949: it tests three sizes and only looks at buttons, not at text under them.
- `play` can't choose a mode or bot settings, `run` takes one picture, and `check.png` lands in the folder you are in.
- `run` has no way to print a value, so I used `console.error`, which it then reports as a problem.
- One picture came out garbled once (the lose screen repeated in tiles); it was fine on the next runs.
