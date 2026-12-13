# Meshy — first month on the Premium plan (3,000 credits)

The asset list is ready to run: [`manifest.month1.json`](manifest.month1.json). Nothing has been generated yet.
Everything is written for the **Dark fantasy** look. Weapons and armour are not on the list: those are built for free in Blender (`npm run models`).

**Decision:** the first map's enemies are **wolves and bears**, not humans. Human enemies (bandit captain, archer, deserter, cultist, plague doctor, ghoul, skeleton, undead boss) are kept in the list under `later_enemies_humanoid` for later maps; the pipeline skips that section.

## Budget

Prices are from Meshy's API pricing page (November 2026): Meshy-6 model 20 credits, Meshy-6-lite model 5, textures (2K) 10, skeleton 5, animations 3 per action.

| Group | Count | Each | First time right | With typical redos* |
|---|---:|---:|---:|---:|
| Creatures: wolf, dire wolf, bear, cave bear (model + textures only) | 4 | 30 | 120 | 240 |
| Townsfolk / NPCs (idle + walk) | 8 | 41 | 328 | 515 |
| Detailed props (Meshy-6) | 30 | 30 | 900 | 1,200 |
| Small clutter (Meshy-6-lite) | 15 | 15 | 225 | 263 |
| Recolours (10 each) | 10 | 10 | 100 | 100 |
| **Total** | **67** | | **1,673** | **≈ 2,318** |
| **Left over** | | | | **≈ 680 (23%)** |

\* Redo allowance: creatures get 1.5 extra attempts each, because a clean, straight-legged standing pose matters for rigging. Townsfolk get one extra model attempt plus one re-texture in three. Detailed props get half an extra attempt.

**Status (12 Nov 2026):** the Meshy `wolf` and `bear` are generated, approved and in the game (shapes 40 + textures 20 = 60 credits; balance 2,997). `tools/blender_creature.py` fits the four-legged skeleton to them (nose-to-tail stretch, legs moved onto the feet it finds, tail bones follow a real tail), weights the skin, adds the clips and shrinks the textures to 1K: about 1.8 MB each. All seven first-map variants now use them. The Blender stand-ins are kept in `assets/standins/`.
Their animation (`tools/blender_creature_anim.py`) is foot-planted. Feet are placed with IK, and toes stay on the ground through each stance, with the heel rolling up at the end. The gaits are a four-beat walk and a gallop (rotary for the wolf, bounding for the bear), with body bob, spine flex, a steady head and a lagging tail. The actions are a lunge bite, a rear-and-swipe, a roar, a flinch and a collapse. Each clip is baked to plain bones, and `index.json` records each gait's ground speed (`gait`), so the game plays walk and run at the matching rate. Previews: `assets/previews/wolf_anim.gif`, `bear_anim.gif`.

**Status, batch 2 (12 Nov 2026):**
- **In the game:** the `dire_wolf` (its own model, wolf skeleton and animations), `wolf_den`, `fallen_log`, `claw_tree` and `deer_carcass`, plus a Blender `berry_bush` (free, `tools/blender_props.py`). All are placed as decoration in the wild area (`DECOR` in `shared/world.js`; Dark fantasy only, no collision).
- **Shaped but not textured:** `bear_cave` and `beehive_stump`.
- **Cave bear:** both shapes came out mid-stride: the first one crouched, the second with its feet scattered (textured, kept in `assets/rejected/`). Decision: keep the recoloured brown bear for it (no more credits on this one). Creature reviews now include a view from below (`blender_review.py … clay feet`) to check the four feet before paying for textures.
- **Spent:** 235 credits; balance 2,762.

**Status, batch 3 (12 Nov 2026):**
- **In the game (Dark fantasy only):** `barrel`, `crate`, `anvil`, `cart`, `tent`, `campfire` and `bench`.
- **Shaped but not textured yet:** the `lamp` and `well` (second, good shapes; on hold) and the `stall` (a closed booth, not chosen). These keep their code-built look.
- **Spent:** 310 credits; balance 2,452.

