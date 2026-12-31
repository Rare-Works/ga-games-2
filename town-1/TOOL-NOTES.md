# Notes on the game-assets tool, from building town-1

Written down as it happened, 2026-12-25. Nothing in the tool was changed.
Kinds: [slow] [confusing] [wrong] [missing] [good]

1. [wrong] asset_search told me `pack="openassets:modular-world-building-sprites"` holds things that go together, and asset_preview says it takes "one pack: 16 of its files". Giving that pack id to asset_preview answers "Unknown asset id". The pack ids of opengameart do work there.
2. [slow] To see what is in a big pack (304 files) I had to read 4 pages of names. There is no contact sheet of a whole pack, and preview stops at 16.
3. [confusing] "japanese village" for a pixel, top-down look brings mostly Japanese road signs and shop-sign decals. Decals are not marked as a kind, so I can't leave them out.
4. [slow] The search answers are very long: one search for a few things gives 50 to 80 results of two or three lines each. Six searches were about 60,000 characters to read. A short form (id and title only) would help an agent.
5. [wrong] Searching "kin" inside a pack: the tool said "kin read as hate" and searched for "hate". It still found the 16 kin animals by name.
6. [missing] Several AI-made sprites have leftover green or pink screen color in them (Toro Stone Lantern is ringed in green, the fox mage and golden fox have green spots, some outlines are pink). The preview shows it if you look, but no note warns about it, though it measures many other things.
7. [confusing] slot names starting with "icon-" landed in two folders: five in ui/, but icon-people in sprites/, because that picture is listed as a sprite. The path can't be guessed from the slot name.
8. [good] Placing 27 models in one call worked first time, and the size, pivot and "faces +z" lines saved a lot of guessing. The Draco note too.
9. [good] slots across several packs in one call, with one "why", is fast.
10. [confusing] One of 11 sounds was refused because the id was a pack of the same sound in two formats (build.mp3 and build.ogg). It could have taken the mp3, since I asked for mp3.
11. [confusing] sound="even" made one bird recording 20.7 times louder. Nothing says whether the hiss came up with it, and I can't hear it.
12. [wrong] The village "building" sound turned out to be 87 seconds long, and the colony "win" tune 59 seconds, both placed for a sound effect slot. I saw it only when the game measured them. The game now fades them out after 1.6 and 11 seconds. Placing a long recording in a slot called sfx-... deserves a warning with its length.
13. [confusing] asset_audit lists 34 slots that village "lacks", though its four tilesets hold them all. It does say so in the same line, but it can't be settled for good without naming all 34 slots by hand.
14. [confusing] The "+" in the Jupiteroid font is so small that "+90" reads as "-90". A preview of a font with digits, + and - would have shown it.
15. [missing] For painted buildings seen at an angle, nothing says where the middle or front corner of the base is inside the picture. I measured the empty border of all 33 pictures myself to make them stand on the grid.
16. [good] The three looks came out as three different games to look at, the same file names in each folder made switching while the game runs simple, and asset_audit found 0 problems.
