# Tool notes: game-assets, while making farm-3

Written down as it happened. Nothing in the tool was changed.

1. **Slow / missing:** four searches sent together made the last wait 15 s, and Poly Haven and ambientCG then "failed: too slow right now", so their results were missing.
2. **Missing:** no pixel farmer that walks four ways *and* swings a hoe or a watering can. Searches for "farmer 4 direction walk" and "farmer hoeing animation" found none. I found the arm-swing sheet only by opening the "Mostly 16x18" pack.
3. **Confusing:** that pack's preview shows only the portraits, not the walking characters, so it looks useless until it is opened.
4. **Wrong:** `openassets:cozy-farm-icons/tool-watering-can` and `tool-iron-hoe`: "no preview ('utf-8' codec can't decode byte 0x89 in position 0)". Byte 0x89 is the start of a PNG, so a picture was read as text.
5. **Wrong label:** `openassets:world-foliage-building-sprites/crop-stg-*` are pixel-style crops but are in the results for painted art too, without a warning.
6. **Confusing:** "lpc farm" finds windmill sails; most of the well-known LPC farm art is not there (its license asks for more than credit, probably), but nothing says so.
7. **Confusing:** results for "lpc cottage" were almost all unrelated 3D models, though the header does say that nothing is named that.
8. **Wrong:** `asset_search` with `look="undecided"` fails ("look must be one of: pixel, lowpoly, realistic, painted"), but its own description lists "undecided".
9. **Wrong:** four things found by search had no preview (404): `openassets:material-forest-loam-peat/mat-autumn-leaf-litter-sand`, `openassets:hexp43-sfx-nature-birds-rain/sfx-nb43-dawn-bird-chorus-loop`, `.../sfx-nb43-twilight-owl-cricket-loop`, and `openassets:hexp43r5-sfx-apiary-bees-orchard-harvest/sfx-ap43-homestead-morning-birds-bees-loop`.
10. **Confusing:** cutting a sheet by its pack id is refused; it wants the picture's id. The error does name the right ids, which helped.
11. **Missing:** music results rarely say which instruments play, and there is no way to check "guitar or piano" without listening.
12. **Missing:** fonts have no style words. "round", "kids", "soft" and "gentle" found nothing, so I had to preview fonts by guessing.
13. **Missing:** no cabbage or turnip seeds, no single turnip to go with the turnip growth model, no street lamp in the Kenney Tiny sets, no side view of the storybook fence, no villager in that style who walks.
14. **Confusing:** crop pictures named "seed" can show a sprout and not seeds.
15. **Missing:** Grab3D growth steps come as one model with all steps in a row. The game has to split it itself; nothing says so before placing.
16. **Too much:** placing a ground texture also brings height, normal and roughness files when only the color is needed.
17. **Confusing:** broad words match far too much ("sakura music": 13,331 results).
18. **Risk:** remixes of music from real games show up in the opengameart results without a warning. I left them out by their titles.
19. **Quality:** some painted OpenAssets cut-outs have a thin green edge.
20. **Confusing:** `asset_audit` listed 25 slots as lacking in the pixel look because its tile sheets hold them. It says how to settle that (`without`), but I had to type all 25 names.
21. **Good:** placing many slots in one call, the credit file, and "by the same author" searches saved a lot of work.