**Status, player archer (12 Nov 2026):**
- **In the game (Dark fantasy):** `player_archer`, a Meshy model (meshy-7.1) with Meshy's skeleton and 14 library animations (manifest entries like `shot=224` pick an exact animation; Meshy takes at most 10 per request, so the pipeline sends them in batches and `blender_prep.py` merges `animated.glb` and `animated_2.glb`). Previews: `assets/previews/archer/`.
- **Spent:** 77 credits (shape 20, texture 10, skeleton 5, animations 42); balance 2,375.

**Status, archer bows (12 Nov 2026):**
- **In the game (Dark fantasy):** Short Bow, Hunting Bow and Longbow (bow tiers 1-3), made from `bow_t0`-`bow_t2` by `tools/blender_meshy_items.py` (`npm run meshy-items`): stray bits removed, length along +Y, string side +X, grip at the origin, 1K textures, `nock_top` / `nock_bot` empties. They come without a string; the archer draws a live one that pulls back to his hand on the draw. Recurve and Warden Bow (tiers 4-5) keep the Blender bow: Meshy made a cane, a spear, an arrow fused through the bow, a fused string and a staff in three tries.
- **Spent:** 230 credits (8 shapes, 3 textures); balance 2,145.

**Status, archer armour test (12 Nov 2026):**
- **In the game (Dark fantasy, Normal rarity):** leather cap, quilted vest, bracer and boot, made to match the painted archer icons. Cap and vest came from the icon images (Meshy image-to-3D, 30 credits each, one step, textured); the bracer and boot (a pair in their icons) from text prompts with the icon as the texture guide (`texture_image_url`). `tools/blender_archer_armour.py` (`npm run archer-armour`) cleans them, turns the boot's toe forward, splits it at the ankle, switches off Meshy's emissive map, and writes `public/models/archer/` with an index.
- **Spent:** 140 credits (the first bracer shape came out as a pointed wrap and was redone); balance 2,005.

**Hunter look (13 Nov 2026):** the Normal cap and quilted vest read as a warrior's, so they were replaced by a hunter's hood and jerkin (text-to-3D, shape first):
- **Hood** (`arch_hood_r0b`): a hood joined to a layered leather shoulder mantle. Meshy added a chest plate under the mantle, which is cut off (`"cut": 0.72` in the manifest). It's fitted loose (`"fit": "hood"`) so it sits over the hair and the jerkin's shoulders, and it leaves the hair drawn because the hair shows at the face opening.
- **Jerkin** (`arch_jerkin_r0`): a sleeveless laced leather jerkin with a belt and pouches.
- Their item icons are Blender renders of the models (`npm run archer-icons -- arch_hood_r0b arch_jerkin_r0`), not painted. The old cap and vest are marked `retired`.
- **Rejected shapes:** the other hood design twice (Meshy kept making a hooded jacket with sleeves, then arms and hands), and the first jerkin, which came fused to a mannequin on a stand. Prompts now say "displayed floating alone, no mannequin, no stand, no body".
- **Spent:** 120 credits (5 shapes, 2 textures); balance 1,885.

**Hunter look, Magic, Rare and Legendary (13 Nov 2026):**
- **Hoods and jerkins:** a new shape for each rarity (`arch_hood_r1..3`, `arch_jerkin_r1..3`):
  - Magic: brown leather and brass.
  - Rare: midnight blue and silver, with a white tip.
  - Legendary: charcoal and gold, with phoenix feathers and an amber gem.
