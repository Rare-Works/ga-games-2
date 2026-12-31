# Notes on the game-assets tool, from building puppy-1

Written down as they happened, 2026-12-27.

## Wrong
- Searching for "frisbee" was read as "ultimate" (the sport's other name), so the results were low poly guns, car packs and incontinence pads. No frisbee was ever shown. It happened in two searches.
- `solar:volume-cross-bold` failed as an unknown id, which is right, but the search for "solar volume cross bold" put another set's icon (`fmicon`) in its place without saying the set was different.
- Kenney's Cube Pets dog came first for "puppy", but its picture shows it from above and behind, tilted, with the face at the edge. You can't tell what it looks like.

## Missing
- No good puppy with sit, lie down, roll over or shake. The cutest puppy for this game (Grab3D "Cute Dog") has no skeleton, so I built one in code. An animation asset only fits two arms and two legs, so nothing in the tool can make a four-legged animal move.
- `moves="... sit"`: no dog in the first 12 had it, and the tool doesn't look past the first 12. The "Dog corgi animated" model has a clip named "Sitting", which was only seen in the preview: its line in the search didn't say HAS sit, or that it wasn't read.
- Fonts: only 6 answers for "fredoka, baloo, rounded, bubble, nunito", most of them pixel fonts. There is no plain, round, easy to read font for children. Free Cheese is fun but has capital letters only.
- No way to hear a sound. The waveform, length and "bright sound" notes helped, but I can't tell if a bark sounds friendly or angry.
- Nothing says how heavy the whole set is. The placed files came to 31 MB, and the first load takes 6 to 10 seconds even on this PC. A running total would help for a web game.

## Confusing
- All 71 assets are still listed as "placeholder", though this art is what the game is meant to keep. It isn't clear if I should finalize free art I'm happy with.
- Grab3D's "Cute Dog" and "Cute Puppy" fit the wish best, but the first was not in the 30 results for "puppy, dog, shiba, corgi" and the second was second to last. I only found the kit by searching `by:Grab3D`. The Cozy kits have no look saved ("model, 3d"), so a lowpoly project pushes them down.
- `no_ai=true` also drops everything marked "AI-written code", so a whole kit of 97 good models answers "0 found". The line says "AI-made 97", but the same models are listed as "AI-written code" elsewhere.
- Previewing the Cute Dog with three others gave notes for numbers 2, 3 and 4, but none for 1. It didn't say "no skeleton, one part".
- The preview's own pictures of a pack show only its first sound.

## Slow
- Sending 5 to 7 searches at once made each wait 4 to 17 seconds for the others. The tool says so, which helps.
- Sketchfab answered with a time-out (HTTP 408) in two searches, four times in all.
- One icon (`solar:pause-bold`) failed to download with a read time-out. The answer was clear, and a second try worked.

## Good
- One call placed 30 models with licenses, sizes and pivots. The sizes in metres made laying out the garden easy.
- "It is 1.0 MB for only 5,120 triangles" and the notes on silence in sounds were useful.
