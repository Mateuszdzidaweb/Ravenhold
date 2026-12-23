# Ravenhold design: Enemies

Bosses vary their swipe timing and lead side. The Candlewarden alternates sideways and angled candle formations. Overlapping candles only burn a player once per cast.

Creatures, levels, packs, balance, models, and the Rift Stones. Part of the design document, split by system on 17 Nov 2026; the index, known issues and roadmap are in [DESIGN.md](../../DESIGN.md). Section numbers are the old document's, so references like "DESIGN.md 3.3" still find their place.

### 4.7 Enemies

While chasing a player, ordinary melee enemies share centre and flank approaches, briefly leading
recent movement on open ground. When a route is blocked they use normal pathfinding. Some circle
during recovery, never before their queued blow lands. Bone Archers and Rime Casters can move
laterally between shots and try angled retreats when crowded. Their feet stay planted while aiming.

Ready skills favour the current distance, retreats at low life and alternatives to the last cast.
Existing warnings, cooldowns, crowd control, boss scripts and damage still apply. Dark fantasy models
layer twists, crouches, recoil and leap motion over their clips, without moving collision shapes.
**The first map's enemies are wolves and bears** (decided November 2026). Bandits and other humans move to later maps; their stats stay in `shared/bestiary/`.

**Fixed zone levels** (14 Dec 2026, the user: "maybe we should not scale the enemies to player level", after asking how a level 10 and a level 20 in a party would fight the same creature). Until then every wild creature scaled to the player (13 Nov 2026, "so the player can gain xp all the time").
- **The wilds keep their spawn spots' levels** (`lvl` in `shared/maps/town.json`): 1–3 by the gate, rising to 12–15 far out. Whoever hits first, the creature fights at its own level, so a party fights the same creature. Elites and bounty hunts are a level above their spot.
- **The world map** shows each region's level range ("levels 4–6") instead of "your level".
- **Still scaling:** wild Rift Stones (and their waves) take the level of the nearest player within 22 m, and of whoever starts on them. Dungeon copies are at the level of whoever enters, or the party's highest member (`docs/design/social.md`).
- **Experience by the gap** (`xpFor`, `XP_GAP` in `shared/sim/party.js`), for each player and each party member separately:
  - A creature more than 5 levels below you gives 15% less for each level further, down to a tenth.
  - One more than 5 levels above gives no more than a creature 5 above you would, so a low player gains no shortcut from a strong party member pulling creatures far above them.
  - Within 5 levels, the full amount.
- **The target bar** colours a creature's level against yours: grey far below, orange 3 or more above, red more than 5 above.
- **Above level 15** the wilds are easy: the dungeons and Rift Stones are where you fight at your own level, until new areas are added.
- **Experience from kills was cut by 40% (18 Nov 2026, the user: too much; `KILL_XP` in `shared/sim/creature-growth.js`):** every creature gives 60% of what it did, at every level (a level-10 black wolf 117 → 70, a brown bear 260 → 156), so the wolf counts below are now about 1.7 times higher. Quests give about the same share of a level as before, so they matter more.
- **Dungeon creatures give a quarter (16 Dec 2026, a playtest of all seven builds: every one ended Act 1 at level 25-28, the act is written for 1-19; `DUNGEON_XP` in `shared/sim/creature-growth.js`):** a dungeon copy is at the party's level, so one clear was worth over 6 levels. Everything in a copy (packs, guardians, the boss, Rift Stones and their waves, the boss's summons) gives 25% of its kill experience. A full Hollow Deep at level 11: 26,564 → 6,641 xp (6.4 → 2.2 levels); Frostfang Glacier at 17: 58,193 → 14,530 (6.6 → 2.2 levels). The first clear's +3,000 is unchanged. The wilds, wild Rift Stones and quests are as before.
- XP needed per level steepens with level (`xpNeed` in `shared/sim/character.js`, 14 Nov 2026), so high levels take much longer. Black wolves per level (before the 40% cut):

  | Level | 1 | 5 | 10 | 20 | 30 | 40 | 50 |
  |---|---|---|---|---|---|---|---|
  | Black wolves | 3 | 11 | 20 | 43 | 77 | 123 | 181 |

  Bears count for about a third as many kills. Before, the count barely rose: 26 at level 40.

| Area | Enemies | Levels |
|---|---|---|
| Road by the gate | a lone grey wolf (the gentle first fight) | 1 |
| Old carters' camp by the gate | wolf pack: 3 grey wolves and a dire-wolf leader | 1–2, leader 3 |
| North-east woods | wolf pack: 2 black wolves, a dire wolf, the white **Pack Leader** (elite) | 4–7, leader 8 |
| Southern fields | brown bear, black bear, the **Cave Bear** (elite), each on its own | 3–6, cave bear 7–8 |