- **Hood tuning:** hoods are trimmed below the mantle (`"cut": 0.74`). The Rare hood is lifted 6 cm (`"lift"`) because its tall tip put the face opening over the eyes. The Legendary hood is enlarged (`"fitScale": 1.18`) because its side feathers made it look wider than it is.
- **Bracers and boots:** the Normal shapes re-textured per rarity with the painted icons as the style guide (`"retexture"` in the manifest, Meshy re-texture, 10 credits each). They keep the tested fit.
- **Icons:** hoods and jerkins are rendered from the models (`npm run archer-icons`); bracers and boots keep their painted icons.
- **Rejected:** the Rare jerkin once (a long coat the legs would cut through), and the Legendary jerkin twice (a woman's bodice with wings, then a whole body; the words "a man's" made Meshy add one).
- **Lighter for the browser** (`npm run archer-armour`): every piece is thinned to about half its triangles and has 512 px textures, with no metal/roughness map. The 16 pieces went from about 1 MB to about 0.35 MB each, and from about 100 MB of graphics memory per worn set to about 20 MB.
- **Spent:** 300 credits (9 shapes, 6 textures, 6 re-textures); balance 1,585.

**How we spend credits:** shape first (`node tools/meshy.mjs --preview <id>`, 20 credits), a review sheet (`tools/blender_review.py`), and only after approval the textures (`--refine <id>`, 10). A rejected shape is set aside with `--retry <id>` and costs nothing more.

## Why the animals cost less, and what they need

Meshy's automatic skeleton and its animation library only work on **humanoid (two-legged) characters**; its documentation lists non-humanoid models as unsuitable. So for wolves and bears, Meshy only makes the textured model (30 credits). The **skeleton and the animations are done in Blender, for free**. The script already exists, `tools/blender_creature.py`, and today it also sculpts the stand-in bodies. To use a Meshy body, the same skeleton gets fitted to it and its skin weights recomputed (a small extension of the script):
- **Skeleton:** a four-legged skeleton (spine, neck, head, jaw, tail, four legs) fitted to the model's proportions, with automatic skin weights.
- **Clips:**
  - **Wolf:** idle (breathing, ear twitch), walk, trot/run, lunge bite, hit, death.
  - **Bear:** idle, walk, run, paw swipe, rear up and roar (elite), hit, death.
- **Variants without new models:** the cave bear is the elite bear, and a pack-leader wolf comes from recolouring the dire wolf. A black wolf and a black bear are recolours too, so the first map gets 6–7 distinct-looking enemies from 4 models.

The prompts ask for a neutral side-on pose with straight legs, head level, mouth closed and tail down. That's the easiest shape to rig.

## The list

**Creatures (first map enemies)**
| ID | What | Suggested level | Variants |
|---|---|---|---|
| `wolf` | grey timber wolf | 1–3, packs of 3–5 | black wolf (recolour, 3–5) |
| `dire_wolf` | big black scarred wolf | 4–6 | white pack leader (recolour, elite 6–8) |
| `bear` | brown bear | 3–5, alone | black bear (recolour, 4–6) |
| `cave_bear` | huge moss-crusted cave bear | elite 7–8, at the cave | — |

**Wild-area props** (new, to go with them): wolf den, bear cave mouth, fallen log, deer remains, and (cheap model) berry bush, beehive stump, claw-marked tree.

**Townsfolk** (idle and walk only; Meshy can rig these): `smith` (Oswin), `herbalist` (Mira), `harbourmaster` (Wend), `guard`, `barkeep`, `sailor`, `merchant`, `noble`.

**Town and tavern props**: barrel, crate, cart, well, stall, lamp, anvil, tent, campfire, tavern table, bench, bar counter, tavern shelf, hearth, signpost, weapon rack, cauldron, loot chest, gravestone, wayside shrine, gallows, large rock, torch sconce, saint statue, rowboat, mooring post.

**Small clutter** (Meshy-6-lite, 15 credits each): sack pile, firewood, hay bale, market basket, tree stump, small rocks, fence section, bucket, broken cart, bones pile, fish crate, rope coil, berry bush, beehive stump, claw-marked tree.

**Recolours** (10 credits each, in Meshy's retexture tool; the pipeline doesn't do this step yet): black wolf, white pack-leader wolf, black bear, plus dark barrel, rotten crate, mossy gravestone, mossy boulder, blue market stall, gilded loot chest, and one spare.

**If credits are left** (about 680): a boar and a wolf-pup model (~120), more townsfolk (~65 each), more wild-area props (~40 each), or a first humanoid boss for a later map (~75).

## Order to generate in

1. **`wolf` and `bear` first** (60 credits, about 120 with redos), then build the Blender skeleton and animation script against them. If the pose doesn't rig well, adjust the prompt before generating the other two.
2. **`dire_wolf`, `cave_bear`** and the wild-area props.
3. **Town props** the game already uses (barrel, crate, lamp, anvil), then the rest of the town.
4. **Townsfolk.**
5. **Clutter and recolours.**

## What it costs besides credits (code, free)

- **The creature skeleton and animation script** (above).
- **Creature enemies in the game:** done (stats, pack behaviour, bear roar, spawns, the first quest).
- **New prop types** need a one-line hookup each in `src/render/world.js` and places on the map.
- **Townsfolk models:** NPCs currently always use the code-built figure. A small change lets them use their Meshy model.

## How to run

```bash
MANIFEST=assets/manifest.month1.json npm run assets -- wolf bear
```
Leave out the IDs to run the whole list. Each asset is resumable: re-running never pays twice for a finished step. Creature models are written to `public/models/` and listed under `creatures` in `public/models/index.json`. They're static until the Blender script adds their skeleton and clips.

**Notes**
- Plan credits reset every month and don't carry over; credits bought as top-ups don't expire.
- A wrong-looking result still costs its credits, which is why the plan starts with two creatures before spending the rest.

**Status, archer weapons (14 Nov 2026; Tripo was tried first, but its API wallet is separate from the Studio credits and empty, so Meshy):**
- **Crossbows** (`crossbow_t0`–`t2`, new entries): the game's crossbows were code-built in Blender. First shapes (60 credits): the Light one was a real crossbow with a stray crank; the Heavy and Siege ones came out as rifles (Meshy's side-view thumbnails hide a crossbow's bow, so shapes are now rendered from above in Blender before judging). Prompts rewritten to a T-shaped silhouette with "no barrel, no scope"; the two regenerated shapes (40) are proper crossbows (the Siege one carries an odd upright plate behind its bow).
- **Light Crossbow:** textured (10) and in the game as `crossbow_v0` via `tools/blender_meshy_items.py`, which now fits crossbows: stock along +Y with the bow forward (the bow is found as the widest slab), bolt groove up, origin two sevenths from the butt, and anything wider than 1.3× the stock's median half-width in the rear third cut off (most of a stray crank; a nub stays under the butt, where a sideways cut can't reach it). 4,349 faces, 485 KB. Meshy's thumbnails and a first review camera both showed crossbows from the side or below; the review script now looks at the real top. The code-built crossbows are kept in `assets/raw/_codebuilt/`.
- **Bows, tiers 4–5** (`bow_t3` Recurve, `bow_t4` Warden): three earlier shapes each were unusable (a crescent, crossed staves); prompts rewritten to "one symmetrical stave, grip in the middle"; the new shapes (40) were approved, textured (20) and fitted as `bow_m3` / `bow_m4` (4,790 and 4,786 faces). `MESHY_TIERS.bow` in `src/render/item-models.js` now lists all five tiers, so the Recurve and Warden tiers show their own bows instead of the Longbow. The Warden shape came with a modelled string, so it shows two strings close together in hand (the game draws its own); harmless, fixable by cutting it in the fitting step if it bothers anyone.
- **Heavy Crossbow** (`crossbow_t1`): approved, textured (10) and fitted as `crossbow_v1` (tiers 3–4; 5,506 faces). The **Siege Crossbow** shape was skipped (an odd upright plate behind its bow); `crossbow_v2` stays code-built.
- All four new models were checked in the archer's hands and on the ground on a test server (14 Nov 2026).
- **Spent this pass:** 180 credits; balance 1,455.

