# game-assets: notes from making Monster Scoops (2026-12-28)

What was slow, confusing, wrong or missing, in the order it came up.

1. **Slow sources drop out of the first search.** freegame3d, polyfork and icosa came back "too slow right now" on the first broad search (8 things, with credit). icosa failed in nearly every search after that. The answer says so, but nothing retries.
2. **The brief list gives no hint of the look.** 80 lines of "Ice Cream Shop | model" from Sketchfab can't be told apart without a preview. A short word on style or colors would save preview rounds.
3. **A pack can't be opened from one of its members on Poly Pizza.** The Quaternius "Ultimate Monsters" set was exactly right, but Poly Pizza results don't say which set they belong to. I had to guess names (Bunny, Ninja, Pigeon, Cat) to find the rest of the family.
4. **Two different models have the same name** ("Cat", "Yeti", "Alien", "Cactoro", "Ninja" on Poly Pizza): one round blob, one with legs or blocky. Only the preview shows which is which.
5. **Poly Pizza thumbnails are used as the preview.** Models with a colored background picture sit next to models rendered on grey, so sizes and colors can't be compared. Small models are tiny in the frame.
6. **Preview colors don't match the game.** The Kenney food shows as very pale peach and pastel in the preview; in three.js it is darker and more brown. The Quaternius "cute monsters" looked almost black in the preview. I couldn't tell whether that was the model or the render, so I left that pack out.
7. **The monsters' materials are metallic and dark in a three.js scene without an environment map** (Poly Pizza, Quaternius). Every web game has to set metalness to 0 and lift the colors. A hint in the asset_place answer would help.
8. **Sizes in one game differ wildly:** the shop came 1290 units wide, the elephant 8 high, the scoop 0.2. The tool says so, which helped. An option to place a model at a given height in metres would be better.
9. **Mouse (Poly by Google): 5 MB for 776 triangles**, only reported after placing. It would help to see it in the search result.
10. **Sounds can't be judged by an agent.** The waveform and words (length, pitch, loudness) help with length and silence. Whether a "giggle" is cute or creepy stays a guess. A person should listen to: s-giggle1 to 3, s-burp, s-uhoh, s-yawn, s-zap.
11. **asset_place with `slots` of full ids needs no asset_id, but for one pack I gave both.** It worked, the description left me unsure.
12. **Several searches at once wait for each other** (5 to 17 seconds). The tool says to send at most two at a time.
13. **Missing:** loose sprinkles, ice cream tubs for a counter, and one kid-friendly set of game icons in the same 3D look. I used pictures of 3D models as icons instead.
14. **"kaykit icecream" finds nothing.** The search answer (0 found) doesn't say that KayKit's ice cream parts are not in the free pack.