| Animal | Life | Damage | Speed | Attack | Notes |
|---|---:|---:|---:|---|---|
| Grey wolf | 36 | 2–5 | 4.2 | bite every 1.4 s, reach 1.5 m | pack |
| Black wolf | 55 | 3–6 | 4.35 | bite every 1.3 s | pack |
| Dire wolf | 95 | 6–10 | 4.0 | bite every 1.4 s, reach 1.8 m | pack |
| Pack Leader | 190 | 8–13 | 4.1 | bite every 1.3 s | pack, elite |
| Brown bear | 150 | 9–14 | 2.9 | paw swipe every 2 s, reach 2.1 m | roars 1.3 s first |
| Black bear | 170 | 10–15 | 3.0 | paw swipe every 1.9 s | roars first |
| Cave bear | 360 | 15–23 | 2.8 | paw swipe every 2.2 s, reach 2.5 m | roars 1.8 s first, elite |

Speeds are in m/s. The player moves at 4.4 m/s (before boots and passives), so a fresh character is only just faster than the wolves and can slowly pull away from them. Wandering animals amble at 1.1 m/s.

**Bigger groups, quicker fights (13 Nov 2026):**
- **More enemies:** 89 to 127 creatures. Wolf packs grow to 3–7, with three new packs in the Southern Copse and the woods. The gate pack grows only by one, and the lone wolf by the road stays alone. Bears stay loners.
- **Bandit bands:** bandits now gather into bands (two on Marauders' Road, four in the Warcamp) and come to each other's aid like a wolf pack.
- **Quicker in combat** (`FIGHT` in `shared/sim/enemy-tactics.js`): a creature that is fighting someone chases 20% faster and swings 15% more often.
- **Speeds:** chasing wolves top out at 2.64 m/s (Frostfang), so a fresh character (2.85 m/s in the code; the table above lists older doubled numbers) can still pull away.
- **Difficulty:** a whole pack attacking at once now does 1.4–2.4× the damage per second it did.
- **Faster kills (13 Nov 2026):** weapons deal 10% more damage than they roll (since 19 Nov 2026 another 15% on top with every item's base stats, `BASE_BOOST`; items.md) (`WEAPON_DMG` in `shared/items.js`, applied when damage is read, so weapons you already have get it too), and every creature has 10% less life (`ENEMY_HP` in `shared/sim.js`). Together, fights end about 18% sooner.
- **Stronger skills, more potions (13 Nov 2026):** every skill does 15% more damage (`SKILL_DAMAGE` in `shared/skills/ranks.js`; the skill tooltips show it), and potions drop 20% more often (`POTION_DROP` in `shared/items.js`): 2.2% of normal kills instead of 1.8%, 22.6% of elites instead of 18.8%, without fewer items.
- **Fewer again (19 Nov 2026; the user: reduce the chance of potions from enemies):** `POTION_DROP` 4 → 2.5: about 4.5% of normal kills drop a potion (one in 22, was one in 14) and 47% of elites (was 75%). Rift Stones, chests, bosses and quests give the same potions as before.
- **Four times the potions (18 Nov 2026; the user: potions should drop more often):** `POTION_DROP` 1.2 → 4: about 7.1% of normal kills drop a potion (one in 14) and 75% of elites, still without fewer items. The belt still holds 5 of each.

**Many more enemies (13 Nov 2026):** 127 to 274 creatures. (Since 15 Nov 2026 every spawn is a plain entry in `shared/maps/town.json`, edited in `/editor`; the tool below is retired.) `tools/gen-spawns.mjs` placed 53 extra packs (147 creatures) and writes them into `shared/world.js` between its GENERATED markers:
- **Regions:** more wolf packs and bandit bands in every region, more lone bears in the bear regions.
- **Between regions:** new wolf packs in the land between them, as tough as the regions either side.
- **Placement:** every pack stands on walkable ground at least 7 m from any other. A pack only calls its own members for help, so neighbouring packs stay separate fights.
- **Changing it:** edit `PLAN` in the tool and re-run it; the same seed puts everything in the same places.
- **Doubled again (13 Nov 2026), to 403 creatures:** every area gets twice the packs (where there's room), and six new areas sit in open land near the map's edges (south-west, north-west, south-east and north-east wolves, bandits east of the Warcamp).
- **Bigger packs (14 Nov 2026), to 687 creatures:** every wolf and bandit pack, hand-placed or generated, grows by 60% plus one, up to nine (packs of 3–5 became 6–9), with the new members of the pack's own kind and levels in a ring 2–5 m round its middle (`grow()` lines, `tools/gen-spawns.mjs`). Bears, captains, pack leaders and the Warlord stay as they were. A pack still calls only its own members, so the fights are bigger, not merged.
- **Smaller groups, same creatures (18 Nov 2026; the user: groups of 2–4, the number of enemies unchanged; `tools/split-packs.mjs`):** every pack of 5–9 on the town map was split into groups of 3–4: 87 packs became 203 groups, still 687 creatures (pack sizes now: 39 loners, 4 old packs of 4, 164 groups of 3, 33 of 4; there were 39 of 6, 29 of 7 and 19 of 9). The first group keeps the pack's id and places; the others are `<pack>.b`, `<pack>.c`, ..., 8–20 m away on walkable ground outside the walls, in the pack's region or just past its edge, as far from other packs as the land allows (9 m from their middle where there's room; the Copse and Wolfwood are crowded, so some stand 4–5 m from a neighbour). A pack's special creature (a dire wolf, a captain) leads one group. Hitting one creature brings only its own group. Dungeon packs (`shared/maps/dungeons.json`) are unchanged. The tool only reports unless given `--write`.
- **Auto-target:** a skill used with no enemy under the cursor and no live target goes for the nearest enemy in reach **that is fighting** (someone, not only you) and makes it the target. A ground skill with nothing under the cursor lands on the nearest fighting enemy. With none fighting in reach: "No target", and nothing is cast. Since 18 Nov 2026 (the user: only target attacking enemies), a calm creature is never picked by itself: click it to start a fight. The snapshot flags fighting creatures `fg` (`snapshot` in `shared/sim.js`); `nearestFoe` in `shared/sim/combat/` and `castBar` in `src/main.js` read it.

- **Peaceful until attacked on the main map (18 Nov 2026, the user: creatures on the first map should leave the player alone unless attacked; `shared/sim/creature-tick.js`):** wolves, bears and raiders on the town's map no longer notice players who come near. They fight back when you hit them, and so does their whole pack (below). They still go for someone you're escorting (Old Fenn, Tamsin), so escort quests keep their danger. Rift Stone waves still come straight for whoever broke the stone open, and in the dungeons creatures attack on sight as before.
- **Packs:** when one wolf notices you, or is hit, every member of its pack within 12 m joins the fight.
- **Bears:** a bear that spots you rears up and roars, standing its ground for a moment, then charges. The roar is a visible warning and a window to back off.
- **Balance check:** a simulated fresh level-1 warrior or archer clears the gate camp with about 58% life left, drinking potions below 35% life (20 runs each, both classes 20/20).
- **Models:** the wolf and bear are **Meshy models** (approved 12 Nov 2026), rigged and animated by `tools/blender_creature.py`, which fits our four-legged skeleton to them (`npm run creatures` rebuilds them from the Meshy bodies in `assets/raw/`; `STANDIN=1 npm run creatures` builds the sculpted stand-ins instead). The script's own stand-ins are with a four-legged skeleton and clips (idle, walk, gallop, lunge bite or paw swipe, hit, death rolling onto the side, and a rear-up roar for bears). Variants are size and coat-colour changes of these two: black wolf, dire wolf (×1.38), white pack leader (×1.52), black bear, grey cave bear (×1.32). They're stand-ins until the Meshy models (`assets/meshy-month1.md`), which will reuse this skeleton and animation code.
- **Goblins and the restless dead (9 Dec 2026, the user: goblins round the ponds and lakes, skeletons round the graveyard; Blender while Meshy has no credits):** two new kinds of creature with Blender-made bodies on the bandit's Meshy skeleton, so they play its six clips (`tools/blender_rebody.py`: each part fixed to one bone, one material and a 768 x 512 atlas painted in the script, a glow map for the eyes; about 5,300 and 6,400 triangles, 440 and 490 KB). They carry their own spiked club and rusted sword (`UNARMED` in `src/render/models.js`).
  - **Goblin** (42 life, quick, weak blows) and **Goblin Boss** (elite, the goblin at 1.25x, browner): the wolf packs by Stillmere (levels 3–5) and at the Black Mire's edge (9–10) are goblin bands now, and a new band of four with a boss stands on Haldane Pond's north bank (9–11).
  - **Restless Dead** (72 life, slow, 25% poison resistance) and **Grave Knight** (elite, 270 life, 15% frost resistance too, the skeleton at 1.12x, greyer): six of them and the knight among the graves (levels 10–13).
  - **More of them (9 Dec 2026, the user: cover more area):** wolf and bandit packs turned over whole, with their levels: skeletons on the old battlefield (the bandits there, levels 12–14, with a Grave Knight, and blighted wolves, 8–10), at the ruined shrine (plus two), in the burned hamlet (3–5, a Grave Knight) and a new three by the gibbet (8–10); goblins at the ruined mill on the Mill Beck (3–4, a Goblin Boss), at the ford (4–6) and more round the Black Mire (9–11, a boss). 32 goblins and 38 of the dead in all; the map's creature count is unchanged apart from the new bands (755). `npm run perf` town 1.96 ms; at the battlefield 2.34, the hamlet 2.42 ms.
  - **Bone Warden (9 Dec 2026, the user: "use this model for some of the skeletons to add variation"):** the user's own Meshy skeleton warrior with a helmet, a round wooden shield and a sword (`~/Downloads/Meshy_AI_Emberclaw_Scorpion_20261106_texture.blend`, 2 million triangles, no rig), cut to 9,000 triangles and fitted to the bandit's skeleton by `tools/blender_fit_humanoid.py`: its joints are given by hand, every piece of the mesh is weighted to its two nearest bones (the shield to the left hand, the sword to the right, whole connected pieces; the forearms kept off the cloth at the hips), then bent into the bandit's rest pose, so it plays the bandit's six clips with no Meshy credits. `public/models/skeleton_warden.glb`, 1.26 MB with WebP textures. `skeleton_warden`: 108 life, 6–9 damage, slower (1.3), 62 xp, 25% poison resistance; every third skeleton in each pack is one (12 of the 35), and the bounty board can post "Wardens of the Barrow".
  - **Grave Knight body and the Hollow Wraith (9 Dec 2026, the user: models from the Meshy community, "do All don't include the spider"):** the Grave Knight, a stand-in until now, wears the community's armoured "Skeleton Warrior" (shield in the left hand, sword in the right). The **Hollow Wraith** (`wraith`) is a new undead: a hooded, robed reaper, 80 life, quick (1.75), half-resistant to poison and a little to frost, one in each skeleton pack (11 in all), with a Brother Aldous cull contract. Both are fitted to the bandit's rig by `tools/blender_fit_humanoid.py` (one config per model; the wraith's robe follows the hips). A pale ghoul was tried and dropped: its deep crouch couldn't be fitted to the upright rig without its rags tearing.
  - **Seven more community bodies (9 Dec 2026, the user: "Do all seven"; Meshy community, CC0, fitted by `tools/blender_fit_humanoid.py`):** the Hollow Cultist (a hooded torchbearer with a sickle), the Pale Cultists and the Pale Herald (a faceless white-robed priest with a staff; the Herald bigger, glowing faintly violet), the Hollow Brute (an armoured ogre with a great club), Warlord Brannoc (skull-forged black armour, a cloak, an axe at his belt) and the Rime Caster (a hooded wanderer with an ice staff and a pack) no longer wear a tinted bandit. Two new undead take a skeleton's place in the packs, so the packs stay the same size: the **Rotting Dead** (`zombie`: 96 life, slow, half-resistant to poison) in the burned hamlet, on the battlefield and in the graveyard; the **Bone Archer** (`skeleton_archer`: 52 life) in the other skeleton packs, keeping its distance and shooting arrows along a red line like the Rime Caster (`shared/sim/bosses/shooters.js`; an arrow doesn't chill). Brother Aldous posts cull contracts for both.
  - **The Candlewarden (9 Dec 2026, the user: "add this as a boss on the first map somewhere"; the Meshy community's "Candle Guardian Wraith", decimated to 12,000 triangles and fitted by `tools/blender_fit_humanoid.py` with its scythe in its right hand, 2.7 m, its violet flames glowing):** the first boss out in the wilds rather than in a dungeon. It keeps the **ruined shrine** (116, −86) with the shrine's skeletons round it. `candle_wraith` in `shared/bestiary/undead.js`: like the Hollow King in life and blows, scales to whoever it fights (two levels up; `scaleTo` no longer skips bosses outside dungeons), drops a boss's loot, and comes back **15 minutes** after it falls (`respawn` on the creature, instead of the usual 5). Its fight (`shared/sim/bosses/candlewarden.js`): a **red ring round itself** and then the scythe sweeping it (180 %); **candles lit under you and either side**, red circles that burst 1.3 s later (120 %); and **three Hollow Wraiths** called at two thirds and one third of its life (temporary, gone if nobody fights them). On the world map it shows as undead; in the guide under the ruined shrine.
    - **The Bone Archer aims at you (9 Dec 2026, the user: "shoot in many directions … target the player … bigger range"):** no red line any more. It turns with you while it draws (0.4 s) and looses where you're heading, leading you by up to 0.6 s, so it hits you walking in a circle round it. Zig-zag to make it miss: in a headless test it hit a still or circling target with 8 of 8 arrows and a strafing one with about half. It shoots from up to 15.5 m (9.5 m before; `ARROW` in `shared/sim/bosses/shooters.js`: arrows at 20 m/s, 17 m flight, backs off inside 5.5 m). The Rime Caster still aims along its red line.
  - Bounty contracts for both (`shared/bounty.js`; Brother Aldous posts the dead), their own icons on the world map (a long-eared head, a skull), and pictures in the map editor. Stand-ins until Meshy models can be made.
- **Archer weapons (14 Nov 2026):** all five bow tiers and crossbow tiers 1–4 are Meshy models fitted by `tools/blender_meshy_items.py` (the Siege Crossbow, tier 5, is still code-built). Notes and credits in `assets/meshy-month1.md`.
- **Fight motion** (13 Nov 2026; `src/render/models/figures/fight-motion.js`): laid over the clips for every creature model. While it fights (server state `fight`) a creature crouches, leans in, shifts its weight and plays its idle faster; each attack rocks back, lunges forward (about a fifth of its height for men, more for beasts) and recovers; each hit knocks it back a little. It's maths on the body's position and rotation: no new clips or allocations.

Scaling with level (`ENEMY_GROW` in `shared/sim/creature-growth.js`; lowered 18 Nov 2026, the user: creatures got too strong with the level scaling, the player should outgrow them; until then +30% life, +18% damage and 3 armour a level):
- life +13% per level
- damage +10% per level
- armour 2 × level
- What that does (an archer with a Magic bow of their level, no passives or skills): the time to kill a wolf drifts down from 2.4 s at level 1 to 2.1 s at 30 (it rose to 4.8 s before), and the time a wolf takes to kill the archer rises from 31 s to 33 s (it fell to 21 s). Passives, skills and better gear widen the gap. `npm run check:rift` passes at every level.
- experience +25% per level

**Creatures expect upgraded gear (17 Dec 2026; the user: "the equipment should be a big part of the game"; `GEAR_CHECK` in `shared/sim/creature-growth.js`):** from level 3 every creature that fights gains 3% more life and damage a level, up to +45% from level 18 (Rift Stones and the Matron's pillars don't). With `RARITY` spread wider ([items.md](items.md)) a character in magic and rare gear of their level fights about as before; one in plain or outdated gear struggles, and dies to elites. On top of the late-game ramp below.

**The late game (17 Dec 2026; the user: "make the late game harder after level 15"; `LATE_GAME`):** every creature above level 15 gains 6% more life and damage a level, up to +36% from level 21: the wilds, dungeons and bosses alike.

**Weaker again (19 Nov 2026; the user: "weaken the enemies a bit more"; `ENEMY_EASE` in `shared/sim/creature-growth.js`, applied in `setLevel`):** every creature that fights has 12% less life and deals 15% less damage, at every level, bosses and dungeon creatures included. Rift Stones and the Matron's crystal pillars keep their life. Kills take about 12% less time and a creature takes about 18% longer to wear you down. Some numbers, before → after:

| Creature | Level | Life | Damage a bite or swipe |
|---|---:|---|---|
| Grey wolf | 1 | 32 → 29 | 2–5 → 1.7–4.3 |
| Black wolf | 10 | 107 → 95 | 5.7–11.4 → 4.8–9.7 |
| Dire wolf | 17 | 263 → 232 | 15.6–26 → 13.3–22.1 |
| Brown bear | 10 | 293 → 258 | 17.1–26.6 → 14.5–22.6 |
| Cave bear | 20 | 1124 → 989 | 43.5–66.7 → 37–56.7 |

`npm run check:rift` still passes at every level (fresh archers clear the town's stones at levels 5, 10 and 15, the cave's at 8 and the glacier's at 16).

**Rebalanced by where they are (19 Nov 2026; the user: play the game with different levels, gear and skills and rebalance it, "not too easy but also not too difficult"; `WILD_GROW`, `WILD_ELITE_GROW`, `BOSS_GROW` in `shared/sim/creature-growth.js`, chosen in `setLevel`).** Measured with `npm run balance:play` (`tools/play-balance.mjs`): a bot plays the real simulation as an archer of levels 3 to 40, built as a player would (every tree pick in one element, skill points into the main skill first, passive points along Precision, Agility and Fortitude), in four gear sets (poor: white items four levels behind; typical: rares two behind; good: uniques of its level; best: Legendaries), each of the four elements, two ways of playing (skilled: opens from 9 m, rolls back when reached; careless: walks up to 5 m and stands), through three of the wilds' packs for its level, the area's elite and its pack, the whole Hollow Deep and the whole of Frostfang Glacier, counting time, life lost, potions and deaths.
- **What it found:** almost everything was too easy, and gear decided the rest. An archer's damage compounds with level (skills at rank 5, more skills, passives, better gear) while creatures grew in a straight line, so from level 6 an elite died in 2-5 s and landed nothing, and the Hollow King died in 7-40 s in rares, 3-18 s in uniques. Three wolves of his level needed 20 s to kill an archer standing still at level 3 but 33-46 s at 20-40. Only the Hollow Deep's crowded rooms (10-14 creatures) punished poor gear or careless play.
- **The change:** dungeon creatures keep the old curve (their rooms are already dense). In the open world, creatures gain 15% life and 15% damage a level (were 13% and 10%), and the lone elites leading packs (Pack Leader, Bandit Captain, the bears, Warlord Brannoc) gain life on a steeper, slightly curving line (45% a level plus a squared term), so they keep pace with an archer's damage. Bosses and guardians gain 18% life and 12% damage a level (were 13% and 10%), and the Hollow King has 1,600 life at level 1 (was 900). Everything is as before at level 1.

| An archer in rare gear (skilled play) | Before | After |
|---|---|---|
| A wild elite and its pack, levels 6-40 | 2-5 s | 8-10 s (careless play loses a third of a life bar) |
| The Hollow King, levels 10-20 | 7-24 s | 40-57 s |
| The Glacial Colossus, levels 15-30 | 30-70 s | 40-115 s |
| The Hollow Deep and the glacier's packs | as before | as before |

- **Played to check (test browser, level 20, Fire, rares):** the Pack Leader of Frostfang Ridge (level 21, 2,709 life) and his wolves: 8 s, a quarter of the archer's life. The Hollow King (level 22, 6,057 life): 30 s, down to 37% of his life at worst, two potions.
- **Still the case:** wild packs of three or four are quick for any archer; gear four levels behind is punished in the dungeons (that's where upgrades pay); Legendary gear still makes short work of everything (bosses in 6-20 s). `npm run check:rift`, `check:glacier`, `check:quests` and `check:skills` pass.

Enemies respawn 20 s after death, with a new level rolled within their range.

### 4.7c The story's camps and named elites (15 Dec 2026; `shared/maps/town.json`, `shared/bestiary/`)
The rebuilt main story (docs/design/quests.md) sends you to places that had no creatures, or none of the kinds that only lived in dungeons. With existing models only (the user's choice), 56 new spawns in seven camps, each with its region:
- **Haldane Farm** (goblins, L4–6): 8 goblins round the barn and in the field behind it, and **Gristle**.
- **The Burned Hamlet** (the dead, L5–7): two more risen dead beside the old camp, and **the Bell-ringer**.
- **The Black Mire** (cultists, L8–10): 7 Hollow Cultists, a brute and **Mother Mire**.
- **The Old Den** (L12–14): 6 cave wolves come up from its tunnels.
- **The Wardens' Graveyard** (the Pale Host, L15–18): 6 Pale Cultists, 3 Rime Casters and **the Grave Herald**.
- **The Glacier's Mouth** (ice golems, L16–19): 6 shard golems and 2 ice golems.
- **Stillmere** (the dead, L5–7): 5 wraiths walk out of the mere.

**The named elites** are their own kinds (`gristle`, `bellringer`, `mire_mother`, `grave_herald`): `elite: true` (a level above you, the elite growth), more life and harder hits than their kin, back 15 minutes after they fall (`respawn: 900`), so a second player on the same mission finds one. They wear their kin's bodies, bigger and recoloured (`src/render/models/figures/stand-ins.js`): Gristle a big rust-brown goblin, the Bell-ringer a sooty Grave Knight, Mother Mire a green-tinged cultist, the Grave Herald the Pale Herald's look. The world map labels the new regions Goblins, The Dead, Cultists, The Pale Host and Ice Golems (`DWELLERS` in `src/ui/world-map/region-notes.js`).

### 4.7b Enemy skills (10 Dec 2026, the user: "the enemies should have some skills that they use during the fight. They should be able to stun the player, freeze, flame, knock etc depending on the enemy")

Every kind has one skill of its own (`ENEMY_SKILL` in `shared/bestiary.js`, cast by `tickSkill` in `shared/sim/enemy-skills.js`, called from `tickEnemy` before a boss's own fight). Each one shows a **red shape on the ground first** for 0.6–1.1 s (a circle, a ring round the creature, a fan, or a line), then lands. Stepping or rolling out of it dodges it. A player is never the target of two skills within the warning plus 0.8 s, so a pack takes turns. A creature stunned or frozen mid-warning loses the skill. Normal creatures cast every 8–14 s, elites 20 % sooner.

| Creature | Skill | What it does |
|---|---|---|
| Bandit | Dirty Kick (fan) | throws you back 2.5 m |
| Bandit Captain, Bone Warden | Shield Bash (fan) | stuns 1 s / 0.8 s |
| Goblin | Firepot (circle at your feet) | sets you burning |
| Goblin Boss, Warlord Brannoc | Leaping Smash / Leap Slam (it jumps onto the circle) | knocks you back and stuns 0.6 s / 1 s |
| Restless Dead | Grasping Hands (circle) | slows you 50 % for 2 s |
| Rotting Dead | Bile (a pool, 4 s) | poisons whoever stands in it, once a second |
| Bone Archer | Pinning Shot (every third arrow) | slows you 40 % for 2 s |
| Hollow Wraith, Shard Golem | Chilling Wail, Shard Burst (ring) | chills |
| Grave Knight | Grave Cleave (line) | knocks you back and stuns 1.2 s |
| Grey, Black and Cave Wolf | Lunge (it dashes along a line) | a bite from range |
| Dire Wolf, Blighted Wolf, Frostfang Wolf | Hamstring, Blight Bite, Frost Bite (lunge) | slows; poisons; chills, and freezes 1 s if you were chilled already |
| Pack Leader | Howl | its pack swings a third faster for 5 s |
| Brown and Black Bear | Maul (fan) | throws you back 3 m |
| Cave Bear, Stormhide Bear | Earthshaker, Thunderclap (ring) | stuns 1 s |
| Ashen Bear | Ember Breath (fan) | sets you burning |
| Hollow Cultist | Firebolt (a missile along a line) | sets you burning |
| Hollow Brute | Bull Rush (lunge) | knocks you back and stuns 0.8 s |
| Ice Golem, Rime Caster | Frost Stomp, Frost Nova (ring) | freezes 1.2 s / 1 s (the Caster up close; it still backs off when the nova isn't ready) |
| Pale Cultist | Blink Strike (lunge) | chills |

**More skills (13 Dec 2026, the user: "add more skills for enemies to make the battles and enemies more interesting").** Each kind now has two or three; elites and the tougher kinds three. Every skill keeps its own cooldown; a creature casts one at a time, at least 2.5 s apart, picking at random among those ready and in range (a rage the moment it's due). Five new kinds of skill:
- **Barrage:** several red circles round you (the first on you), landing a moment apart. Rolling out of one can roll you into another.
- **Hook / chain** (a line): drags you to stand in front of it. Wardenstride and Immovable stop it, as they stop knockbacks.
- **Step back:** a caster or archer you've closed on dashes 4.5–5.5 m away, with no hit; it has no red warning.
- **Rage:** once, below half its life: it swings faster (×0.6–0.65 between swings) and moves faster (×1.25–1.3) for 8 s. "Enraged" floats over it.
- **Thrown missiles** for more kinds: a knife, a bone, a shard or a frost bolt (seen as an arrow or an icicle).

| Creature | New skills |
|---|---|
| Bandit | Throwing Knife (slows) |
| Bandit Captain | Rallying Cry (the band swings faster), Whirling Blade (ring, throws you back) |
| Goblin | Scurry (steps back) |
| Goblin Boss | Firepot Barrage (3 circles, burning), War Frenzy (rage) |
| Restless Dead | Bone Toss |
| Bone Warden | Shield Charge (lunge, throws you back) |
| Rotting Dead | Rotten Grasp (drags you in, poisons) |
| Bone Archer | Volley (4 circles), Leap Back |
| Hollow Wraith | Spectral Rush (lunge, chills) |
| Grave Knight | Grave Chain (drags you in), Death March (rage) |
| Grey, Black and Cave Wolf | Hamstring Snap (fan, slows) |
| Dire Wolf | Pounce (leaps onto you, knocks back) |
| Pack Leader | Lunge, Alpha Fury (rage) |
| Brown and Black Bear | Frenzy (rage) |
| Cave Bear | Maul, Frenzy |
| Blighted Wolf | Plague Cloud (a pool, poisons) |
| Frostfang Wolf | Frost Breath (fan, chills) |
| Ashen Bear | Molten Ground (a pool, burns), Frenzy |
| Stormhide Bear | Lightning Strikes (3 circles, stun 0.5 s), Frenzy |
| Hollow Cultist | Ring of Fire (up close), Shadow Step (steps back) |
| Hollow Brute | Ground Slam (ring, stuns), Rage |
| Shard Golem | Shard Toss (chills) |
| Ice Golem | Ice Spikes (line, chills), Avalanche (4 circles, freeze 0.8 s) |
| Rime Caster | Hailstorm (4 circles, chills), Blink (steps back) |
| Pale Cultist | Frost Bolt (chills) |
| Warlord Brannoc | Whirlwind (ring), War Cry (his men swing faster), Last Stand (rage) |

`npm run check:enemies` tries every skill of every kind (128 checks).

**Bosses** keep their own fights, and their blows now do more:
- The Hollow King's slam stuns 0.8 s, and his charge throws you aside.
- The Candlewarden's candles set you burning.
- The Glacial Colossus's slam freezes 1 s, and the Bridge Warden's slam freezes 1 s where it throws you.

**Balance** (a level-10 archer standing in a band of five for 30 s, four tries each, damage with the skills against without):

| Band | Damage taken | Stunned or frozen |
|---|---|---|
| Bandits | −16 % (the kicks push you out of reach) | 3.9 s |
| The dead | +7 % | 2.2 s |
| Wolves | +16 % | 0 s |
| Bears | +20 % (after toning their skills down from +37 %) | 3.2 s |
| Golems | +15 % | 3.7 s |

Tested by `npm run check:enemies` (`tools/check-enemy-skills.mjs`): every kind warns, then catches a player standing still with its status, and misses one who rolls out at the warning. Also the stun and freeze rules below, and that two creatures never cast at one player at once.

### 4.7a Rift Stones (14 Nov 2026; rules in `shared/rift.js`, the server's side in `Sim.placeStone` / `stoneWaves` / `stoneLoot`, the look in `src/render/stones/rift-stone.js`)

Cursed standing stones split by glowing veins. Each map has its own colour of rift: yellow-green in the wilds, violet in the Hollow Deep, ice-blue in Frostfang Glacier.

- **Where:** four at a time in the wilds, at random spots outside the walls, at least 18 m from each other and 12 m from a dungeon door; one in each run of the Hollow Deep and two in each run of the glacier, in a random room that isn't the first or the boss's, 12 m or more from guardians and braziers. A broken wild stone is replaced somewhere else after 3 to 5 minutes.
- **The fight:** a stone never moves or hits back; it has a health bar that always shows near it. When its life falls below 80%, 60%, 40% and 20%, a wave pours out: 3, 3, 4, then 4 creatures (14 in all; until 19 Nov 2026 three waves at 75%, 50% and 25% of 2, 3 and 3) of the kinds that live nearby (the dungeon's own in a dungeon); the last wave brings one big one (a bear, a brute, an ice golem) where big ones live. They come straight for whoever broke the stone open. Left alone for 30 s, wave creatures go back into the rift; killed, they don't come back.
- **Level:** a wild stone keeps to the level of the nearest player within 22 m, rechecked every second until someone starts on it (as the wild creatures do), so its life, its waves and its loot always fit whoever finds it; in a dungeon, the run's level. Base life 830 (19 Nov 2026, the user: it should take longer to break; 520 from 15 Nov, 200 before that: "too easy to destroy"; on screen about 1,170 at level 5 and 2,440 at level 15). A stone now takes an archer who stands and shoots 50-70 s and 2-4 potions (`npm run check:rift`); 120 experience at level 1.
- **What it leaves:** gold (14-22 × level), two items (one is Rare, 10% of the time Unique; the other rolled with +60% magic find), two healing potions, and half the time a mana potion.
- **On screen:** one line the first time you hit one ("Rift Stone: creatures pour out as it cracks — break it for its treasure"), one at each wave, a banner when it breaks; a diamond on the minimap in its colour.
- **Animations** (all on the client, cheap): the veins breathe and widen as it loses life; five shards circle it, faster as it weakens; a ring of runes turns on the ground; motes rise off it; a hit flashes and jolts it; each wave bursts out of it in a shock ring; when it breaks, the stone sinks into the ground and its shards fly off.
- **Balance** (`npm run check:rift`, an archer in rare gear a level below who stands and shoots): all survived at levels 5, 10 and 15 in the wilds, 8 in the Hollow Deep and 16 in the glacier, 20-50 s and 0.3-3.5 potions a stone (level 5 uses the most).
  - **Longer and busier (19 Nov 2026; the user: more life, more time to break, more creatures):** life 520 → 830 (60% more; stones aren't touched by the creatures' `ENEMY_EASE`) and four waves of 3, 3, 4 and 4 creatures instead of three of 2, 3 and 3. With weapons back to +5% the same day, `npm run check:rift` (still all survived): town level 5 38 → 69 s and 0.3 → 1.8 potions, level 10 17 → 41 s, level 15 13 → 28 s, the Hollow Deep (8) 30 → 48 s, the glacier (16) 11 → 43 s. A level-23 archer with Emberheart in the test browser took 18 s to bring out the last wave before, 34.5 s now.
  - **Cost of the bigger waves:** in the test browser (twice the pixels of `npm run perf`), the frame at full speed from before the first hit to the last wave: 4.63 → 5.03 ms with the old waves (about 6 wave creatures still up), 4.53 → 5.15 ms with the new (about 15), so the extra creatures add about 0.2 ms at the busiest moment, under the 0.3 ms line. `npm run perf` (no stone in it): town 1.83 ms, fighting 2.65 ms, every budget passed.
- **Model:** the Meshy shape (`rift_stone` in `assets/manifest.month1.json`, second try, meshy-7.1, untextured for now): a broad boulder split down the middle with crystal spikes bursting from its top, 2.6 m across in the game; cut to 4,000 triangles by `tools/blender_rift_stone.py`, 111 KB: `public/models/rift_stone.glb`. The veins and the glowing crystals are drawn by a shader from the stone's own coordinates, so it needs no texture.