## Frost skill casts (14 Nov 2026)

- Four library animations added to `player_archer` for the Frost skills' own casts: `slam` (#127 Charged Ground Slam, Frost Nova), `sweep` (#17 Skill 1, Frost Ward), `throw` (#398 Crouch Charge and Throw, Frost Trap), `hurl` (#239 Crouch Pull and Throw, Blizzard). Candidates were judged from the library's preview GIFs (free) before ordering. `tools/meshy.mjs` now keeps earlier clips' batches (`state.clips`) and orders only new clips, so adding to a rigged character costs 3 credits a clip; `animated_3.glb` was merged by the usual prep step (`MANIFEST=assets/manifest.month1.json node tools/build-assets.mjs player_archer`).
- **Spent:** 12 credits; balance 1,443.

**Five everyday animations for the archer (19 Nov 2026; the user: more character animations, approved 20 credits):**
- `fidget` (#336 Long Breathe and Look Around), `fidget2` (#338 Short Breathe and Look Around), `pickup` (#276 Male Bend Over Pick Up), `cheer` (#403 Victory Fist Pump), `talk` (#313 Talk with Hands Open). Lengths 11.3, 7.8, 7.2, 1.5 and 4.0 s; the game plays pieces of them (`SEG` in `src/render/meshy-hero.js`).
- **Meshy had deleted the archer's tasks** (preview, texture, rig and the three animation batches: it keeps them about a week), and animations are made on a rig task. So he was rigged again from his textured model (`node tools/meshy.mjs --rerig player_archer`, 5 credits; the model sent as a data URI): the new rig (`rigged_2.glb`) has the same 26 bones, rest positions within a few centimetres, the left foot's rest turned about 30° from the old. The clips were made on the new rig; `blender_prep.py` brings each clip's actions in as motion relative to its own file's rest pose and puts them on the game's skeleton, so the different rest cancels out (checked: feet planted through the pickup and the fidgets).
- **Tool fixes (`tools/meshy.mjs`):** the batches each held are now kept in `state.batches` (they were worked out again from `state.clips` in tens, which from the second addition on would have taken the Frost batch for the new clips and never ordered them; the archer's three old batches were written in by hand: 10, 4, 4); a step whose file is already downloaded isn't asked about again (asking about a deleted task stopped the run); `--rerig <id>` as above.
- `public/models/player_archer.glb`: 23 clips, 1.66 → 1.96 MB.
- **Spent:** 20 credits (rig 5, animations 15); balance 592 → 572.

## Landing page painting (14 Nov 2026)

- `tools/meshy-image.mjs` (new): Meshy text-to-image and image-to-image (3-12 credits a picture), every task logged in `assets/meshy-images.json`. The log-in page's harbour was repainted from the mock-up (image-to-image, `nano-banana-pro`, 16:9; it comes back at 1376×768 and is enlarged 2× for sharp screens): `assets/raw/_images/login_wide_1.png`, used mirrored as `public/img/harbour_*.webp`.
- **Spent:** 9 credits; balance 1,434.

## Treasure chests (14 Nov 2026)

- `chest_wood` (Wooden Chest, wilds) and `chest_iron` (Iron-bound Chest with a padlock, bandit camps and the Hollow Deep): shapes approved and textured (shapes 40, textures 20). `tools/blender_chest.py` stands each one up to its height, turns the lock to the front, cuts it at 64% of its height into a box and a lid hinged on its back edge, and puts a floor in the box a little below the rim; `public/models/chest_wood.glb` (408 KB) and `chest_iron.glb` (478 KB), listed in `public/models/index.json`. The old `loot_chest` entry (never generated) was replaced by these two.
- **Spent:** 60 credits; balance 1374.

## Ice golem for Frostfang Glacier (14 Nov 2026)

- `ice_golem` (character, meshy-7.1, height 2.4 m): shape (20), approved by the user as it was; textures (10), rig (5), six animation clips (idle, walk, run, attack, hit, death). Packed with `MANIFEST=assets/manifest.month1.json npm run assets -- ice_golem` to `public/models/ice_golem.glb` (1.1 MB). It looks like an ogre of blue ice with a glowing heart-shaped chest.
- **Spent:** 53 credits in all for the golem; balance 1321.

## Rift Stone (14 Nov 2026)

- `rift_stone` (prop, height 2.2 m): a tall cracked standing stone with rubble at its foot. Shape only so far (20 credits); **not textured yet**, waiting for the user's word. The game uses the shape untextured: `tools/blender_rift_stone.py` (join, decimate to 2,500 triangles, 2.2 m tall, feet at 0, no materials, Draco) to `public/models/rift_stone.glb` (70 KB); `src/render/rift.js` gives it a grey stone material with glowing veins drawn by a shader, in each map's colour.
- Meshy's animations only fit rigged characters, so the stone's animations (breathing veins, circling shards, turning rune ring, hits, wave bursts, the break) are made in the game's code.
- **Second shape** (the user asked for a better model): a broad cracked boulder split down the middle, crystal spikes bursting from its top, meshy-7.1, 2.4 m. 20 credits. In the game at 4,000 triangles (`tools/blender_rift_stone.py`, 111 KB). The first shape is kept in `assets/raw/rift_stone/preview_v1.glb`.
- **Spent:** 40 credits for the two shapes; balance 1281. Not textured.

## Townsfolk who walk about the town (14 Nov 2026)

- `townswoman` (wool dress, apron, headscarf, basket at the waist), `labourer` (cap, vest, rolled sleeves, tool belt; Meshy left off the sack on his back), `townsman` (old man, long beard, hooded cloak: the hood came out up, which suits him). meshy-7.1, 10,000-triangle target, A-pose.
- Shapes approved by the user as they were (20 each), then textures (10), rig (5) and two animations from the library (idle #0, Casual Walk #30) each. Packed with `MANIFEST=assets/manifest.month1.json npm run assets -- townswoman labourer townsman`: `public/models/townswoman.glb` (598 KB), `labourer.glb` (666 KB), `townsman.glb` (527 KB). The cloak animates without tearing.
- **Spent:** 123 credits (60 for the shapes, 63 to finish them); balance 1158.

## Quest givers and vendors (14 Nov 2026)

- Nine figures, meshy-7.1, 12,000-triangle target, A-pose: `smith` (Oswin, also the forge), `herbalist` (Mira), `harbourmaster` (Wend), `captain_hale` (Edda Hale), `aldous`, `tanner` (Hesk), `fenn`, `tamsin`, `corin`. Shapes 20 each (180). Two came out off-brief and were kept as they were at the user's word: Fenn has a scarf like a mask over his mouth, Corin a belted coat that looks rather modern. Aldous's hood came out up.
- Finished: textures (10), rig (5), idle (#0) and talk (#313 "Talk with Hands Open") each, plus Oswin's work loop (#128 "Heavy Hammer Swing"): 192 credits.
- Packed with `TEX_MAX=512` (textures 512 px: 0.4-0.5 MB each); the three townsfolk were packed again the same way.
- **Spent:** 372 credits; balance 786.

## Test house, Meshy against the Blender kit (18 Nov 2026)

- `house_meshy` (prop, meshy-7.1, 20,000-triangle target): a two-storey half-timbered townhouse, to compare with the Blender kit's houseC. Shape (20) shown to the user and textured at their word (10).
- `tools/blender_meshy_house.py` joins it, cuts off the round ground disc it stood on, turns its door north and scales it to houseC's plot (6.3 x 8 m, 8.3 m tall; Meshy made it tall and narrow), with textures at 1024 px: `public/models/house_meshy.glb` (1.5 MB, 17,900 triangles against houseC's 5,700).
- First shown in place of houseC behind `?meshyhouse`; then, at the user's word, added to the town as its own building, **houseM**, north-east of the merchant's (`shared/maps/town.json`, `"model": "house_meshy"`; the switch is gone). Side by side: its shapes are livelier (crossing gables, uneven walls), but its textures are soft up close (blurry plaster, flat black timbers, smeared tiles) and its bright, clean colours stand out from the gritty photo-scanned street.
- **Spent:** 30 credits; balance 592.

**Three animations for the archer's Lightning skills (19 Nov 2026; the user: better animations for the lightning skills, approved 9 credits):**
- `summon` (#129 Mage Spell Cast: the right hand thrust up at the sky, Stormcaller), `push` (#132 Mage Spell Cast 3: a lunge pushing both arms out, Ball Lightning), `javelin` (#133 Mage Spell Cast 4: arm cocked back, a lunging overhand throw, Storm Rod). Lengths 2.25, 3.33 and 2.17 s. Chosen by watching the 13 candidates' preview GIFs (downloaded at the user's word, 5.1 MB, kept out of the project); #125 Charged Spell Cast was already in his file as `rain`.
- Made on the rig from 19 Nov (still on Meshy), as a fifth batch (`animated_5.glb`); packed with `MANIFEST=assets/manifest.month1.json node tools/build-assets.mjs player_archer`. `public/models/player_archer.glb`: 26 clips, 1.91 → 2.02 MB.
- Measured on the skeleton for the turn each needs (`AIM_YAW`): the javelin's throwing hand passes 0.38 rad right of ahead at the release, the push's arms point straight ahead, the summon's chest is turned 0.4 rad right.
- **Spent:** 9 credits; balance 572 → 563.

## The gem trader (23 Nov 2026)

- `lapidary` (Idony the Lapidary, the gem trader by the stall east of the well: three skill gems for one new one; `assets/manifest.month1.json`, meshy-7.1, 12,000-triangle target, A-pose): a weathered woman in a long charcoal coat with many pockets, a tool apron, a loupe on a cord, a headscarf, a tray of cut gems at her waist. The shape came out as a long belted coat with big pockets, a scarf and a headscarf; Meshy left off the tray and the loupe, as it left off the labourer's sack. Shown to the user untextured (20); at their word, textures, rig and the idle (#0) and talk (#313) clips (10 + 5 + 6). Packed with `MANIFEST=assets/manifest.month1.json TEX_MAX=512 npm run assets -- lapidary`: `public/models/lapidary.glb` (440 KB). The user asked for her to be made with Meshy.
- **Spent:** 41 credits; balance 563 → 522.

## The player warrior (26 Nov 2026)

- `player_warrior` (the Dark fantasy warrior class's own figure; `assets/manifest.month1.json`, meshy-7.1, 24,000-triangle target, A-pose with empty hands): a broad bearded fighter in a padded gambeson under a worn leather cuirass with riveted iron shoulder plates, mail at the neck, bracers, a heavy belt, wool trousers and strapped boots. The shape was reviewed untextured (`tools/blender_review.py`, clay) and approved; then textures, the skeleton and 25 library clips in four batches: idle 0, walk 30, run 14, slashes 219 and 97, the charged slash 242, the upward slash 221, the hammer swing 128, the ground slam 127, the jump-and-slam 382, the axe spin 238, the shield push 220, the block 138, the sword shout 101, the taunt 88, the charge 510, hit 178, death 189, drink 342, pick up 276, talk 313, cheer 403, fidgets 336 and 338, and the roll 235 (added after, its own batch). Built with `MANIFEST=assets/manifest.month1.json npm run assets -- player_warrior` into `public/models/player_warrior.glb` (1.9 MB); driven by `src/render/meshy-warrior.js` (docs/warrior-paths.md §5).
- **Spent:** 110 credits (20 shape, 10 textures, 5 skeleton, 75 animations); balance 522 → 412.

## The warrior's gear (28 Nov 2026)

- The user: nice models for what the warrior wears (sword, helmet and so on), and one-handed weapons with a shield as well as two-handers; budget chosen by the user: weapons and one armour look.
- Shapes (meshy-7.1, 20 each): `wsword1` (arming sword), `wsword2` (greatsword), `whammer` (war maul), `wshield` (heater shield with a boss and a raven), `war_helmet_r0` (nasal helm), `war_body_r0` (cuirass), `war_gloves_r0` (vambrace and half-gauntlet), `war_boots_r0` (riveted boot); `assets/manifest.month1.json` (`weapons`, new `warriorArmour` list, which `tools/meshy.mjs` now reads). Shown to the user untextured. The first cuirass came out as a whole armoured bust with a helm and arms; made again with a stricter prompt (20) and approved.
- Textured at the user's word: 8 × 10.
- Three library clips for his two-handed moves on his rig (#4 Attack, #99 Reaping Swing, #102 Sword Judgment), 3 each, as a fifth batch (`animated_5.glb`); packed with `MANIFEST=assets/manifest.month1.json node tools/build-assets.mjs player_warrior`.
- Fitted: weapons with `tools/blender_meshy_items.py` (`sword1_m0` ...), armour with `npm run warrior-armour`; icons with `npm run warrior-icons`.
- **Spent:** 180 (shapes) + 80 (textures) + 9 (clips) = 269 credits; balance 412 → 143.
- **More combat clips (1 Dec 2026, the user's go-ahead):** combo 105, combo2 92, chop 237, thrust 240, jumpatk 86, bladespin 91, powerspin 397, stomp 255, rage 51, stance 580, one batch. **Spent:** 30 credits; balance 243 → 213.
- **Ten more warrior clips (3 Dec 2026, the user's go-ahead):** fwalk 21, frunl 9, frunr 10, cturn 575, wcombo 199, wcombo1 202, wcombo2 241, parry 147, counter 93, hit1 179, one batch (`animated_7.glb`); packed with `MANIFEST=assets/manifest.month1.json node tools/build-assets.mjs player_warrior` (3.0 MB). **Spent:** 30 credits; balance 143 → 113.
- **The windmill (9 Dec 2026, the user's go-ahead: "Windmill only", then "Texture it" after seeing the shape):** `windmill` in `assets/manifest.month1.json`, a stone tower mill with its cap, hub and tail pole and no sails (the game builds the sails so they turn), meshy-7.1, 20,000 triangles. Fitted with `blender -b -P tools/blender_meshy_house.py -- assets/raw/windmill/model.glb public/models/windmill.glb windmill s 6.6 10.5 core` ("core": centred on its tower, not its tail pole; 11.1 m tall, 19,241 triangles, textures at 1024 px, about 1 MB). **Spent:** 30 credits; balance 113 → 83.
- **Work clips for the farm's people (9 Dec 2026, the user: "Buy Meshy clips", "All five (25)", shown the library's choices first):** Meshy had deleted the labourer's and townswoman's rigs, so both were rigged again from their textured models (`--rerig`, 5 each; `rigged_2.glb`). Then the labourer got `pickup` (#276 Male Bend Over Pick Up), `carry` (#551 Carry Heavy Object Walk) and `chop` (#237 Charged Axe Chop), the townswoman `pick` (#277 Female Crouch Pick Fruit Basket Stand) and `bucket` (#552 Carry Water Bucket Walk), one new batch each (`animated_2.glb`); packed with `MANIFEST=assets/manifest.month1.json node tools/build-assets.mjs labourer townswoman` (labourer 666 → 889 KB, townswoman 598 → 766 KB). The bucket clip turned out to lift the bucket, take a few steps and set it down (it doesn't loop as a walk), so it isn't used; the carry walk travels forward through the clip, taken out in the game (`m.inPlace`, `src/render/models.js`). The library has no digging, hoeing or farming clips; the axe chop is a crouch, a heave and the axe raised overhead rather than a downward split. Used by `src/render/farmfolk.js`.
- **Spent:** 25 credits (rigs 10, clips 15); balance 83 → 58.
- **A deer and a battlefield skeleton (9 Dec 2026, the user: wildlife and an old battlefield, "Deer and skeletons (45)", then "Texture both (20)" after seeing the shapes):** `deer` (a red-deer stag, meshy-7.1, 12,000 triangles, standing square for the four-legged rig) and `skeleton_remains` (a fallen soldier on his back with a broken sword, meshy-6-lite, 4,000 triangles) in `assets/manifest.month1.json`. The deer is on the wolf's skeleton and clips (`SPECIES['deer']` in `tools/blender_creature.py`, 1.85 m to the antlers' tips, 12,433 triangles, 1.7 MB); the skeleton packed with `MANIFEST=assets/manifest.month1.json node tools/build-assets.mjs skeleton_remains` (313 KB). Used by `src/render/wildlife.js` and the battlefield's decoration.
- **Spent:** 45 credits (shapes 20 + 5, textures 10 + 10); balance 58 → 13.
