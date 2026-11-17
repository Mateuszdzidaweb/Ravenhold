# Ravenhold — Design Document

**Direction:** Dark fantasy (the `dark` theme in `src/theme.js`)
**Platform:** Browser (desktop first), online multiplayer
**Genre:** Isometric action RPG, click-to-move, real-time combat
**Status:** Playable prototype. One town, one interior, three enemy areas, one quest. Classes, items, loot, vendors, skill trees and the dodge roll are in. Accounts with login, and characters saved between sessions.

> The Classic and High fantasy themes stay in the code as references. New art and features are built for Dark fantasy first, and nothing new has to work in the other two.

---

## 1. Vision

A grim harbour town at the edge of a war, seen from above in hard sunlight. Worn stone, deep shadows, rust and candle-gold. The player is a sword-for-hire who takes work from the townsfolk, fights what crawls out of the wilds, and does it alongside other real players in the same world.

### Pillars
1. **Every frame looks like a painting someone cared about.** Hard raking light, long shadows, rich surface relief and restrained colour. Graphics quality is the main priority.
2. **Readable, weighty combat.** Every swing, hit and death is clear from the camera. Damage numbers, hit flashes, blood and camera shake confirm each action.
3. **A living, shared town.** Other players, NPCs, smoke from chimneys, wind in the grass. The world keeps moving when you stop.
4. **Built for the browser.** It loads quickly, runs at 60 fps on a mid-range laptop, and needs no install.

### Tone
Grounded, weary, low magic. People are poor, roads are dangerous and the garrison is too thin. Humour is dry, never slapstick. Colour is used sparingly: warm firelight against cold stone, and the red of blood and banners as the main accent.

---

## 2. Art direction

### 2.1 Camera
| Setting | Value | Why |
|---|---|---|
| Type | Perspective | Gives depth and parallax on buildings, unlike flat isometric |
| Field of view | 34° | Narrow enough to feel close to isometric, wide enough for depth |
| Pitch | 0.92 rad (~53°) | Steep top-down view, like the reference |
| Yaw | 45° (camera at south-east, looking north-west) | Standard diagonal ARPG view |
| Distance | 16.5 m; wheel zoom ×0.72–1.75 (about 23 m to 9.5 m) | Closer than before so the hero reads clearly; about 12–15% of screen height |
| Follow | Exponential smoothing (k = 6), snaps when teleporting | |
| Shake | Short, small, on taking damage and on firing | |

Rule: anything that comes between the camera and the hero (buildings, walls, trees) fades to 22% opacity. The check is a ray against the real geometry, not the bounding box.

### 2.2 Lighting
| | Day | Night (N key) |
|---|---|---|
| Sun / moon colour | `#ffeed4` warm white | `#8aa4ff` moonlight |
| Sun intensity | 5.0 | 1.6 |
| Sun direction | from east, slightly south `(30, 30, 4)` | `(24, 40, 14)` |
| Sky fill (hemisphere) | `#a8b8d4` / ground `#5a4a3a`, 1.05 | `#34487a` / `#1e1810`, 0.75 |
| Environment reflections | 0.5 | 0.18 |
| Exposure (ACES filmic) | 1.0 | 1.45 |
| Fog | `#7a7468`, 50–110 m | `#0a101c` |
| Street lamps | off | ×2.2 boost, warm `#ffa04a` |

- The sun **must light the faces the camera sees** (south and east). Back-lighting was tried and threw every facade into black.
- Shadows: 4096 px map that follows the hero and is snapped to whole texels so it doesn't shimmer, with sharp edges (radius 1).
- Shadows should be deep but readable. Target: shadowed cobbles at about 20–25% of the brightness of lit ones, never pure black.
- Interiors turn the sun off. Firelight and candles carry the scene, with exposure at 1.4.

### 2.3 Post-processing and colour grade
In order: scene → ground-truth ambient occlusion (strength 1.0) → bloom (0.55, radius 0.5, threshold 0.9) → grade with a light sharpen (0.32) → SMAA edge anti-aliasing → ACES tone mapping. Particles, weapon trails and contact shadows are kept out of the AO pass.

| Grade setting | Value | Effect |
|---|---|---|
| Saturation | 0.8 | Muted, earthy |
| Contrast | 1.12 around mid-grey | Punchy lights, deep darks |
| Highlights | warm ×1.06 | Sunlit stone reads gold |
| Shadows | teal 0.08 | Cool shadows against warm light |
| Vignette | 0.55 | Draws the eye to the hero |
| Film grain | ±0.6% | Hides banding in dark gradients |

Cobblestones are drawn at 2.7 m per texture tile, so a stone is about the size of a boot. Grass is an olive moor grass whose blades aren't lit straight from above, so it doesn't glare white under the top-down camera.

Characters and props are a further **45% desaturated** (`desat: 0.45`) so the hero's red and the UI gold stay the only strong colours.

### 2.4 Palette
| Role | Colours |
|---|---|
| Stone, cobbles | warm grey-brown `#6e665a` → `#9a9286` (stone tint), dark grit joints |
| Plaster | desaturated grey-beige, brightness 0.60–0.72 |
| Roofs (slate and old tile) | `#4b4f55` `#5c4b40` `#41454c` `#664a3a` `#50504c` |
| Wood | weathered grey-brown, darker timber `#4b3424` |
| Vegetation | dry olive: grass hue 0.14, leaves hue 0.19 |
| Accent: blood, banners | `#7a1e1e` |
| Accent: fire, lamps, UI gold | `#ffa04a`, `#d9c08a`, `#a88a52` |
| Life / mana | `#9a0606` red, `#12389a` blue |

### 2.5 Surfaces and textures
All textures are currently painted by code at load time (`src/render/textures.js`, dark mode `grim: true`). Every surface gets a **normal map** made from its height data, so hard light picks out relief.

- **Cobblestones (the signature surface):** rounded, worn stones with domed tops, cut-off corners and a slight random tilt per stone, so each catches light differently. Thin joints packed with dark grit. 1024 px, repeating every 4.6 m, with large-scale variation on top so the repeat isn't visible.
- **Plaster:** stained, with drip marks; patches have fallen away to show the stone underneath.
- **Stone blocks:** darker, irregular, with weathered mortar.
- **Ground blending:** cobbles, packed dirt and grass are blended per pixel from a painted mask with noisy edges. Hard edges between materials are not allowed.

Standard: replace these with scanned or hand-authored texture sets (2K colour + normal + roughness) once there is an art budget, without changing how materials are set up.

### 2.6 Architecture
Late-medieval to early-modern harbour town, worn and lived-in (`buildHouse` in `src/render/world.js`):
- Stone ground floors, plaster or half-timbered upper floors, with upper floors sticking out over the street.
- Pitched slate and old-tile roofs with chimneys; some chimneys smoke.
- Shuttered windows with stone sills and flower boxes. Glass glows warm at night, about 60% of windows lit.
- Stone town walls with battlements, round towers and a gatehouse arch with red banners.
- The tavern (The Drowned Raven) has a hanging sign, a lantern, and an interior with the front walls cut away.
- **Street clutter is required:** sacks, crates, barrels and firewood along the walls, and loose stones on the cobbles. An empty street reads as unfinished.

### 2.7 Vegetation
`src/render/nature.js`:
- **Grass:** instanced clumps of 9 real curved blades, darker at the root and lighter at the tip, swaying in wind gusts. Grows in uneven, natural patches with a few wildflowers. Dark fantasy uses about 28% of the density of Classic, so the town reads as paved and trodden.
- **Trees:** generated branching trunks with root flares. Leaf cards sit at the branch tips and their lighting points outward from the canopy, with darker leaves deeper inside. Species: oak, birch, pine, cypress, bush. Every tree fades when it hides the hero.
- **Wind:** one shared time value drives grass, leaves (sway plus flutter) and banners.

### 2.8 Characters
- Target height 1.8 m. Every humanoid has the same joint hierarchy (hips, torso, neck and head, shoulder → elbow → hand, hip → knee → ankle), so animations and armour work on all of them.
- **Dark fantasy figure** (`src/render/hero.js`, used for the player, other players and townsfolk):
  - **Body:** limbs and torso are turned profiles with real muscle shape (calf, thigh, forearm, chest), not capsules. Broad trapezius slope, deltoids, flattened chest, pelvis.
  - **Face:** brow, eyes, nose, ears, mouth, a cropped hairline, and an optional trimmed beard.
  - **Hands and feet:** hands with curled fingers and a thumb; tall boots with a turned cuff, sole and heel.
  - **Clothing:** a tunic whose front and back panels swing with the legs so they never cut through them, a belt with buckle and pouch, bracers, and a collar.
  - **Cape (heroes):** simulated every frame. It hangs at rest, streams back when running, lifts in a leap, flutters, and is pushed clear of the back leg.
  - **Materials:** cloth weave and leather grain detail normal maps. A cool rim light on every character material keeps silhouettes readable on dark cobbles, and a soft contact shadow sits under the feet.
  - **Weapons:** tapered blades with a fuller, cross-guard and pommel; a flanged war hammer; a recurve bow on a curve; a crossbow with a steel prod; and a painted heater shield with a boss.
  - **Draw calls:** static parts of each joint are merged into one mesh per material.
- **Animation** (keyframed poses blended over a procedural base, all in `hero.js`):
  - **Locomotion:** stride-matched walk and run, so feet don't slide. Pelvis bob, sway and yaw, counter-rotating chest, forward lean when running, arm swing with elbow bend, ankles that keep the feet flat, and a lean into turns.
  - **Idle:** breathing, a slow weight shift and looking around. After any fight action the character drops into a **combat stance** for 4 s: knees bent, weapon up, shield forward.
  - **Attacks alternate by weapon:** one-handed diagonal slash and backhand; two-handed overhead chop and horizontal sweep; hammer overhead smash; bow draw to the cheek and release; crossbow shoulder-and-recoil.
  - **Skills:** Heavy Strike (big overhead with a lunge), Cleave (wide sweep), Ground Slam (hop and smash into a deep crouch), Leap Slam (crouch, launch, tucked in the air, impact landing), War Cry (gather, then roar with arms wide and a shake), Whirlwind (three spins, arms out), Rain of Arrows (bow aimed high), Focus (arrow drawn to the chest, head bowed), Power Shot (long draw).
  - **Other moves:** dodge roll (a tucked forward roll around the body's centre), hit flinch, and death (stagger, knees buckle, fall backwards with a small bounce).
  - **Weapon trails:** swords and hammers leave a warm additive ribbon during the strike window of each swing.
- **Goal:** skinned 3D models with motion-captured animation, made with Meshy and cleaned up in Blender. The **bandit** already uses a Meshy model with six animations: idle, walk, run, sword slash, hit reaction and dying backwards. Anything without a model falls back to the code-built figure.
- **Player archer (Dark fantasy, Meshy):** `public/models/player_archer.glb`, driven by `src/render/meshy-hero.js` with the same interface as `hero.js`. It has 14 motion-captured clips from Meshy's library: idle, archery aim (combat stance), walk, run, three archery shots, two draw-from-back shots, a charged cast, forward roll and fire, drinking, hit with bow, and dying backwards. Each game move plays a trimmed piece of a clip, rescaled so the string is released when the arrow fires (220 ms after the shot). The basic shot draws from the waist, holds and releases. Power Shot uses a deep draw. Rain of Arrows throws both arms at the sky, Focus is a crouched gather, the dodge is a dive-roll that comes up kneeling, then hit and death. The clips stand side-on, so the body turns about 80° into the shot; while walking only the spine twists, and shots play on the upper body so the legs keep walking. Four more library clips were added on 14 Nov 2026 for the Frost skills' own casts (`slam`, Charged Ground Slam, for Frost Nova; `sweep`, Skill 1, for Frost Ward; `throw`, Crouch Charge and Throw, for Frost Trap; `hurl`, Crouch Pull and Throw, for Blizzard; 3 credits each; the pipeline keeps old clips' batches and only orders new ones). The bow sits in the left hand and the crossbow lies level along the aim. His rig has no finger bones and Meshy animated him with open hands, so a weapon across the palm looked as if it floated: at load the fingers are bent round in the bind pose (`curlFingers` in `meshy-hero.js`: a fist on the bow hand, half closed on the string hand; worn gloves are bent the same way), the grip is placed in the hollow of the fist (`fistPose`, from a frame read off the hand mesh itself), and each frame the wrist is turned by up to 63° so the bow stands upright with the string away from where he faces, or the crossbow points level the way he faces (`holdWeapon`). All five bow tiers (Short Bow, Hunting Bow, Longbow, Recurve Bow, Warden Bow) and the Light and Heavy Crossbows are Meshy models (`public/models/items/bow_m0-4.glb`, `crossbow_v0-1.glb`, Dark fantasy only; `MESHY_TIERS` in `src/render/item-models.js`, fitted by `tools/blender_meshy_items.py` with the grip at the origin), used in his hand and as loot on the ground; they carry no string, so the archer draws a live one between their nocks that bends back to his drawing hand during the draw and snaps straight on release. Archers wear their own armour pieces where one exists for the item's rarity (one look per slot and rarity, matching the painted archer icons; Normal is done: leather cap, quilted vest, bracers, boots). They're fitted in Blender (`tools/blender_archer_armour.py`): placed from his measurements, the inner lining removed, shrunk onto his body (smoothed, so the relief survives) and skinned with the body's own bone weights; the game rebinds them to the live archer's bones (`wear` in `src/render/meshy-armour.js`), so they bend with him like his clothes. While a vest or cap is worn, the body underneath stops drawing (chest and back, or the top of the hair: `aZone`), so his jerkin straps and hair can't poke through. `tools/blender_wear_review.py` renders him wearing pieces in any animation pose. Other rarities fall back to the shared sets. Shared armour shows on him too: `src/render/meshy-armour.js` hangs an empty for each armour joint on the matching Meshy bone, placed and sized from the vertices that bone moves (limb lengths and girths, chest width and depth, head size), so the same Blender sets fit this body over its clothes. The four archer looks share the model and differ by colour: his shirt, sleeves and shoulder mantle take the look's coat colour (oxblood, slate blue, olive, plum-grey), picked out in the shader as the low-saturation blue-grey cloth of the texture, so skin, leather, hair and trousers keep their own colours.
- Hero looks (picked on the start screen): oxblood coat, slate-blue coat, olive coat, or a hooded grey.
- **Worn armour shows on the character** (`src/render/armour.js`): helmet, body armour, gloves and boots, with five looks per slot that follow the item names, so a level band reads at a glance:

  | Tier (item level) | Helmet | Body | Gloves | Boots |
  |---|---|---|---|---|
  | 0 (1–4) | Leather cap | Quilted padded jack | Cloth rags | Leg wraps |
  | 1 (5–8) | Mail coif | Leather jerkin with cross straps | Leather gloves | Leather boots |
  | 2 (9–12) | Pointed nasal helm | Mail hauberk with short sleeves | Studded gloves | Tall riding boots |
  | 3 (13–16) | Barbute with a T-shaped opening | Riveted brigandine, steel shoulder caps | Mail gauntlets | Steel greaves and knee cops |
  | 4 (17+) | Flat-topped great helm | Plate cuirass, layered pauldrons, gorget | Plate gauntlets | Plated sabatons |

  Trim colour shows rarity: brass (normal), gold (rare), bronze (unique), glowing red-gold (legendary). A helmet replaces the archer's hood; closed helms (tier 3+) hide the beard. Steel is kept dark and matte to sit in the grim palette. Other players see your armour too: the server sends it as `ar: [helmet, body, gloves, boots]`, each `tier × 4 + rarity + 1` (0 = nothing).
- Enemies must be recognisable by silhouette and colour alone, before you read their name: bandits wear a red bandana, the captain is larger and darker.

### 2.9 Effects (VFX)
- Particles are camera-facing sprites in two pools: additive (fire, sparks, muzzle flash, embers) and normal (smoke, blood, dust).
- Fire comes from chimneys, the campfire, the forge and the tavern hearth. A point light flickers with each one.
- Combat: blood burst on hit, sparks on a sword hit, a muzzle flash with gun smoke and a tracer line for the flintlock, a gold ring of particles on level-up, and dust puffs from running feet.
- Atmosphere: dust drifting in the sunlight around the camera.
- **Frost path, solid ice (Dark fantasy, `src/render/frost.js`; reworked 14 Nov 2026 with its own casts and sounds):** Ice Shot draws frost into the arrow, flies with a crystal head trailing glittering ice dust, bursts into a cluster of crystals on the target (`burst`) and breaks into real ice splinters that tumble on behind, land and melt, leaving rime on the ground. Hail Barrage opens with a breath of frost; each hailstone cracks on the target and the sixth freezes it in a burst of crystals. Frost Trap is thrown (a crouch and a throw along the ground, `throw`): the iron ring tumbles through the air (`throwTrap`) and lands with a clank and a crack of frost, set with ice crystals over a slowly turning rune; when it springs, a column of ice shoots up the middle (`column`), a dome of frost swells out and shatters (`dome`), crystals burst up round it with a shockwave and rime. Frost Ward is cast with arms flung out (`sweep`): a glassy dome closes over the archer and crystals rise round his feet; the coat of ice (his own body drawn again, pushed out a little, brightest at the edges, crystals turning around him) shatters off him when it ends. Frost Nova drives a fist into the ground (`slam`): a dome of ice swells to the skill's radius and shatters into splinters, with a shockwave, two rings of crystals and rime. Blizzard hurls an orb of ice at the sky with both arms (`hurl`, `orb`); it bursts into the storm cloud, and a stream of hail (`hail`: one instanced mesh of 110 splinters recycled as they land) falls through the area with ice arrows, whirling snow and frost on the ground, lit by cold flashes. Frozen creatures stand in a rough block of ice with crystals jutting out of it (`encase`), which breaks off them when they thaw or die (`thaw`). Sounds: a cold rush at every cast (`icecast`), `freeze` when something freezes solid, `shatter` for breaking ice, `icecrack`, and the Blizzard's `gale` (CC0 recordings, `public/sfx/CREDITS.md`).
- **Fire path, real flames (Dark fantasy, `src/render/fire.js`, 13 Nov 2026):** flames are drawn by a small noise shader on cards that turn to face the camera. Every flame on screen shares one instanced mesh, one draw call in all.
  - **Explosive Arrow:** a heavy draw with embers pulled into the arrow, which flies with a burning head. It bursts into a fireball with a fire shockwave and a ring of flames round the blast. It leaves scorched ground with glowing embers that cool down.
  - **Incendiary Shot:** fire bursts up along the arrow's whole path as it passes, leaving a scorched stripe.
  - **Flame Vault:** a new leap animation (arms up as he springs, landing in a crouch), a ring of fire at take-off and fire trailing him through the air. The patch left behind burns with flames all through it and a wall of flame round its rim.
  - **Kindle:** a pillar of fire round the archer. While the buff lasts, a fire sigil turns at his feet with small flames round it.
  - **Meteor Arrow:** an arrow loosed at the sky and a fire sigil growing on the target. A flaming rock crashes into it: a big fireball, flying rocks, then the area keeps burning.
  - **Phoenix Arrow:** a bird of flame with beating wings flies the line, and the ground bursts into flame behind it. Burning enemies that die explode.
  - **Burning:** enemies set alight (every fire skill; Kindle on half its arrows) have flames licking up their body, sized to the creature, for as long as the burn lasts. The burn itself is unchanged: 60% of the hit again over 4 s, ticking twice a second (`ignite` in `shared/sim.js`).
  - **Cost** (measured): the worst case, a meteor, burning ground, a phoenix and five burning creatures together (~350 flames), adds 0.15 ms to the frame. Nothing is left behind once the effects end.
- **The Hollow Deep, the first dungeon (13 Nov 2026; `shared/dungeon.js`, `src/render/cave.js`):** a cave on the northern edge of the map (44, −91).
  - **Mouth:** on the main map it's the Meshy wolf den made huge, with torches either side, labelled "The Hollow Deep · Dungeon · your level" on the world map.
  - **The way out (15 Nov 2026; `Sim.openWayOut`):** when a dungeon's boss falls, a golden portal opens a few steps from where he fell (the town portal's swirl, in gold). Click it and you walk in and come out at the dungeon's door in the world, with the "cleared" loading screen; the copy ends as if you'd walked out. The tracker says so.
  - **Private copy:** going in gives that player their own copy (zone `cave~<n>` on the server, plain `cave` to the client; `server.js` rewrites it per player). A loading screen covers going in, coming out and waking outside after dying (`src/ui/loading-screen.js`): a cave arch drawn in SVG with layered rock lit from the passage, torches, embers and fog, and a card with the place's name, what waits inside (152 creatures, The Hollow King, your level), a progress bar and a tip. Four versions: going in (amber torchlight), leaving (cool daylight), leaving a cleared cave (gold), and dying (blood red). It stays up at least 1.3–2.2 s, and the cave is built behind it the first time. **Painted scenes (15 Nov 2026, Dark fantasy):** the user's paintings of where you're going now fill the screen behind the card (`PAINT` in `src/ui/loading-screen.js`, `public/img/loading/*.webp`, 240-310 KB each): going into the Hollow Deep (wolves, cultists and the Hollow King's hall), into Frostfang Glacier (golems on the frozen lake), out of the Hollow Deep or back through a portal to the wilds (the forest path down to the town), out of the glacier (its ice cave in the mountainside), and a town portal home (Ravenhold's harbour square at dusk). Dying darkens it red, a portal tints it blue; the painting drifts slowly closer while you wait. The bar is wider and framed, with "Loading..." above it (amber, or ice-blue for the glacier). The SVG art stays underneath for the moment before a painting has loaded; the paintings are fetched in the background a few seconds after the game starts, so in practice it's there at once.
  - **Layout** (made bigger twice the same day): 19 chambers joined by 20 tunnels.
    - The first half: the mouth, a wolf den, the cultists' shrine with its altar, a hall, a crossing, a long gallery and an antechamber. Three side branches each hold a cave bear: the pit and the wolves' nest beyond it, the pool, and the ossuary.
    - The deep half is a loop with two ways to the gate: the hub, the catacomb (coffins, skulls) and the Hollow forge (a fire pit, anvils, banners) on one side; the old mine (rails, timber props, a cart, lanterns), the underground lake and the glowing mushroom grotto on the other. Beyond the gate lies the throne room, with six braziers and gold rings on the floor.
    - Who lives where is the `LIVES` table in `shared/dungeon.js`; their spots are placed from it (seeded, so always the same).
  - **Monsters:** 245 of them since 14 Nov 2026 (152 before; wolves and cultists ×1.6 in the chambers, ×1.5 in the tunnels): cave wolves, Hollow cultists, Hollow Brutes, four cave bears, all at the entering player's level (the bears one above). They never come back.
    - 156 live in the chambers, spread out to the walls; each chamber's creatures fight as one pack.
    - 56 lurk in the tunnels (`TUNNEL_LIVES` in `shared/dungeon.js`), two to four in every tunnel, so there is no quiet walk between fights; each tunnel is its own pack.
    - **Hollow Brute** (new, elite): 210 HP, hits 9–14 every 1.9 s, slow (1.45 m/s), reach 2 m; the big bandit model recoloured. One or two guard each deep chamber and the gate.
  - **The cave itself** (redone the same day): the floor is darker at the walls and lighter in the middle, with moss, puddles and cracks; rocks are flat-shaded with per-rock tints; torches, braziers, crystals, the fire pit and the mushrooms throw pools of flickering light on the floor (one additive mesh, no real lights).
  - **Objective:** the tracker shows "Kill all the monsters in the cave (n/245)", then "Defeat The Hollow King", then "The cave is cleared".
  - **The boss, The Hollow King:** a huge ancient cave bear, two levels above the player, waking when the last monster dies. His skills:
    - between skills, a normal paw attack every ~1.5 s with a claw sweep you can see; every third blow is a two-swipe maul (the second swipe 0.5 s later, 70% damage). A skill waits for a swipe to finish.
    - a slam on the ground where you stand, after a one-second red warning circle
    - a charge through where you stood, after a red warning line
    - three cave wolves called out of the dark at two thirds and one third of his life
    - attacking faster below a quarter of his life
  - **His drop:** a big pile of gold, a guaranteed Unique for your class (30% a Legendary), three more items with +150% rarity, and two healing potions.
  - **Dying inside:** you wake outside the mouth and the copy is gone, so going back in starts it afresh. Walking out, or disconnecting, ends the copy too.
  - **Looks:** the cave creatures are the existing wolf, bandit and bear models recoloured (`STAND_INS` in `src/render/models.js`). New Meshy models can replace them later.
- **Frostfang Glacier** (the second dungeon, levels 15 and up; 14 Nov 2026; `shared/glacier.js`, `src/render/glacier.js`). It replaced a dark flooded crypt (Blackwater Undercroft) that was too gloomy and too like the Hollow Deep. An ice world open to a white sky with snow always falling, reached through an ice cave in the side of Frostfang Ridge at (146, 40), the east edge of the wilds (a snowy mound with an arch of ice spears; world map "DUNGEON · LEVEL 15+").
  - **Dungeons are a registry** (`DUNGEONS` in `shared/dungeon.js`): each has a key and zone ('cave', 'glacier'), name, minimum level, bounds, its walkable shape, start, exit, its door on the main map (`mouth`), where you stand when you come out (`outside`), packs, boss and the boss's summoned minion. Portals carry `dungeon: key` / `leave: key`. The server rewrites private copies ('glacier~3') to the plain key for the client.
  - **Shape:** rooms (circles) and tunnels (capsules) like the Hollow Deep, plus free-form areas (polygons: the frozen lake), holes cut out of them (open water on the lake, the crevasse) and bridges walkable over a hole (`insideDungeon` in `shared/dshape.js`).
  - **Its people (15 Nov 2026):** 93 creatures, nearly twice the 49 it had (the user: "significantly more enemies"): `LIVES` in `shared/glacier.js`. Checked with `npm run balance:glacier`: playing well, every area is won with 0-1 potions (the Frozen Lake now takes 2-2.5 minutes); the Colossus 2 of 3 at levels 15 and 16, 3 of 3 at 18 (4-4.5 potions), a little harder than before because potions now restore over time and mana returns more slowly.
  - **Layout, west to east:** the Ice Gate → the Snowbound Pass (a winding canyon) → the Frozen Lake (a sheet of blue ice with six patches of open water to walk round, frozen boats) → two ways to the boss: north through the Crystal Grotto (glowing crystals), the Geode and the Deep Grotto to the Frost Hall; or east across the Crevasse on two narrow ice bridges to the Far Ledge and the Frozen Falls (mist). South of the lake, the Frozen Shrine (frozen statues, an altar). The Hall of the Colossus is in the north-east, with a ring of ice pillars on a floor of old blue ice and frost runes.
  - **Creatures (milestone 4):** 49, two or three kinds a room: 25 Shard Golems (small, quick, 60 hp, hit 3-5, notice you at 5.5 m), 8 Ice Golems (big, slow, 220 hp, hit 8-12 every 2.3 s, notice you at 6 m), 8 **Rime Casters** (45 hp; keep 4.5-9.5 m away, back off if you close in, and every 2.6 s aim along a red line for 0.45 s, then throw an ice shard that flies 10 m/s up to 11 m: step aside or roll; a hit does 5-8 and chills; walls stop it) and 8 **Pale Cultists** (the Pale King's masked servants, bone-white; 70 hp, hit 3-5, 25% fire resistance; at the shrine and on the ways to the Colossus). Golems and casters resist frost 25% (every archer build works; fire is best). Guardians at your level +1: the Crystal Matron 650 hp (hits 4-7; pillars 70), the Bridge Warden 520 (9-13), the Pale Herald 480 (4-7), the Glacial Colossus 1800 (7-11, 35% frost resistance). (All before level scaling: ×(1 + 0.3 per level) life, ×(1 + 0.18 per level) damage.) Looks: existing models, no Meshy credits: casters in the glassy ice look, cultists and the Herald in a bone-white 'pale' look (the Herald glowing faintly violet).
  - **Balance (14 Nov 2026):** checked with `npm run balance:glacier` (tools/glacier-balance.mjs): an archer of level 15, 16 and 18 in rare gear a level below, five potions, Explosive Arrow and Power Shot at rank 5, against each area's creatures, each guardian and the Colossus, played two ways (standing and shooting; playing well: pillars first, out of red circles, rolling back). Playing well at level 15: areas 2-60 s with no potions, guardians 65-91 s with up to half a potion on average, the Colossus 64 s with 3 (3 of 4 won). Ignoring the Matron's pillars loses, as it should. Before this pass (70 golems, golems 72/270 hp hitting 4-7/11-17, 40% frost resistance), a level-15 archer lost the Matron, the Herald and the Colossus most of the time and took 15-20 damage a second from the bigger packs. After milestone 4 (casters and cultists in, `npm run balance:glacier`, playing well): level 15 areas 3-65 s with no potions, guardians 62-98 s with 0-1, the Colossus won 4 of 4 in about 120 s with 3-4 potions; level 16 and 18 alike (the Colossus 3 of 4).
  - **Objectives, not a full clear (milestone 1, 14 Nov 2026):** each dungeon has a rule (`rule` in `DUNGEONS`): the Hollow Deep's is 'clear' (kill everything, the boss wakes); the glacier's is 'gates'. **The Ice Wall** (two barriers of ice: across the tunnel north to the Crystal Grotto and across the neck east to the Crevasse) seals the Frozen Lake; the way south to the shrine stays open. **Three fire braziers** on the lake melt it: stand beside one and press **F** (a prompt says "F  Light the brazier"), click it to walk over and light it, or hit it with fire (Explosive Arrow landing on it, Incendiary Shot through it, Flame Vault from beside it, anything burning next to it). When all three burn the wall sinks and melts. Walking into a standing wall, or clicking past it, says what opens it. The tracker reads "Light the braziers 0/3", then "Defeat the Glacial Colossus". Gates are server-side: each copy gets its own walkable grid with the gate cells blocked, given back when it opens (`gateGrid`, `setGate` in `shared/sim.js`; data in `BRAZIERS`, `GATES` in `shared/glacier.js`); the client draws them from `me.dg` (`br`, `open`). The minimap shows the wall and the braziers (orange when lit). Checks: `npm run check:glacier`.
  - **Guardians, Frost Runes and the Colossus Seal (milestone 2, 14 Nov 2026):** three guardians, one per area, in any order (the shrine's is reachable before the Ice Wall melts). Each is an elite with a name plate, drops a **Frost Rune** (a glowing blue stone, yours only, it doesn't vanish; click it) and a better-than-elite drop (a Unique for your class, 15% a Legendary, one more item with +100% rarity, gold). **The Crystal Matron** (Crystal Grotto, 560 hp): three violet crystal pillars (70 hp each, shoot them) give her a shield that takes 85% off every hit while any stands (a violet bubble; hitting her says "Shielded: break her crystal pillars first"); she grows one back every 30 s while she fights, and bursts crystal round herself (a red circle). **The Bridge Warden** (the far end of the ice bridges, 650 hp): a slam where you stand (a red circle, 1.2 s); caught, you're thrown 4.5 m back along the ground, stopping at the last walkable step, so never into the crevasse. **The Pale Herald** (the Frozen Shrine, 520 hp): a slow frost nova (a 6 m red circle round her, 2 s to walk out; caught, hurt and chilled) and, at half life, two **Pale Cultists** (95 hp, 25% fire resistance). **The Colossus Seal** (deep-blue ice with three rune stones on each face that light as you gather runes) closes both ways into the Colossus's hall; the third rune breaks it and the Colossus wakes. The tracker shows "Frost Runes n/3" with the guardians still standing and where. Each boss or guardian's abilities are its own method, named in `BOSS_AI` (`shared/sim.js`); the Colossus still uses the Hollow King's until milestone 3. Looks: existing models tinted (`STAND_INS`), no Meshy credits; the pillars are drawn as crystal clusters (`pillarView` in `src/render/glacier.js`).
  - **The Glacial Colossus's own fight (milestone 3, 14 Nov 2026; `tickColossus` and `COLOSSUS` in `shared/sim.js`):** three phases by his life. **100-60%:** his slam (a red circle where you stand, 1.1 s) and **falling icicles**: 3-5 red circles round you (one where you stand), the ice lands 1.2 s later; he keeps fighting meanwhile. **60-30%:** **ice armour** (a clear blue shell; 70% less damage) until he comes within 2.6 m of one of the **four burning braziers** in his hall: lead him past one and it shatters; it forms again 20 s later. **30-0%:** a **whiteout** every 25 s (the screen goes white for 8 s but for a circle round you; the snow blows harder), up to six Shard Golems join him, and he swings faster. **After 7 minutes** he rages: every blow 2.5 times as hard. Each change has one line on screen ("His ice armour forms: lead him past a burning brazier to melt it", "The storm breaks: whiteouts, and golems out of the snow", "The Colossus rages") and the tracker's hint follows the phase. 1800 hp before level scaling (`npm run balance:glacier`: playing well at level 15-18 he takes 80-145 s and most of five potions, and kills the archer about one time in four; ignoring his mechanics usually loses).
  - **Checkpoints, quest and rewards (milestone 5, 14 Nov 2026):** **dying in the glacier** wakes you at the Ice Gate of your own copy ("The cold lets you go… you wake at the Ice Gate. What you have done here stays done"): lit braziers, the melted wall, your runes, dead guardians and the broken seal all stay; creatures that were fighting you go home and heal. Leaving still ends the copy, and the Hollow Deep is as before (death ends it). Dungeons that keep a checkpoint have `checkpoint: true`. **The Frozen Host** (Chapter V, after Act 1's "Smoke Clears", level 15, from and to Captain Edda Hale): the Pale King's servants are gathering in the glacier; steps: enter Frostfang Glacier, melt the Ice Wall, Frost Runes taken 3, defeat the Glacial Colossus, then back to Edda (3,500 xp, 1,500 gold, a Unique bow, a Unique amulet, five healing potions). Its steps are a new type, `dungeon` (`ev`: enter, icewall, rune with a goal, boss), counted from what's already done in the copy you're in, so runes taken before the wall melts still count. While it says to enter, the gold beam and the map point at the ice cave. **First clear** (saved per character as `clears`): a Unique for your class at the Colossus's feet and +3,000 experience; later clears are only counted. **Each boss's own Legendary** (never rolled anywhere else): The Matron's Prism (amulet: critical hits restore 2% of your life; crit, life), Wardenstride (boots: nothing knocks you back, Chill slows you half as much; armour, move speed), The Herald's Veil (helmet: whatever strikes you is chilled for 2 s; life, armour), Glacierbreaker (bow: hits on chilled enemies have a 20% chance to freeze them for 1 s; frost damage, crit). The guardians drop theirs 10% of the time (instead of their Unique), the Colossus 15%.
  - **Entry:** level 15 and up ("Frostfang Glacier is for level 15 and up" below that). A private copy per player like the Hollow Deep; dying or leaving ends it; you come out (or wake) beside the ice cave. Chests: the same rules as the Hollow Deep (four iron-bound chests per run, in rooms other than the gate and the hall).
  - **Looks (reworked 14 Nov 2026 after snowy-cliff screenshots from Diablo IV):** cold blue dusk (sun 1.9 cold white, blue sky light, exposure 0.92, blue-grey fog 32-88 m) and heavy snowfall. The land is one height-mapped mesh (`terrain()` in `src/render/glacier.js`): the paths are flat; past their edges it rises in stepped, snow-capped dark rock cliffs on the far side (away from the camera, so they never hide the hero) and drops into misty chasms on the near side, with a forest of frosted dead pines on the slopes far below; the crevasse is a real drop crossed on snow-topped rock spans with icicles. Tall rock crags stand out of the rising cliffs; boulders have snow on their tops only. Trodden trails run down the passages; mist sheets lie in the chasms; ice shards, glowing crystals, frozen boats (snow on them) and the lake's blue ice stay. On the snow the chat lines get a dark backing (`body.zone-bright`).
  - **Second pass (same day):** a surface shader on the land adds grain and banding to the rock, soft unevenness to the snow and glints that twinkle; some cliff faces are old blue glacier ice instead of rock; snow blows low along the ground (a `gust` emitter). Golems spray ice chips instead of blood and, when they die, shatter in a burst of shards, glints and frost with the crack of breaking ice (the Colossus shakes the screen), and their bodies vanish. The Frozen Shrine has six warriors caught in the ice mid-swing (the bandit model in its ice look, posed once, each in a clear ice block) round a stepped stone altar with snow and a glowing crystal. Sound: the glacier has its own mix now (cold wind, the wilds music, open-air reverb), not the cave's drips.
  - **Maps (14 Nov 2026):** the minimap (Dark fantasy) shows the same painted art as the world map, made once per zone and shared (`zoneArt` in `src/ui/world-map.js`): the town's roofs, walls, roads and woods; the glacier's snowy paths over a dark chasm full of frosted pines, the cracked lake with its open water, the crevasse and its two bridges, glowing crystals, the shrine's ring and the Colossus's rune circle; the Hollow Deep's worn stone among black rock. The ice cave's mouth is painted on the town's map. On the minimap: a gold arrow with a soft cone of sight, red creatures (elites ringed in gold, bosses big), and the edges darkening like the world map's. It's painted when the browser is next idle; the plain map stands in until then. Classic and High fantasy keep their old minimap.
  - **Golem models:** one Meshy ice golem (14 Nov 2026; `public/models/ice_golem.glb`, 1.1 MB, 1024 px textures; clips idle, walk, run, attack, hit, death) used at three sizes: Ice Golem 2.4 m, Shard Golem at 0.62 and paler, the Glacial Colossus at 1.9 (about 4.6 m) and paler still so he stands out on his hall's blue floor (`STAND_INS` in `src/render/models.js`). Golems fight with their fists: the sabre every Meshy humanoid gets is skipped for it (`UNARMED`). The faint dark fringe round their outlines on the snow was the anti-aliasing pass, not the model (fixed in `src/render/post.js`). If the file is missing, the bandit turned to ice stands in. The loading screens into and out of the glacier (going in, dying there) are blue-white ice with glacier tips.
  - **Test commands** (RAVENHOLD_DEV=1): `{c:'dungeon', k:'cave'|'glacier', lv}` puts you straight into a fresh copy; `{c:'room', r:id}` jumps to a room or area of the dungeon you're in (an unknown id lists them); `killnear`, `chests`. `{c:'braziers'}` lights every brazier in your copy. `{c:'runes'}` gives all three Frost Runes (the seal opens); `{c:'mini', m:'matron'|'warden'|'herald'}` puts you beside a guardian; `{c:'hp', k, f}` sets a boss's or guardian's life to a fraction (k: its kind or guardian id). `{c:'phase', n:1|2|3}` sets the Colossus's life to that phase; `{c:'enrage'}` makes him rage in a second. `{c:'act1'}` marks Act 1's quests done (to take The Frozen Host straight away).
  - **Testing:** start the server with `RAVENHOLD_DEV=1` to allow test commands (`{t:'dev', c:'tp'|'tough'|'clear'|'boss'|'die'|'time'}`, `devCmd` in `shared/sim.js`). Never set it on a real server.

- **Town portal (13 Nov 2026; "Town portal" in `shared/sim.js`, `src/render/town-portal.js`):** press **T** or the portal button at the right end of the bottom bar.
  - **Casting:** a 2.5 s cast outside the town walls (the button fills as it goes). Moving, attacking, using a skill, rolling or being hit breaks it.
  - **Arriving:** you land on the town square beside your end of the portal, with the portal loading screen (a blue vortex). The bar button turns into **Return**.
  - **Going back:** walk into your portal (click it, or press T in town) to return to the exact spot you cast it from; then it closes. The far end can also take you to town again while it's open.
  - **In the Hollow Deep:** your copy of the cave is kept while your portal is open, so you can sell, forge and come back to it as you left it. Walking back in through the cave mouth starts a fresh copy and closes the portal. Dying in the cave closes it too.
  - **Where it shows:** both ends stand in the world (only you can use yours), as blue rings on the world map and minimap. Your far end in the cave shows at the cave mouth on the town map.
  - **Limits:** one portal per player; it closes after 15 minutes or when you log out.

- **Day and night (13 Nov 2026; `DAY` in `shared/world.js`, `applyLighting` in `src/main.js`; Dark fantasy only):** one clock for everyone, kept by the server and sent with every snapshot (from the wall clock, so a restart keeps the time).
  - **Length:** a full day takes 40 minutes (an in-game hour is 100 s): day 06:30–18:00, dusk to 21:00, night 21:00–04:00, dawn to 06:30.
  - **Light:** the theme's day, dusk and night palettes are blended (sun, sky and ground light, fog, exposure, the colour grade). The sun rises in the east, crosses high at noon and sets low, so shadows swing and lengthen through the day. At night the moon's cold light takes over, the town's lamps and windows light up, and the lanterns glow.
  - **Clock:** a sun or moon with the part of the day and the hour sits at the foot of the minimap.
  - **Night brightened (14 Nov 2026):** the wilds at midnight were near black (about 2% screen brightness against 15% at noon). Night is now moonlight rather than darkness: a stronger silver-blue moon (1.9, was 1.6), a clearer blue sky light (0.8, was 0.75, and bluer), a little more exposure (1.38, was 1.45 with a darker grade), and a softer night grade: contrast eased by 12% so the darks aren't crushed, a faint blue lift in the deepest shadows, a lighter vignette. Around the hero, a soft pool of warm lantern light on the ground (an additive disc 9 m across, fading in with the night). Measured at midnight: the wilds 16%, the town square 23% (noon 15% and 28%); it still looks like night, blue and dim at the edges of the screen, but monsters, paths and props are readable. Dusk is lighter too (13% in the wilds, was 9%).
  - **Not affected:** the tavern and the cave keep their own fixed light. The other themes keep the N key's day/night switch.
  - **Testing:** `{t:'dev', c:'time', h}` sets the hour for everyone on a test server.

### 2.10 User interface
Blackened iron with worn gilt. Fonts: **Cinzel** for headings and names, **Alegreya Sans** for body text. The layout follows the three UI mockups (bottom bar, Character window, Skills window). Classic and High fantasy keep the original HUD.
- **The front door (14 Nov 2026; `src/ui/landing.js`, `landing.css`):** one painting behind every page: Meshy's sharp repaint of the mock-ups' harbour at dusk (`tools/meshy-image.mjs`, `public/img/harbour_1x/2x.webp`), mirrored so the open water, the ship and the castle sit under the headline and the lit houses under the card. It drifts slowly, embers rise and mist rolls along the quay (all still with reduced motion). A top bar (crest, The World / How to Play / News, Log in or Create account), a large headline with "N adventurers in Ravenhold right now", and a frosted card with gilt corners. **Welcome back** (log in: username, password with a show/hide eye, Remember me, Forgot password?, Try as guest), **Create your account** (username, optional email that is only stored, password and confirmation with hints, Terms and Privacy to tick), the one-time **recovery code** page and the **password reset**. Once in (account or guest), the **dashboard**: "Welcome back, <name>" over the rooftops, the character card with a live 3D figure (the same `preview.js` figure as the Character window, wearing their gear), gold, Life/Mana/XP bars and six tiles (Damage, Armour, Crit, Strength, Dexterity, Intelligence) from the server's view of the save (`POST /api/summary`, `Sim.preview`), a **Return to Ravenhold** card with where they are, a character picker and PLAY GAME, **Your time in Ravenhold** (total, this week, last session and a seven-day bar chart from the playtime the server now keeps in every save: `play` in `Sim.serialize`), and the **Current Quest** with a journal pop-up. The **Characters** page lists them as cards (select, delete, + New character), the **new-character** page shows the live figure while you pick a class and a look, and the **Account** page holds the password change, the recovery code and "log out everywhere". Guests see a bar inviting them to make an account; the footer keeps the Classic / Dark / High fantasy switch. The PLAY button waits until the models are loaded.
- **Bottom bar** (one framed panel):
  - **Left:** menu buttons with icons and keys: Character (I), Skills (K), Passives (P), PvP (O). Red badges show unspent points, and PvP glows red when it's on.
  - **Centre:** curved life (red) and mana (blue) bars with a gilt crest between them. Below them is the hotbar: LMB attack, RMB and 1–4 skills, then Q and E potions with counts and Space roll, with cooldown sweeps. At the bottom are the level and an XP bar with "XP current / needed".
  - **Right:** the current target (name, level, life bar) and active buffs with seconds left.
  - **Low life:** below 30% life, the life bar pulses red.
- **Top left:** a "Ravenhold" plaque with a castle icon (it shows the zone name) and a **Help [H]** pill that shows or hides the controls line.
- **Top right:** a square minimap in a gilt-cornered frame, with a north marker (the map is turned 45° with the camera, so north is at the top-right corner) and a magnifier that zooms the map ×1.8. The quest tracker sits in its own framed panel below.
- **Character window (I):**
  - **Header:** a round portrait (a live head-and-shoulders crop of the 3D figure), the name, "Level n · Class", and gold.
  - **Character tab:** the figure with equipment slots around it (helmet, weapon, gloves and boots on the left; necklace, armour, belt and shield on the right), **Offence** (damage, attacks per second, crit, move speed) and **Defence / Utility** (life, armour, block, item rarity, gold found, potion belt) boxes, and the inventory below with three rows showing.
  - **Inventory tab:** the full bag.
  - **Bag tools:** filters (all, weapons, body armour, helmets, gloves, boots, shields, necklaces, belts, potions), a search box, and sort by bag order, type, rarity or level. Sorting only changes the display, and items keep their real bag slot, so drag and drop works the same.
- **Skills window (K for Skills, P for Passive Tree):**
  - **Header:** a red crest, three tabs (**Skills**, **Passive Tree**, **Loadout**), and pills for unspent skill and passive points.
  - **Left sidebar:** Class / Weapon. Your class is selected, and you can look at the other class's skills (view only).
  - **Skills tab:** six skill cards in a 3 × 2 grid (painted icon tile, name, Rank n/10, unlock level or next rank, description, Upgrade button showing your points) next to a compact passive tree with a colour legend.
  - **Passive Tree tab:** the full tree. Every link and node is drawn in its branch colour (Might red, Fortitude amber, Agility green, Precision blue, Fortune lime, Arcana violet), dim until allocated; the centre glows gold.
  - **Loadout tab:** three saved hotbars (RMB and 1–4). Switching saves the current bar into the active loadout and puts the chosen one on the bar. They're kept per character in this browser.
  - **Footer:** a "Drag to hotbar" hint and Loadout 1 / 2 / 3 buttons.
- **UI size:** in the Help panel (H), choose **Small**, **Medium** (default) or **Large**. It scales the bottom bar, minimap, quest panel and title plaque.
- **Graphics (16 Nov 2026):** in the Help panel (H), choose **High**, **Balanced** (default) or **Battery saver**; kept in this browser (`GFX` in `src/main.js`).
  - **High:** how the game was before: 60 frames a second, up to 3.2 million pixels (1.5×), ambient occlusion every frame, edge smoothing.
  - **Balanced:** up to 2.2 million pixels (1.25×), ambient occlusion worked out every other frame (the last frame's is laid on again in between). It drops to 30 frames a second while it's calm: a window open (bag, skills, map, journal), or the hero standing still for 1.5 s with no creature within 20 m and no input. Any click, key, wheel or mouse move, or the hero moving, brings 60 back at once.
  - **Battery saver:** 30 frames a second, up to 1.4 million pixels (1×), no ambient occlusion or edge smoothing. At 1672×941 on Medium, the bar takes about 137 px of height and the minimap about 187 px. The setting is remembered in this browser (`rh-uisize`).
- **All windows** can be dragged by their title bar and remember where they were left. The Skills window opens anchored above the bottom bar.
- **Keys:** O toggles PvP (post-effects moved to Shift+F) and H toggles help. Typing in a text field (inventory search) never triggers hotkeys.
- **In the world:** nameplates on dark plates, health bars only when damaged, hovered or targeted, floating damage numbers, and a red rotating ring under the current target.
- **Cursors:** a sword over enemies, a door over doors, and an NPC cursor over people and other things you can use.
- **Windows** (Character, Skills, vendors) remember their position (`localStorage` `rh-winpos`); double-click the title bar to reset.

---

### 2.11 Sound (13 Nov 2026; `src/audio/sound.js`, files in `public/sfx/`)
Real recordings, all **CC0** from opengameart.org. Sources and authors are in `public/sfx/CREDITS.md`. `tools/blender_sfx.py` trims, levels and compresses them (about 3.6 MB in all). The first version, made entirely in code, sounded cheap and was replaced the same day.
- **Starting:** sound starts on the first click or key, because browsers allow nothing before. Effects are fetched and decoded then, in about 0.1 s locally. Everything pauses while the tab is hidden.
- **Combat:** sword swings, chop-like hits with a metal ring on crits, sword clashes for blocks, a real bow shot followed by an arrow's whistle (redone 14 Nov 2026; the first was a wooden creak), cloth for rolls.
  - Skills: fire whooshes, crystal chimes for frost, slime for poison, a spell for magic and portals, rubble and a deep thump for slams and landings.
  - Creatures: wolves growl like real dogs, bears and the Hollow King roar, cultists grunt, troll cries for war cries.
  - Deaths (redone 14 Nov 2026, the first ones weren't liked): men give a death grunt; wolves a dog's whine or creature cry; bears and the Hollow King a deep death roar (the King's slower and louder). There's no body-fall thud any more.
- **Your footsteps:** recorded steps, bright ones on cobbles, wood and rock, dull ones on grass.
- **World and UI:** coins, item drops, gem chimes for rare and better, potion bubbles, a lock for refusals, book pages for windows, a latch click for buttons, the anvil (or breaking stone) at the forge, gulls over the town.
- **Ambience by place and hour:**
  - town: birds by day, crickets at night, light wind
  - wilds: stronger wind, birds or crickets, a far-off howl at night
  - cave: a dark cavern bed
  - tavern: a crackling fire

  The cave has a long echo, the tavern a short one and the open air a little.
- **Music:** a medieval inn tune in town and the tavern, an ambient forest piece in the wilds, dungeon ambience in the cave, louder with drums under the Hollow King.
- **Still made in code (no fitting recording):** the level-up and quest fanfares, the boss drums, the deep thump under slams and the lightning crack.
- **Volume:** Sound and Music sliders in the Help line (H), remembered in the browser.
- **Format:** Ogg Vorbis, which Chrome, Edge and Firefox play. Older Safari versions may not.

## 3. World

### 3.1 Current map — Ravenhold, Lower Town (`shared/world.js`)
About 110 × 76 m, at a scale of 1 unit = 1 m.
- **Market square** (centre): well, three market stalls, lamps.
- **Main street** east–west, from the harbour quay to the **east gate**.
- **Cross street** north–south, from the town hall and clock tower to the south houses.
- **Harbour** (west): stone quay, pier, rowboats.
- **Buildings:** 12 in total, including the tavern (enterable), warehouse, town hall, clock tower, merchant's house and smithy (with a working forge).
- **Town walls** on the north, east and south sides, with corner and gate towers.
- **Beyond the gate:** a bandit camp with tents, a campfire and log seats, plus trees and rocks.

### 3.2 Zones
| Zone | Type | Notes |
|---|---|---|
| `town` | Outdoor | Main hub plus the first combat area |
| `tavern` | Interior, front walls cut away | Hearth with live shadows, chandeliers, seated patrons, light shafts through the windows |

New zones follow the same pattern: a bounds rectangle, a navigation grid built from shared data, and portals (doors) linking them.

### 3.3 Map files and the map editor (15 Nov 2026)
- **Map files.** The town's editable lists live in `shared/maps/town.json`: buildings (12), props (54), decoration (62), streets (5), dirt paths (28), regions (11), chest spots (91) and creature spawns (687), one entry per line. `shared/world.js` imports it (`with { type: 'json' }`, Node and Vite alike) and exports the same names as before (`BUILDINGS`, `PROPS`, `DECOR`, `STREETS`, `DIRT_PATHS`, `REGIONS`, `ENEMY_SPAWNS`, plus `CHEST_SPOTS`), so nothing else changed. Walls, towers, portals, people, the pier, the clock and `buildGrid` stay in code.
- **The move was checked:** every exported list and the walkable grids of the town and the tavern were dumped before and after (`tools/map-dump.mjs`) and were identical.
- **One deliberate change:** wild chest spots were a random draw at each server start (`findChestSpots`). They are now one fixed draw of the same rule, written into the file (`chestSpots`), so they can be edited. `tools/gen-spawns.mjs` is retired; its packs are plain entries in the file.
- **The map editor:** `/editor` (and `/editor/affixes`, the affix lists: section 4.6), on a server started with `RAVENHOLD_DEV=1` only (`editor.html`, `src/editor/`). Without it, every editor path is a 404, checked decoded, case-folded and normalised, since the Mac's file system ignores case. The production build doesn't contain it.
  - **The view:** the town and the wilds from above, at real size. Buildings, props (their collision shapes), decoration, chest spots and creatures are drawn in their own colours. The roads, regions, walls, people and portals are drawn for reference, and the walkable grid can be shown.
  - **Editing:**
    - select, shift-select or box-select; drag to move; arrows nudge
    - **R** rotates decoration (props have no rotation: their collision is axis-aligned); **[ ]** sizes it
    - Ctrl/Cmd+D duplicates; Delete removes; Ctrl/Cmd+Z undoes and Shift+Ctrl/Cmd+Z redoes
    - a properties panel, layer toggles and a search
    - buildings move but aren't added or removed
  - **The palette:** every prop and decoration type, wood and iron chest spots, and every creature that isn't a boss, guardian or fixed thing, with the game's pictures where they exist. Creature packs take a kind, a level range and a size.
  - **New lamps** come without a light, because each lamp light is a real PointLight. "Casts light" turns one on, and the counter flags it.
  - **Warnings:**
    - props overlapping each other or standing inside a building
    - props on a road or path
    - creatures, chest spots, people or portals that are blocked or can't be reached from the town's spawn (the game's own `buildGrid`)
    - anything that would fail validation
    - warnings about things already in the saved map are listed apart
  - **The performance counter:**
    - counts of each kind, and the lamp lights
    - estimated draw calls in the busiest spot of the map, against the 600 budget. The costs were fitted to the game's own draw calls measured at 18 spots (a base of ~70, a building ~43, a prop ~6, a decoration ~2.5, a creature ~1.7, within ~24 × 20 m of the hero; mean error ~28 calls).
    - the most creatures on one screen (~70 is the limit, see `PERFORMANCE.md`)
    - each shows the change against the saved map
  - **Save:**
    - validates the map (`shared/maps/validate.js`: numbers, inside the zone, known types and kinds, level ranges) in the page and again on the server
    - keeps a timestamped copy in `shared/maps/backups/` (not in git)
    - writes the file in a fixed key order (`shared/maps/format.js`)
    - the running dev server takes it at once (`applyTownMap` + `Sim.reloadTown`: the grid, creatures, chests and Rift Stones are rebuilt)
    - open game pages reload with it (Vite)
  - **Play here:** saves if needed, then opens the game with `?tp=x,z`. After joining, the game sends the dev `tp` command, which other servers ignore. Spots that are blocked or can't be reached are refused.

- **Roads and regions (phase 2, 15 Nov 2026).**
  - **Roads:** streets and dirt paths are polylines with a width, `{ id?, w, pts: [[x, z], ...] }` (map version 2; `shared/roads.js`). A road covers each segment's rectangle, with flat ends, and a disc at every bend.
    - The old rectangles became 2-point roads covering the same ground. The streets got ids (`main`, `cross`, `market`, `quay`, `lane`); the townsfolk find the market by its id and stroll the streets 3 m or wider.
    - Everything that reads roads walks them segment by segment: the 3D ground (cobbles, dirt tracks, wheel ruts), the wild trees that keep off the paths, the flat minimap, the painted world map (roads, forest clearing, cobble speckle) and the townsfolk.
  - **Checked unchanged:** with the converted map, the ground masks, the world-map painting, the flat minimap and all 56,161 trees, bushes and grass tufts were byte-identical to the old code's. The town and tavern walkable grids are identical too. A first try filled straight streets as paths instead of rectangles, and about 6,000 edge pixels came out a shade different (up to 14/255). Straight stretches are now filled as rectangles, as before.
  - **In the editor:**
    - click a road to select it; drag it to move it; drag a square to move a point; drag a + to add a point; select a point and press Delete to remove it (a road keeps two)
    - the panel sets the kind (street or dirt path), the width and a street's id
    - draw a new road from the palette: click points, then Enter or double-click
  - **Regions:**
    - select one by its middle or its rim; drag the middle to move it, or the rim handle to size it
    - the panel sets the name, id, creatures (wolves, bears or raiders), levels, place and radius
    - it lists the creature spawns inside (count, kinds, levels; they're ringed on the map), with a button to select them, and notes when their levels stray from the region's
    - new regions come from the palette
    - the world map paints the starting regions' ground by id, and a removed one's art is simply left out
    - a region with no creatures in it is a warning
  - **After a save:** game pages reload with it, so the ground, the trees and the maps follow the new roads. There's no 3D preview inside the editor; "Play here" is the preview.

- **Dungeons (phase 3, 15 Nov 2026).**
  - **The file:** every dungeon is in `shared/maps/dungeons.json` (key, name, theme `cave` or `ice`, minimum level, bounds, start, way out, door on the main map and the spot outside it, the boss, rooms, tunnels, areas, holes, bridges, creature packs, chest spots). The glacier also holds where its objectives stand (braziers, the Ice Wall and the Colossus Seal, the three guardians and the Matron's pillars, the hall braziers).
    - `shared/dungeon.js` makes `DUNGEONS` from the file; `shared/glacier.js` keeps the glacier's mechanics (gate rules, hints) and exports its lists from it.
    - The Hollow Deep's creature spots used to be drawn with a seeded random, and the Frozen Lake's shore with a formula; both are plain entries now (`tools/dungeon-export.mjs` wrote them once).
  - **Checked unchanged:**
    - A dump of `DUNGEONS` (every field), the glacier's objective lists and both dungeons' walkable grids was identical before and after; the only addition is `theme`.
    - The 3D builders, run with a seeded random before and after: every mesh, instance and texture of the Hollow Deep, the glacier and both doors was byte-identical. So were both dungeons' world-map paintings.
    - `check:quests`, `check:rift` and `check:glacier` pass.
  - **Any dungeon now works by its data and theme**, not its name:
    - its zone and doors come from the file (`dungeonZone`, `dungeonDoors` in `shared/world.js`)
    - the 3D builders take the dungeon (`buildCave(out, D)`, `buildGlacier(out, D)`, and their doors). The Hollow Deep's and the glacier's named places (shrine, mine, lake, falls, throne...) are furnished where a room has that id, and the objectives are built where a dungeon lists them.
    - so does what follows the theme: the light, the sound, the minimap and world map, the loading screen and the quest tracker
    - a dungeon's door on the main map, its name on the world map, and the trees cleared round it
    - `chests` (spots placed in the editor) get a chest each run; without them, a few rooms at random, as before
    - the rule stays `clear` (kill everything, then the boss rises) unless a dungeon's code says otherwise (the glacier's `gates`)
    - either boss works anywhere; the Glacial Colossus melts only by hall braziers, which only the glacier has
  - **In the editor**, pick a dungeon in the top bar, or "+ New cave dungeon" / "+ New ice dungeon":
    - a new dungeon starts as three rooms in a row with a pack and the Hollow King, in its own stretch of coordinates east of every other zone
    - draw rooms, tunnels (two clicks), areas and chasms (click the points, Enter), holes and bridges
    - drag to move; drag handles to resize rooms and holes, move tunnel ends, and move, add or delete polygon points
    - place creature packs (size, levels above the player), chest spots, the start, the way out and the boss
    - the dungeon's panel (click empty ground) sets the name, key (new dungeons only), theme, minimum level, the boss and his levels, and the door: "Pick on the main map" switches to the town, takes a click on open ground, and comes back
    - the glacier's objectives can be moved (a guardian takes her pillars along), not added or removed
    - the bounds grow to hold what you draw (never shrink)
    - **warnings:** start, way out and boss off walkable ground or unreachable from the start; creatures in the rock or unreachable; chest spots; every room an arena; open ground you can't reach (an overlay); a door on the main map that's blocked, or within 10 m of wild creature spawns
    - **counter:** rooms, creatures, packs, the most creatures on one screen (the glacier's busiest view has about 17-24), the dungeon's size (what the 3D land is built from)
    - **Save** checks everything (`validateDungeons`: unique keys; the Hollow Deep and the glacier can't be removed; bounds may not overlap another zone's; shapes inside the bounds; points on walkable ground; known creatures and bosses; door on the main map), keeps a backup, writes the file, and the dev server takes it at once (`applyDungeons`, `applyDungeonZones`, `Sim.reloadDungeons`): new runs use it
    - **Play here** opens the game with `?dg=key&tp=x,z`: into a fresh copy of that dungeon, then to the spot. A character below its minimum level is turned away; the editor doesn't level them up.
    - the page remembers its map, dungeon and view in the tab, since Vite reloads open pages when a map file changes

- **The 3D view (16 Nov 2026; `src/editor/view3d.js`).** A 2D / Split / 3D switch in the top bar.
  - **What it shows:** the map as the game draws it, made by the game's own code from what's being edited (not just what's saved):
    - the town with `buildWorld` (buildings, Meshy props and decoration, roads painted into the ground, trees, grass) and every dungeon's door
    - or the dungeon being edited, with its cave or ice builder
  - **On top:** simple markers for creature spawns (coloured by kind), chest spots, the dungeon's start / way out / boss, braziers and guardians. What's selected gets a gold ring that shows through roofs.
  - **Camera:** drag pans, right-drag turns, the wheel zooms. "Game camera" puts it at the players' angle, distance and lens (34°, 16.5 m); "Top" looks straight down.
  - **Clicking:** a click (not a drag) selects what's there, as a click on the plan would. In Split, moving either view moves the other.
  - **Rebuilding:** markers and the ring update at once; the world rebuilds 0.9 s after the last edit (the town takes about 0.9 s to build). There's no post-processing (the game adds ambient occlusion, bloom and its colour grade) and no fire or snow particles.
  - **Matches the game:** `buildWorld` (and the nature builder) keep the random seeds they started with and restart from them on every later build, so a rebuild puts every tree and tuft where the game does. The game builds once, so nothing changes there. Checked: the game's town and the editor's (first build and a rebuild) have identical instance fingerprints, 56,161 instances.
  - **Cost:** it draws only when something changes (no frames while idle or hidden). A rebuild frees the last one; the GPU's texture count stayed at 51 over six rebuilds, after freeing the ground's splat texture that only a shader held (`out.ownTextures` in `buildWorld`).

---

## 4. Gameplay

### 4.1 Core loop
Take work in town → walk out of the gate → fight → earn experience and level up → return and claim the reward → rest, trade and socialise in town.

### 4.2 Controls
| Input | Action |
|---|---|
| Left click | Move, basic attack, use a door, talk to an NPC or vendor, pick up loot (click its label). Hold to keep walking |
| Right click | Use the skill on the right-click slot |
| 1–4 | Use the skill on that slot |
| Q / E | Healing potion / mana potion |
| Space | Dodge roll towards the cursor (about 3.8 m; you can't be hit while rolling; 1.1 s cooldown; costs 40 stamina) |
| I (or C) | Character and inventory |
| K | Active skill tree |
| P | Passive tree |
| Esc | Close windows |
| N | Day / dusk |
| Enter | Chat |
| Mouse wheel | Zoom |

**Stamina (13 Nov 2026):** rolling costs stamina, so it can't be done all the time (`STAMINA` in `shared/skills.js`).
- **Numbers:** 100 stamina; a roll costs 40; it refills at 12 a second, starting 0.6 s after the last roll. That's about three quick rolls, then one every three seconds or so.
- **On screen:** a thin gold bar above the mana bar, dimmed (with the Space slot greyed) when there isn't enough for a roll. A refused roll shakes the bar and says "Too winded to roll".
- **Items:** two bonuses can roll on them: **+maximum Stamina** (boots, body armour, necklaces; 8–16 at item level 1, up to about 91 on the best Legendary) and **Stamina regeneration** (boots, necklaces, helmets; 1–3 a second, up to about 11).
- **Character sheet:** shows stamina and its regeneration.

### 4.3 Classes and combat (server-authoritative)
The rules live in `shared/sim.js`, `shared/skills.js` and `shared/items.js`.

| | Warrior | Archer |
|---|---|---|
| Life (+ per level) | 120 (+14) | 90 (+10) |
| Mana (+ per level) | 60 (+5) | 80 (+7) |
| Base armour | 6 | 3 |
| Weapons | One-handed sword (+ shield), two-handed sword, two-handed hammer | Bow, crossbow |
| Starting kit | Rusty Sword, Buckler, Padded Jack, Heavy Strike | Short Bow, Padded Jack, Power Shot |

- **Attack speed and reach come from the weapon.** Bows and crossbows fire real arrows; damage lands when the arrow arrives.
- **Armour** reduces incoming damage by `armour / (armour + 50 + 12 × attacker level)`, capped at 75%.
- **Shields** give a chance to block melee hits completely.
- **Critical hits:** 5% base chance, ×150% damage.
- **Regeneration:** life 1/s (+2/s after 5 s without taking damage); mana 4/s.
- **Levelling:** experience needed is `100 × level^1.25`. Each level gives +1 skill point, +1 passive point, full life and mana, and new stock at the smith.
- **PvP:** opt in with the PvP button. Only players who have both opted in can hurt each other, and only outside the town walls.

### 4.3a Attributes (14 Nov 2026; `ATTR` and `computeStats` in `shared/skills.js`)

**Mana regeneration (15 Nov 2026):** halved, the user found mana came back too quickly. Base 1.5 mana a second (was 2.8); the gear bonus "Regenerate X Mana per second" rolls 0.3-0.8 at item level 1, +0.06 a level (was 0.5-1.5, +0.12); items already rolled keep their numbers. With ordinary rare gear an archer now gets about 1.8 a second at level 1 and 2.7 at level 20 (3.3 and 5.2 before).
Strength, Dexterity and Intelligence. Each class starts with some and gains more every level automatically (warrior Str 15 +1.5, Dex 8 +0.5, Int 5 +0.3; archer Str 8 +0.5, Dex 15 +1.5, Int 10 +1; halved on 14 Nov 2026 after a level-42 archer came out far too strong).
- **Sources:** gear (+X Strength / Dexterity / Intelligence on most slots, and "+X to all Attributes" on necklaces, rarely) and the passive tree. Fortitude nodes give +3 Strength (the notable +10), Agility +Dexterity, Arcana +Intelligence.

| Attribute | Per point |
|---|---|
| Strength | +0.4% armour; +0.2% damage with melee weapons |
| Dexterity | +0.2% damage with bows and crossbows; +0.04% attack speed; +0.02% crit chance |
| Intelligence | +0.25% Fire, Lightning, Poison and Frost damage; +1 maximum mana; +0.02 mana per second |

- **Balance (plain gear):** attributes add about +10% damage per second at level 20 and +16–19% at level 40, plus +7% (level 20) and +12% (level 40) elemental damage for an archer. Warriors get +17% / +29% armour. Attribute affixes roll 2–5 (+7% per item level) and "all Attributes" 1–3.
- **The rebalance of 14 Nov 2026, measured on a level-42 archer with Emberheart:**
  - Dexterity 164 → 104
  - attack speed +58.6% → +39.6% (1.82 → 1.60 attacks a second)
  - fire +89% → +70%
  - basic damage per second −23%, fire skills about −31%

  Other changes in the same pass:
  - Agility passives: 1.5% attack speed (the Fleetfoot notable 6%)
  - attack speed affixes: 3–7% (+1.5% per item level)
  - elemental damage affixes: 6–12% (+2% per item level)

  Items that dropped before keep their rolls.
- **Item rarity and gold found affixes (lowered 14 Nov 2026):** item rarity rolls 3–7% and gold found 5–12%, each growing +1.5% per item level (they were 6–14% and 10–25%, +3% per item level). They also come up less often (weight 0.6). On a level-29 Rare, that's 4–10% rarity and 7–17% gold (it was 11–26% and 18–46%). Items that dropped before keep their rolls.
- **Character sheet:** an Attributes box shows each attribute and what it gives you now.

### 4.4 Active skills

**The archer's Skill Tree window (15 Nov 2026, from the user's concept; `renderPaths` in `src/ui/game-ui.js`, styles `.st2-*` in `src/ui/style.css`).** The Skill Tree tab takes the whole Skills window: "Archer Skill Tree" with Power Shot at the root, its lines running to four element banners (Fire, Lightning, Poison, Frost; each shows "n / 6 Learned", or "Mastered" once two are chosen), then a row per tree level (Lv 2, 5, 8, 11, 15, 20) with each element's skill: its icon in a frame, its name and rank (n / 5). Learned skills glow in their element's colour and are joined by a glowing line from pick to pick; skills you can learn now pulse; the rest carry a padlock; a skill you can raise has a gold +. Clicking a skill shows it in the panel on the right: a big icon, its element and tier (Basic, Adept, Expert, Veteran, Master, Ultimate), rank, what it does, one button (Learn it / Raise to the next rank / Mastered / why not yet), its requirements ticked or crossed (level, a pick at each earlier level, three of its element for the level-20 skill, the level and skill point for the next rank), the element's mastery, and the paid reset. Footer: Learned / Available / Locked, Zoom - and +, Reset view. The tree fits the window by default (the window sits above the hotbar, so on a 900 px tall screen it shows at about 75%); zoom changes that. A learned skill's icon can be dragged to the hotbar. The rules are unchanged. **Painted skill icons (15 Nov 2026, the user's art):** `public/img/skills/<id>.webp` (cropped to the painting, 256 px, transparent, about 30 KB each), shown wherever a skill's icon sits in the interface (the tree, its detail panel, the hotbar, the skill cards, loadouts, buffs, drag ghosts) by `skillIcon` in `src/ui/game-ui.js`; a skill without one keeps its drawn icon (`SKILL_ART` lists those with one).

- **The archer's level-2 skills are its standard shots (14 Nov 2026):** Explosive Arrow, Lightning Arrow, Venom Shot and Ice Shot have no cooldown and fire at attack speed like a basic attack, paid for in mana. They keep their full damage (115–155% of weapon damage at rank 1, 218–283% at rank 5). Lowering it was tried the same day and reverted: a strong character's damage came from its Legendary bow.
One point per level. Each skill has 10 ranks; rank *n* needs the skill's level requirement + (*n* − 1). Learned skills are dragged onto the right-click and 1–4 slots.

| Warrior | Lvl | Kind | Archer | Lvl | Kind |
|---|---|---|---|---|---|
| Heavy Strike | 1 | Single target, 160% | Power Shot | 1 | Single target, 170% |
| Cleave | 1 | Arc in front, 110% | Multishot | 1 | 5-arrow fan, 70% each |
| Ground Slam | 3 | Circle around you, 4.2 m, 140% | Explosive Arrow | 3 | Area at a point, 3 m, 130% |
| Leap Slam | 6 | Jump up to 9 m, area on landing | Rain of Arrows | 6 | Area at a point, 4.5 m, 3 waves |
| War Cry | 10 | Buff: +20% damage, +30 armour for 6 s | Focus | 10 | Buff: +25% attack speed, +10% crit for 6 s |
| Whirlwind | 15 | Spin, 3 hits around you | Barrage | 15 | 8 rapid arrows at one target |

Percentages are of weapon damage at rank 1; every rank adds roughly 6–15%.

### 4.5 Passive tree (reworked 14 Nov 2026; `BRANCHES` and `PASSIVES` in `shared/skills.js`, drawn in `src/ui/game-ui.js`)
- **Shape:** 151 nodes, one point per level. You start at the centre and can only take a node connected to one you already have.
- **Branches:** six, each in its colour: Might (damage, red), Fortitude (life and armour, amber), Agility (attack and movement speed, green), Precision (critical hits, blue), Fortune (item rarity and gold found, lime) and Arcana (mana and the elements, violet).
- **Each branch:** a spine of four small nodes (the third double strength), three clusters hanging off it, each a short path to a **notable** with a big bonus (Brutality, Iron Hide, Fleetfoot, Deadeye, Treasure Hunter, Wellspring and twelve more) and one node beyond, and a **keystone** at the tip, five points from the centre, with a trade-off:

  | Keystone | Branch | Gives | Costs |
  |---|---|---|---|
  | Berserker's Oath | Might | +30% damage, +10% attack speed | −25% armour |
  | Unbreakable | Fortitude | +15% life, +25% armour | −8% movement speed |
  | Blur | Agility | +15% attack speed, +12% movement speed | −10% life |
  | Assassin's Mark | Precision | +10% crit chance, +50% crit multiplier | −10% damage |
  | Fate's Favour | Fortune | +30% item rarity, +40% gold found, +3% crit | |
  | Archmage | Arcana | +20 Intelligence, +15% to every element, +50 mana | |

- **Attribute nodes (36):** small hexagons giving +5 to the branch's attribute, one beyond each cluster and one across the spine from it: Strength on Might and Fortitude, Dexterity on Agility and Precision, Intelligence on Fortune and Arcana.
- **Bridges:** mixed nodes join neighbouring branches at the third and fourth rings, so a build can spread sideways.
- **The map:** your class's weapon (a bow or a two-handed sword) in an ornamented ring at the centre, with a clover mark at each branch's gate; curved links and nodes in their branch colour, dim until taken and glowing once they are. Every node carries an icon for what it mainly gives (swords for damage, a star for crits, a bolt for attack speed, a boot for speed and stamina, a heart for life, a shield for armour, a gem for item rarity, a coin for gold, a drop for mana, a flame for the elements, a laurel for attributes); keystones are hexagons with a crest; available nodes pulse. Drag to move, wheel to zoom (0.6–3.2×), with +, − and fit buttons. The Skills tab shows the same map small. Tooltips give the node's kind, stats (penalties in red) and a keystone's description.
- **The tab's layout (after a mock-up, 14 Nov 2026):** three columns.
  - Left: the class list, then **branch filters** (a tick per branch; unticked branches fade on the map) and a **node legend** (allocated, available, locked).
  - Middle: a **search box** ("Find a passive…": nodes whose name, bonus or description don't match fade), the map with +, − and fit buttons, and a footer with the pan/zoom hint, a Reset view button and legend chips.
  - Right: the **details panel** for the node you clicked: its name in the branch colour, a large icon tile, "BRANCH · KIND", a line about it (a keystone's description), each bonus in its own box, an ALLOCATED / AVAILABLE / LOCKED pill, the cost against your points, an **Allocate point** button when it's available, how it connects to your path, and "Next from here": the unallocated nodes beyond it, clickable.
  - Clicking a node selects it (allocation is the button); hovering still shows the tooltip. Clicking the small map on the Skills tab jumps to the Passive Tree tab with that node selected. (Selection happens on pointer-up over the node the press started on: the map captures the pointer for dragging, so a node's own click never fires. A drag of more than 4 px selects nothing.)
  - **Full screen:** the ⛶ button on the map makes the whole Skills window fill the screen, with a taller map; ⤡ or closing the window (Esc) leaves it.
- **Cost:** the map is built when its tab opens (about 40 ms) and adds about 0.1 ms to a frame while it's open.
- **Old characters:** a character saved with the old tree (`tree` 1 in the save) gets every passive point back to spend afresh. Nodes that later vanish are refunded one by one.
- There is no paid respec of passives yet (the archer's skill tree has one).

### 4.6 Items, loot and gold
- **Treasure chests (14 Nov 2026; rules in `shared/chests.js`, drawn by `src/render/chests.js`):** 16 stand in the wilds at a time, each beside a camp (a spot next to every pack of four or more, picked at random): a **Wooden Chest** by the wolves, an **Iron-bound Chest** in the bandit camps. Each run of the Hollow Deep hides four Iron-bound Chests in random chambers. Click one to walk over and open it; while a monster stands within 6 m it stays shut ("Guarded: clear the camp first"). The lid swings back with a burst of warm sparks, a latch, a clank and coins, and the loot spills on the ground in front of it for anyone to pick up. An opened chest goes after 25 s; in the wilds another appears at a different camp 8–12 minutes later (cave chests don't come back). Unopened chests glint now and then and show as gold boxes on the minimap.
  - **What's inside** (L = your level in the wilds, the run's level in the cave; your magic find and gold find count): a Wooden Chest holds 5–10 × L gold (about three kills' worth), one or two potions and an item 60% of the time (magic find +40, never Legendary). An Iron-bound Chest holds 12–20 × L gold (about an elite's), one to three potions, one item of at least Rare quality (magic find +60) and a 30% chance of a second. Item levels are L−1 to L+1, so a chest never gives gear above what the area drops. Over thousands of simulated openings, an Iron-bound Chest gives as much gold as an elite, a Rare or better every time, a Unique 7% of the time and a Legendary 0.3% (an elite: 25% Rare, 5.5% Unique, 0.3% Legendary); the Hollow King stays far richer.
  - The models are Meshy's (`chest_wood`, `chest_iron`), cut into a box and a lid hinged on its back edge by `tools/blender_chest.py`; the box gets a floor below the rim. The light that comes out was reworked the same day (it had been one flat lit rectangle): a soft oval pool of light on the chest's floor, pale gold in the middle and amber at the edges, a haze rising out of the opening that fades as it goes up and shimmers a little, and gold motes drifting up through it; it swells as the lid opens, flickers like a candle, and dies away over about seven seconds, as an emptied chest should. The scene's single flash light warms the ground and the lid for a moment as it opens. If the models are missing, a small built chest stands in.
- **Slots:** weapon, shield, helmet, body, gloves, boots, necklace, belt. The bag holds 40 single-cell items.
- **Belts (17 Nov 2026; `belt` in `BASES`, `BELT_AFFIXES` and `beltCap` in `shared/items.js`):** for both classes. The base gives a little armour (2.5 at item level 1, scaled like other armour, and forged like it). A belt rolls **only** its own three affixes, and they roll on nothing else (as shipped; the lists can be changed at `/editor/affixes`):
  - **+X to maximum Healing Potions** and **+X to maximum Mana Potions**: 1–2 at item level 1, growing 4% a level (Legendary at level 30: up to +6). The belt's slots hold that many more of the kind (Q and E show `n/<cap>`, the Stats panel shows "Potion belt").
  - **+X% increased Stamina Regeneration**: 8–16% at item level 1, multiplying the stamina refill (base 12 a second plus any flat Stamina regeneration).
  - A Normal belt rolls one of them (like every Normal item since 17 Nov 2026), Rare 2–3, Unique and Legendary all three. A Unique's name bonus is skipped when it isn't one of the three ("Rope Belt of the Watch" adds no armour affix). No hand-made Legendary or set uses the slot yet.
  - Taking a belt off keeps the potions you carry past the new limit until you drink them; you just can't pick up more. A save loaded without the belt keeps only what fits, and the rest are sold for you, as for the base belt.
  - Picture: `public/models/items/icons/archer/belt_r<0-3>.png`, one per rarity in the painted archer set's look (worn leather and iron; brass buckle and studs; blue leather, silver, a blue gem and a silver feather; oxblood leather, copper-gold, an orange gem and feather), painted in code by `tools/paint-belt-icons.py` (no image credits). Both classes see them. The bag's Belts filter and the empty slot use the drawn `ICON.belt`. On the ground, a coiled strap.
- **Potions (15 Nov 2026; `BELT`, `POTION_TIERS` in `shared/items.js`, `Sim.drink` / `addToInv` / `retier`):**
  - **The belt:** at most 5 healing and 5 mana potions (any sizes together), shown as `n/5` on the Q and E slots. Past that, potions stay on the ground ("Your belt holds 5 healing potions"), Mira won't sell you another, and a reward that doesn't fit lands at your feet. A save from before the belt keeps 5 of each and the rest are sold for you.
  - **Three bottle sizes:** Small (from level 1; life 25% +30, mana 30% +20), Medium (from level 15; life 35% +120, mana 40% +60), Large (from level 30; life 45% +300, mana 50% +140). Mira sells all three; the bigger ones are greyed out with their level until you reach it. Prices: 15 / 70 / 220 gold (healing), 12 / 55 / 170 (mana).
  - **Your size:** buying a bigger bottle makes it yours (`p.ptier`, kept in the save): from then on the potions you find (creatures, Rift Stones, bosses) and are given (quests) come in that size. Drinking takes your biggest bottle first. Each size has its own bottle on the icons (a small round vial, a tall square bottle, a big round one with a gold band), and lies bigger on the ground.
  - **Over time:** a potion restores its amount over 5 seconds (3 until 15 Nov 2026; the user: "a bit slower"), not at once, and getting hit doesn't stop it. Drinking another meanwhile adds to it.
    - **On the bars:** what's still to come shows as a plain light red (life) or light blue (mana) band ahead of the fill. The fill's growing edge glows while a potion works, and the bar flashes when you drink.
    - **On the buttons:** under the Q and E potion buttons, a small bar of the same colour drains as the potion runs out.
    - **The bottles (Dark fantasy):** the user's painted art, `public/img/potions/<hp|mp>_<1|2|3>.webp` (128 px; originals in `assets/potions/`). Small is the pear flask, Medium the square bottle, Large the big round flask. They're used everywhere a potion icon shows (`icon()` in `src/ui/game-ui.js`); the other themes keep the drawn bottles.
    - **Out of potions (16 Nov 2026):** with none of a kind left, its belt button (Q or E) shows the drained bottle of the size you last carried, a red or blue trace in the bottom: `public/img/potions/<hp|mp>_<1|2|3>_empty.webp` (the user's art; originals in `assets/potions/`). It turns back to the full bottle as soon as you have one.
    - **Empty bottles (not used yet):** the same three shapes, empty and transparent, kept for later (an empty flask item, a potion being drunk, crafting): `public/img/potions/empty_<1|2|3>.webp` (128 px, cropped like the full ones), originals in `assets/potions/empty_<1|2|3>.webp`.
- **Level requirement:** equal to the item's level. Class-specific weapons and shields can't be equipped by the other class. A two-handed weapon moves the shield back to the bag.
- **Rarity:**

  | Rarity | Base roll | Extra bonuses | Typical share |
  |---|---|---|---|
  | Normal | ×1 | 1 (17 Nov 2026; was 0, necklaces and belts 1) | ~69% |
  | Rare | ×1.05 | 2–3 | ~25% |
  | Unique | ×1.15, bonuses ×1.25 | 3–4 | ~5% |
  | Legendary | ×1.3, bonuses ×1.5 | 4–5 | ~1% |

  Item rarity found shifts the odds up.
- **Bonuses:** life, mana, armour, added damage, % damage, attack speed, crit chance and multiplier, movement speed (boots only), life and mana regeneration, life on hit, block (shields only), item rarity found, gold found.
- **Which item types roll which affixes (17 Nov 2026):** the lists are in `shared/maps/affixes.json` (`{ note, pools: { itemType: [affix keys] } }`, one type per line), read into each affix's `on` by `applyAffixPools` in `shared/items.js`. What an affix does, its range, growth and weight stay in `AFFIXES`. The twelve types are the bases without the leather ones: archer leather armour takes its plate type's list. The move was checked: every type's list was dumped before and after and was identical.
  - **Editing them: `/editor/affixes`** (`src/editor/affixes.html`, `.js`, `.css`; a link from the map editor's top bar), on a `RAVENHOLD_DEV=1` server only, behind the same guard as the map editor. A grid of affixes (rows, in groups: life and defence, offence, movement and stamina, attributes, loot, potions, archer elements) by item type (columns, with each type's affix count). Click a cell to add or remove; added cells are green and removed ones red until saved. Search, "only changed rows", Revert, Save (Ctrl/Cmd+S). Archer-only affixes on warrior items (swords, hammer, shield) are striped: they never roll there.
  - **Notes under the grid:** a type with no affixes, a type with fewer than 5 (so Legendaries, and maybe Uniques and Rares, roll fewer), archer-only affixes on warrior items, and a hand-made Legendary that keeps a fixed bonus its type's list no longer has.
  - **Saving** (`POST /editor/api/save-affixes`): checked (every type present, only known affixes, no repeats, no other fields), a backup to `shared/maps/backups/affixes-<time>.json`, then written in affix order. The running server takes it at once (items found from then on); items already found keep their affixes. Like the map files, a save writes the real file, so test saves from a copy of the project.
  - `beltCap` now counts `hpPots` / `mpPots` from any worn item, so moving them to another type works.
- **Enemy levels and drops:**
  - every enemy has a level, and its stats scale with it
  - a kill drops gold 60% of the time, and an item 30% of the time
  - item level is the enemy's level ±3, and 15% of item drops are potions
  - captains are elite: guaranteed gold and one or two items with better rarity
- **On the ground:** loot lies there for 3 minutes as a small model with a label coloured by rarity; uniques and legendaries also get a light pillar. Click the label to walk over and pick it up.
- **Dropping:** drag an item from the bag onto the ground.
- **Vendors:**
  - **Oswin the Smith:** 12 items around your level, which **re-roll every time you level up**. Each player sees their own stock.
  - **Oswin's forge (13 Nov 2026; `FORGE` in `shared/items.js`):** a Forge tab next to his shop.
    - **Using it:** drag an item from your bag or equipment onto the anvil, or right-click it while the tab is open.
    - **Every try:** costs gold and can fail. A failure drops the item one level (+2 falling back to +1; +0 stays +0). The gold is spent either way.
    - **Odds** of reaching the next level: +1 95%, +2 90%, +3 82%, +4 74%, +5 65%, +6 55%, +7 45%, +8 35%, +9 25%.
    - **What a level gives:** weapons +7% damage, armour and shields +9% armour, necklaces +5% to their bonuses (+63% / +81% / +45% at +9).
    - **Cost per try:** grows ×1.55 a level, starting at (12 + 5 × item level) gold, more for rarer items. On average, reaching +9 takes about 85 tries: ~16,000 gold on a level-1 Normal item, ~59,000 on a level-8 Rare, ~270,000 on a level-15 Legendary. +5 takes 8 tries (~400 to ~6,900 gold).
    - **Display:** the item's level shows as "+N" on its icon and before its name (tooltips, the ground, the chat log). A forged item sells for 15% more per level.
    - **The workshop look (16 Nov 2026, Dark fantasy, from the user's design concept):** Oswin's window has a centred title with "Equipment workshop" under it, framed tabs (the open one glows gold) and a bar of Gold, Iron Scrap and Golden Stones along the bottom. The Forge tab widens (up to 900 px) into a workshop: on the left a scene with the forge fire, a big anvil on its stump and the glowing drop slot, with "Drag an item here" on the anvil (the item's name once one is on it); on the right "Ready when you are", or the upgrade card. The scene is the user's painting (`public/img/forge/workshop.webp`, 960 px, 151 KB, loaded only when the forge opens; the original is `assets/forge/workshop_original.webp`); only a glow over its fire moves (an opacity flicker on its own layer, no repaint). While the wide forge is open the Character window's Stats panel tucks away (its tab brings it back).
  - **Mira the Herbalist:** healing potions (15 gold) and mana potions (12 gold).
  - Selling pays 25% of an item's value: right-click it in the bag, or drag it onto the vendor window.

- **Gear that follows the archer's skill tree (14 Nov 2026; `AFFIXES` in `shared/items.js`):** 16 elemental affixes. They roll only on items found by archers (or for no class), mostly on bows, crossbows, gloves, helmets and necklaces, and less often than the general ones (`w` weights):
  - for each element: +% damage; "ignores X% of enemy resistance" against the creatures that resist 25%; "+1 to <element> skills", which raises the rank the skill fires at
  - Fire: Ignites last longer (the same damage per second, for longer)
  - Frost: Chill slows more (up to 60%)
  - Poison: +1 maximum stacks on an enemy
  - Lightning: arcs jump on to one more enemy, and Lightning Arrow forks once more

  The character sheet sums them in an Elements box.
- **Uniques** always carry their name's bonus on top of their random ones (`UNIQUE_BONUS`): "of the Watch" armour, "of Saint Aldo" life regeneration, "of the Drowned" mana regeneration, "of Harrowmere" life, "of the Gallows" crit multiplier, "of the Last Light" item rarity, "of the Tide" movement speed, "of Ravenhold" gold found.
- **Legendaries are hand-made (`LEGENDARIES`):** a fixed name and base, a special effect, fixed bonuses and two random affixes. A Legendary drop is one of these, for your class.

  | Legendary | Base | Effect | Fixed bonuses |
  |---|---|---|---|
  | Emberheart | bow | every 4th arrow explodes: 60% of its damage within 2.5 m, ignites | Fire damage, longer Ignites |
  | Sorrowmaker | crossbow | critical hits call lightning: 60% of the hit within 2.5 m | Lightning damage, crit chance |
  | Widow's Kiss | gloves | enemies you poison take 15% more damage from everyone | Poison damage, +1 poison stack |
  | The Black Tide | necklace | killing a chilled enemy freezes everything within 3.5 m for 1.2 s and deals frost damage | Frost damage, stronger Chill |
  | The Grey Pilgrim | boots | the first hit within 2.5 s of a roll deals 50% more | move speed, stamina regeneration |
  | Nightfall | body | dropping below 30% life: half damage taken for 3 s (once every 20 s) | life, armour |
  | Wolfsbane | helmet | 40% more damage to wolves and bears | crit chance, life |
  | Oathbreaker | two-handed sword | every 3rd attack cleaves everything around for 50% | damage, life per hit |
  | Hangman's Mercy | hammer | hits execute non-elite enemies below 15% life | damage, crit multiplier |
  | Saint's Ruin | shield | a block sends a holy shock: weapon damage within 3 m, at most once a second | block, armour |

  Effects are in `Sim` (`fireburst`, `shatter`, `procs`, `damage`). Their own hits set nothing else off, so effects can't chain. Legendaries from before 14 Nov keep their random rolls.
- **Armour by class (14 Nov 2026; `BASES` in `shared/items.js`):** warriors wear mail and plate (`helmet`, `body`, `gloves`, `boots`, 20% more armour than before), archers leather (`a_helmet` Hood, `a_body` Leather Armour, `a_gloves`, `a_boots`, each with its own names by tier, the old armour values).
  - **Drops:** each class mostly finds its own; sometimes the other's, as with weapons.
  - **Pictures:** leather shows the painted archer pieces, plate the plate renders, whoever looks.
  - **Older armour:** pieces from before the split have `cls: 'any'` on the item and stay wearable by both (their picture follows the viewer, as before).
  - **Both-class Legendaries:** Nightfall, Wolfsbane, The Grey Pilgrim and Widow's Kiss drop as plate for a warrior and leather for an archer, and either class can wear them.
- **Legendary pictures (`tools/legend_icons.py`, `public/models/items/icons/legend/<id>.png`):** each Legendary has its own picture, made from its base's best picture. Each has its own colour grade and a glow in its colour, plus themed accents:
  - Emberheart: embers
  - Sorrowmaker: lightning
  - Widow's Kiss: venom drips
  - The Black Tide: frost shards
  - Nightfall: stars
  - Saint's Ruin: holy rays
  - The Matron's Prism (17 Nov 2026): violet, with crystal shards
  - Wardenstride: steel-blue, with frost shards
  - The Herald's Veil: pale violet, with motes
  - Glacierbreaker: icy blue, with frost shards (the same bow as Emberheart, graded cold)
  - The Bitter Remedy: green, with rising bubbles

  The four glacier bosses' Legendaries showed their base's picture until 17 Nov 2026. `python3 tools/legend_icons.py <ids>` paints only those named; the others come out the same, so adding one leaves the rest alone. The shapes are the base's; new shapes would need new models. On the ground and when worn, a Legendary still looks like its base.
- **Sets (`SETS`): The Huntsman's Garb (archers):** Huntsman's Hood, Jerkin, Grips, Treads, Longbow (a bow) and Fang (a necklace). A Unique of one of those bases found by an archer is a set piece 30% of the time.
  - 2 pieces: +10% movement speed
  - 4 pieces: Forked Volley fires one more arrow
  - 6 pieces: your Ignite, Poison, Chill and Freeze last 30% longer

  Set names are green. The tooltip lists the pieces (worn ones lit) and the bonuses (active ones lit), and the character sheet has a Set & Legendary box.
- **The Rimewalker's Vigil (17 Nov 2026; `SETS.rime`, archers, icy blue):** the second set, built around Frost for the frost path and the glacier. Rimewalker's Cowl, Mantle, Grasp, Treads, Arbalest (a crossbow, where the Huntsman's has the bow) and Shard (a necklace).
  - 2 pieces: +15% Frost Damage and +15% Frost Resistance
  - 4 pieces: your Chill slows 25% more, and +1 to Frost skills
  - 6 pieces: +25% Frost Damage, and Frost Damage ignores 15% of enemy Frost Resistance

  All six together: +40% Frost Damage, +15% Frost Resistance, +25% Chill strength, +1 Frost skills and 15% Frost penetration. Each set has its own chance (`SET_CHANCE`, 30%; `setsOf` in `genItem`). A leather armour or necklace Unique found by an archer is a Huntsman's piece 30% of the time, a Rimewalker's 30%, and a plain Unique 40%. The bow is a Huntsman's 30% of the time, and the crossbow a Rimewalker's 30%. The Huntsman's pieces drop as often as before the second set; plain archer Uniques of those bases are rarer (40% instead of 70%).
- **The Bitter Remedy (17 Nov 2026; `LEGENDARIES.remedy`, the belt's Legendary, both classes):** "Your potions work 40% faster, and drinking one shakes off Chill and keeps it off you for 4 s."
  - **Bonuses:** fixed +1–2 to maximum Healing Potions and +12–20 to maximum Life. Its two random affixes come from the belt's own list (Mana Potions, Stamina Regeneration).
  - **How it works:** in `Sim.drink`, the potion's restore rate is ×1.4. Any Chill is removed (a small green puff, the `unchill` fx), and `chillProof` keeps new Chill off for 4 s.
  - **Drops:** it drops like any random Legendary; for an archer it is 1 in 8 of them.
- **Item quality (14 Nov 2026; `itemQuality`, `affixRange` in `shared/items.js`):** every affix shows the most it could have rolled on that item, e.g. "+10% Critical Strike Chance (max 15)", gold when it's at the top.
  - **Quality %** is the average over the item's affixes of where each value sits in its range: 0% is the lowest it could roll, 100% the highest. Affixes that can only be one value, like "+1 to Fire skills", don't count.
  - **Display:** quality shows in the tooltip, with ▲/▼ against what you wear while comparing, and as a badge on every slot. Colours: grey below 50%, white, green from 80%, gold from 95%, orange "Perfect" at 100%. The bag can be sorted by quality.
  - **Comparing (16 Nov 2026, Dark fantasy):** hovering an item shows its own stats only. Clicking a bag item opens a small menu with **Compare with current**: the item and what you wear in that slot appear side by side (the worn slot glows), with an "If you equip this" list of what changes (green gained, red lost; damage as the average hit). It stays until a click elsewhere or Esc. In the shop, clicking gear opens the same menu with **Buy for N gold** first (potions are still bought with one click). Classic and High fantasy still compare on hover.
  - **Ranges:** items keep their ranges since they dropped (`rng`). Older items have them worked out from their level and rarity.
  - **The forge never changes quality:** it's measured on the rolls as they dropped, and a forged necklace's maximums grow with its bonuses.
- **Salvage and forging materials (15 Nov 2026; `MATS`, `salvageYield`, `forgeMats` in `shared/items.js`; `Sim.invOp` 'salvage' / 'salvageAll', `Sim.matDrops`).** To make players grind for their upgrades.
  - **Materials:** **Iron Scrap** and the rare **Golden Stone**, kept as counts (not in the bag) and shown with your gold under the bag, the shop and the forge. Saved with the character.
  - **Salvage** (a third tab at Oswin's, beside Shop and Forge): your bag's gear, each with what it gives; click one to break it down (Unique and Legendary ask for a second click), or "Salvage all Normal and Rare" (also two clicks). Equipped gear is never touched. Yields at item level 1 (+1/15 a level, +2 per forge level on it): Normal 2, Rare 4, Unique 8 Iron Scrap and a 35% chance of a Golden Stone, Legendary 14 and one Golden Stone plus a 35% chance of a second.
  - **Forging now costs materials too:** Iron Scrap for every item, (3 + 3 × forge level) × (1 + item level / 30): at item level 20, 5 for +1 and 45 for +9. Unique items also need Golden Stones, 1 for +1 to +3, 2 for +4 to +6, 3 for +7 to +9; Legendary one more. Normal and Rare need no stones. The forge card shows each cost with what you have, in red when short.
  - **Drops** (more scrap at higher levels, × (1 + level / 30)): bosses 15-25 Iron Scrap, a Golden Stone and half the time another; guardians 8-12 and a 30% chance of a stone; Rift Stones 4-8 and a 15% chance; iron-bound chests 3-6 and a 10% chance; wooden chests 2-4 Iron Scrap six times in ten. On the ground: a few bits of metal, or a glowing gold crystal in a beam.
- **Rerolling at Oswin (the Forge tab):** "Reroll values" gives every affix a new random value within its range. The affixes stay the same, and quality can go up or down. The cost rises with item level, rarity and quality (×4 at 100%), so a perfect item is dear to chase.
- **Crafting stones (17 Nov 2026; `STONES`, `STONE_DROP`, `genStone` and the stone functions in `shared/items.js`, `Sim.useStone`):** five stones that change an item's affixes, where Oswin's reroll only changes their values.

  | Stone | What it does | Colour | Share of drops |
  |---|---|---|---|
  | **Wyrdstone** | Rolls all the item's affixes anew, as if it had just dropped | violet | 50% |
  | **Graftstone** | Adds one random affix, if the item has room: Normal 1, Rare 3, Unique 4, Legendary 2 besides its own | green | 20% |
  | **Hollowstone** | Takes one random affix off | pale steel | 20% |
  | **Crownstone** | Normal → Rare (new Rare name, base stats ×1.05, affixes filled to 2–3). On a Rare, a 1 in 4 chance of Unique (name with its bonus, base ×1.15, filled to 3–4); otherwise the stone crumbles | orange | 6% |
  | **Sealstone** | Keeps the one affix you choose (a picker opens when you drop it) and rolls the others anew | teal | 4% |

  - **Rules:** only an item's random affixes are touched: a Legendary's own fixed bonuses and a Unique's name bonus stay (a Wyrdstone rolls the name bonus again). A stone that can't work on an item isn't used up (Graft on a full item, Crown on a Unique, Legendary or set piece). New affixes roll at the item's rarity (Unique ×1.25, Legendary ×1.5).
  - **In the bag:** real bag items (`slot: 'stone'`, `base` = the kind), stacked up to **250** a cell, each kind on its own. Picked-up stones fill your stacks of that kind first; drag a stack onto another of its kind to join them. They can't be sold, equipped, salvaged or forged; the Potions filter shows them. Each cell is tinted the stone's colour.
  - **Using one:** drag the stack onto an item, in the bag or worn. While you drag, only the items it can work on glow, in its colour (`stoneFits`). The log says what happened: "Graftstone: Ember Ward gains +12 to maximum Life. (19 left)".
  - **Where they drop** (`STONE_DROP`, the kind picked by the shares above): a Rift Stone 3–5, a guardian 3–4, a boss 5–8, a creature 3% (an elite 15%) one. On the ground: a dark pebble glowing in the stone's colour, in a beam of it, with its name in that colour.
  - **Pictures:** `public/img/items/<kind>stone.png` (160 px): a dark stone with a glowing rune (a branching stave, a sprouting branch, an open ring, a crown, a sealed diamond), painted in code by `tools/paint-stones.py`.
  - **Not done:** splitting a stack; no vendor sells them.
- **Affix tiers and uneven scaling (17 Nov 2026; `affixTier`, `TIER_COL` in `shared/items.js`):** every affix line shows its tier before it, **T1 to T5**. The tier is where the number sits in the range it could have rolled on that item (its level and rarity), in five equal bands: T1 is the top fifth, T5 the bottom. It is the same measure as quality, per affix (`affixQuality`), so items from before have tiers too; affixes that can only be one number (+1 to Fire skills) have none.
  - **Where it shows:** the tooltip (a small coloured tag: T1 orange, T2 gold, T3 green, T4 pale, T5 grey), the Sealstone picker ("Keep which affix?" lists each with its tier), and the stones' log lines: "Graftstone: X gains T2 +12 to maximum Life", "Wyrdstone: X rolls 3 new affixes (T1 T3 T4)".
  - **Uneven scaling:** growth per item level (`g`) changed. Existing items keep their numbers and ranges.

    | Affix | Old growth | New growth | Level 30 range |
    |---|---|---|---|
    | Life | 0.22 | 0.26 | 51–102 (was 44–89) |
    | Armour | 0.2 | 0.24 | 24–64 |
    | Attack Speed | 0.015 | 0.01 | 4–9% |
    | Critical Strike Chance | 0.03 | 0.02 | 2–5% |
    | Critical Strike Multiplier | 0.03 | 0.02 | 13–28% (was 15–34%) |

    A high-level item's worth is in its defences, and a low-level one can still roll speed and crit. `npm run check:rift` passed 4/4 in town at levels 5, 10 and 15 and in the cave, and 3/4 on the glacier.
- **Resistances: Frost, then Fire (17 Nov 2026; `frostRes`, `fireRes` in `AFFIXES`, `RES_CAP` in `shared/items.js`; `S.res` in `computeStats`; the `frost` / `fire` shares on creatures and the split in `Sim.damage`):** the first player resistances. Defence used to be only Life, Armour and Block, and nothing helped against the glacier's frost.
  - **Frost blows:** each glacier creature's blow is partly frost: its `frost` share in `ENEMY`.

    | Creature | Frost share |
    |---|---|
    | Rime Caster | 0.6 |
    | Crystal Matron | 0.5 |
    | Ice Golem, the Glacial Colossus | 0.4 |
    | Shard Golem, Bridge Warden, Frostfang Wolf | 0.3 |

    Armour reduces only the physical part. Frost Resistance reduces the frost part. A blow that was at least a third frost shows its number in icy blue over you, and the hit event carries `fp`, the frost part.
  - **Fire blows:** the Ashen Bears of the Ashen Glade (0.4), and the Hollow Deep's cultists (0.3) and the Hollow King (0.3), whose shrine keeps a fire pit and forge. Fire Resistance reduces that part. A blow that was at least a third fire shows in ember orange, and the hit event carries `bp`. The Pale cultists and the Herald stay as they were: the glacier is frost.
  - **Fire Resistance's effect:** at level 8–11 against a typical archer with no resistance, every fire creature hits within 1% of before. 30% Fire Resistance cuts damage taken by 12% (cultists) to 14% (Ashen Bears); 75% cuts it by 29–37%. `npm run check:rift` cave at level 8: 4/4 survived.
  - **Same difficulty without it:** an elemental blow is scaled by `ELEM_K`, so that with typical armour and no Frost Resistance it lands as hard as before frost existed. Typical armour is `ELEM_DR0`, a 32% reduction: what an archer in rare gear stops, measured at 0.31 for levels 8–12 and 0.32 for 15–22. A resistance therefore only ever helps.
  - **Effect against a level-17 creature:** 50% resistance cuts damage taken by 20% (Shard Golem) to 35% (Rime Caster); 75% cuts it by 30–50%.
  - **Balance check:** `npm run balance:glacier --runs=8` before and after, levels 15, 16 and 18, with no resistance on the archer:

    | Measure | Before | After |
    |---|---|---|
    | "Play well" wins | 351 | 352 |
    | Damage taken per second (sum) | 197 | 194 |
    | Potions | 24.1 | 26.6 |
    | Colossus wins (levels 15/16/18) | 5/4/6 | 4/5/7 |

    Without the scaling, the Colossus fell to 2/1/2 of 8 wins.
  - **Chill:** Frost Resistance also shortens Chill on you by the same share. Wardenstride still halves how much it slows.
  - **The affixes:** "+#% Frost Resistance" and "+#% Fire Resistance", 4–8% at level 1, +2% per level. It rolls on helmets, body armour, gloves, boots, shields and necklaces (`shared/maps/affixes.json`, editable at `/editor/affixes`), not belts. Resistance stops at **75%**. The character sheet shows both under Defence, with anything above the cap in brackets.
  - **Still to come:** Lightning and Poison would work the same way, once some creatures deal that damage. The Blighted Wolves are the natural fit for poison.
- **Your house (17 Nov 2026; `ZONES.home`, the `home-in` / `home-out` portals and `HOME_PROPS` in `shared/world.js`; `buildHome` in `src/render/world.js`):** houseC, by the market square, can be entered (town.json: `portal: 'home'`, `name: 'Your House'`). It will become the player's house; for now it holds the stash.
  - **Private:** each player who goes in gets their own copy of the zone, `home~<n>` (`Sim.homeZone`, like a dungeon's copy). The server shows it as `home` to you and as `away` to everyone else (`dgRes` in `server.js`), and offline play renames it the same way (`src/net.js`). Saving keeps you in your house next time (`placeOf` saves `home`; `restore` makes your copy). It is a safe zone (no PvP, no town portal).
  - **Inside:** a 10 × 8 m room like the tavern, with the front walls cut away. It has a plank floor, plaster walls with timber framing, two daylit windows, a bed, a table with a candle and a letter, a chair, a shelf, a rug and a hearth with fire. The stash chest stands against the back wall. Three point lights with the hearth's casting a shadow, like the tavern; the shadow updates only while you're inside. Its shaders are compiled in the background a few seconds after you enter the world (`renderer.compileAsync`), with no frame over 25 ms while it happens. Warming up at load added about 40 shaders and a longer load; with no warm-up, the first entry froze for 1.6 s. The first entry now peaks at about 100 ms. The house's lantern outside is unlit: only the tavern's lantern adds a light in town.
  - **On the maps:** the minimap draws a gold house in a dark disc at its door (upright however the map turns), and the chest inside. The world map shows the same house icon labelled "Your House · Stash" and a "Your house" legend entry, and paints the room and its furniture.
- **Stash (17 Nov 2026; `STASH`, `STASH_SIZE`, `STASH_TAB_COST`, `cleanStash` in `shared/items.js` and `shared/world.js`; `Sim` stash ops; `server/stashes.js`):** an iron-bound chest in your house (`STASH.zone: 'home'`; it blocks the nav grid). Click it like a vendor: the vendor window opens as the stash (wider, `stash-w`) with your bag beside it, and the Stats side panel tucks away. It works anywhere in your house; outside it says "Your stash is in your house, by the market square".
  - **Shared:** an account's stash is shared by all its characters (owner `a:<user>`); a guest character has its own (`g:<save key>`); offline play keeps one in the browser (`rh-stash`). Characters of one account online at once share the same object in memory, so both see every change. A guest character claimed into an account brings its stash along: its items and the tabs it bought (`mergeStash` in `server.js`).
  - **Tabs:** 48 cells each (8 × 6). The first is free; more cost 250, 1,000, 3,000, 8,000 and 20,000 gold, up to 6. The buy button asks twice ("Buy for 250?").
  - **Moving things:** drag between the stash and the bag (or straight onto what you wear), or right-click: in the bag it goes to the open tab (stones top up their stacks first), in the stash it comes to the bag. Crafting stones work on items in the stash. Potions stay on the belt; quest items aren't in the bag anyway.
  - **Server:** only in your house. Ops `move` (with `{c:'st', t, i}` places), `deposit`, `withdraw` and `stashTab` in `Sim.invOp` (the tab is `tab` in the message: `t` is the message's type). Every change bumps the stash's `ver`, and `privateFor` sends the whole stash to each of its characters again.
  - **Saving:** `data/stashes/<sha256(owner)>.json`. A change saves the stash and the character in the same tick, so an item can't end up in both after a crash. Stashes are also saved every 15 s and on shutdown, and leave memory when the owner's last character logs off. The `stash` event carries no owner, because events go to every client and a guest's owner contains their save key.
- **Item Guide (17 Nov 2026; `/guide`: `guide.html`, `src/guide/guide.js`, `guide.css`):** a page for players on what every item does. Linked from the Help panel ("Item guide ↗", Dark fantasy only) and from How to Play on the front page, and it opens in a new tab so the game keeps running.
  - **Sections:**
    - Basics: rarity, item level, class, quality, Item Rarity.
    - Gear types: a card per type with its pictures, base stats, names by level and the affixes it can roll.
    - Affixes: a table with the level-1 and level-30 ranges and which types roll each, plus a finder.
    - Crafting stones.
    - Potions: bottle sizes and the belt.
    - Materials, the forge and salvage: including the chance of each forge step.
    - Legendaries, Uniques and sets: every Legendary's effect and bonuses, the Unique name bonuses and the Huntsman's Garb.
    - Tips: loot filter, bag, quest items.
  - **Always current:** every number and list is read from the game's own rules (`shared/items.js`, `shared/maps/affixes.json`, `ATTR`, `ENEMY` for the boss names). Changes to items, affixes or stones show up there without editing the page. Only the short descriptions of each gear type and stone, and the chip names (`AFF_SHORT`), are written in the page.
  - **No cost to the game:** it is a separate page and doesn't run inside the game. It is public (not a dev page) and is built by `vite build` beside the dashboard.
- **Loot filter (17 Nov 2026; Help panel, "Loot", remembered in the browser):** All / Hide Normal / Unique+. Gear below the choice lies on the ground unseen: no label, no model, no drop sound or sparkle (`lootShown` in `src/main.js`; the server marks gear drops with `g`). Gold, potions, materials, stones and quest items always show. **Hold Alt** to see everything. Default: All.
- **Chat (17 Nov 2026; `m.t === 'chat'` and `CHAT` in `shared/sim.js`; `chatUI` and the `chat` event in `src/main.js`; Dark fantasy styling in `style.css`):** players talk to everyone online.
  - **Typing:** Enter, or the "Enter to chat" bar under the log, opens the typing line. Enter sends, and Esc or clicking away closes it.
  - **The log:** while you chat, it becomes a panel with its last 80 lines (scroll up for more) and **All / Chat** tabs; Chat shows only what players said. Closed, it shows its last few lines as before. Your own name is gold, other players' green. A player somewhere else shows where they are after their line ("· The Drowned Raven — Tavern"); someone in a dungeon or their house shows "elsewhere".
  - **Speech bubbles:** a parchment bubble with a tail sits just above the speaker's name, for players in the same place as you. Yours is a warmer gold. It stays 4 s plus a little per character (up to 9 s), then fades.
  - **Server:** up to 160 characters, control and invisible characters removed, whitespace collapsed. At most 5 messages per 8 s each; more get "You are sending messages too fast". A soft click plays when someone else speaks.
  - **Other themes:** Classic and High fantasy keep the plain log and bubbles; the server rules apply to them too.
- **Chat log fix (17 Nov 2026):** log lines with the `loot` class (picked-up gold, Oswin's forge, reroll and salvage, crafting stones) were taking the ground labels' `.loot` style and drawn off screen; `#chatlog div.loot` now resets it.
- **Testing:** on a test server, `{t:'dev', c:'item', r, base, lvl, set}` makes an item (`set: 1` keeps rolling until it's a set piece); `{t:'dev', c:'stones', k, n}` gives n crafting stones of kind k (wyrd, graft, hollow, crown, seal).

### 4.7 Enemies
**The first map's enemies are wolves and bears** (decided November 2026). Bandits and other humans move to later maps; their stats stay in `shared/sim.js`.

**Levels scale to the player** (13 Nov 2026, so you always gain XP; `scaleTo` in `shared/sim.js`). The levels in the table below are only where creatures start, before anyone comes near.
- An idle creature takes the level of the nearest player within 22 m (checked once a second, only at full life). The world map says "your level" for every region.
- When a fight starts, the creature (and the pack it calls) takes the level of whoever it fights, and keeps it until it dies or gives up. Life keeps the same share of the new maximum.
- Elites are one level above you. Dungeon monsters already scale to whoever entered the copy.
- In a group of different levels, a creature fights at the level of the player who started the fight.
- XP needed per level steepens with level (`xpNeed` in `shared/sim.js`, 14 Nov 2026), so high levels take much longer. Black wolves per level:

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
- **Quicker in combat** (`FIGHT` in `shared/sim.js`): a creature that is fighting someone chases 20% faster and swings 15% more often.
- **Speeds:** chasing wolves top out at 2.64 m/s (Frostfang), so a fresh character (2.85 m/s in the code; the table above lists older doubled numbers) can still pull away.
- **Difficulty:** a whole pack attacking at once now does 1.4–2.4× the damage per second it did.
- **Faster kills (13 Nov 2026):** weapons deal 10% more damage than they roll (`WEAPON_DMG` in `shared/items.js`, applied when damage is read, so weapons you already have get it too), and every creature has 10% less life (`ENEMY_HP` in `shared/sim.js`). Together, fights end about 18% sooner.
- **Stronger skills, more potions (13 Nov 2026):** every skill does 15% more damage (`SKILL_DMG` in `shared/skills.js`; the skill tooltips show it), and potions drop 20% more often (`POTION_DROP` in `shared/items.js`): 2.2% of normal kills instead of 1.8%, 22.6% of elites instead of 18.8%, without fewer items.

**Many more enemies (13 Nov 2026):** 127 to 274 creatures. (Since 15 Nov 2026 every spawn is a plain entry in `shared/maps/town.json`, edited in `/editor`; the tool below is retired.) `tools/gen-spawns.mjs` placed 53 extra packs (147 creatures) and writes them into `shared/world.js` between its GENERATED markers:
- **Regions:** more wolf packs and bandit bands in every region, more lone bears in the bear regions.
- **Between regions:** new wolf packs in the land between them, as tough as the regions either side.
- **Placement:** every pack stands on walkable ground at least 7 m from any other. A pack only calls its own members for help, so neighbouring packs stay separate fights.
- **Changing it:** edit `PLAN` in the tool and re-run it; the same seed puts everything in the same places.
- **Doubled again (13 Nov 2026), to 403 creatures:** every area gets twice the packs (where there's room), and six new areas sit in open land near the map's edges (south-west, north-west, south-east and north-east wolves, bandits east of the Warcamp).
- **Bigger packs (14 Nov 2026), to 687 creatures:** every wolf and bandit pack, hand-placed or generated, grows by 60% plus one, up to nine (packs of 3–5 became 6–9), with the new members of the pack's own kind and levels in a ring 2–5 m round its middle (`grow()` lines, `tools/gen-spawns.mjs`). Bears, captains, pack leaders and the Warlord stay as they were. A pack still calls only its own members, so the fights are bigger, not merged.
- **Auto-target:** a skill used with no enemy under the cursor and no live target goes for the nearest enemy in reach and makes it the target. A ground skill with nothing under the cursor lands on the nearest enemy. With nothing in reach: "No target in range".

- **Packs:** when one wolf notices you, or is hit, every member of its pack within 12 m joins the fight.
- **Bears:** a bear that spots you rears up and roars, standing its ground for a moment, then charges. The roar is a visible warning and a window to back off.
- **Balance check:** a simulated fresh level-1 warrior or archer clears the gate camp with about 58% life left, drinking potions below 35% life (20 runs each, both classes 20/20).
- **Models:** the wolf and bear are **Meshy models** (approved 12 Nov 2026), rigged and animated by `tools/blender_creature.py`, which fits our four-legged skeleton to them (`npm run creatures` rebuilds them from the Meshy bodies in `assets/raw/`; `STANDIN=1 npm run creatures` builds the sculpted stand-ins instead). The script's own stand-ins are with a four-legged skeleton and clips (idle, walk, gallop, lunge bite or paw swipe, hit, death rolling onto the side, and a rear-up roar for bears). Variants are size and coat-colour changes of these two: black wolf, dire wolf (×1.38), white pack leader (×1.52), black bear, grey cave bear (×1.32). They're stand-ins until the Meshy models (`assets/meshy-month1.md`), which will reuse this skeleton and animation code.
- **Archer weapons (14 Nov 2026):** all five bow tiers and crossbow tiers 1–4 are Meshy models fitted by `tools/blender_meshy_items.py` (the Siege Crossbow, tier 5, is still code-built). Notes and credits in `assets/meshy-month1.md`.
- **Fight motion** (13 Nov 2026; `modelCharacter` in `src/render/models.js`): laid over the clips for every creature model. While it fights (server state `fight`) a creature crouches, leans in, shifts its weight and plays its idle faster; each attack rocks back, lunges forward (about a fifth of its height for men, more for beasts) and recovers; each hit knocks it back a little. It's maths on the body's position and rotation: no new clips or allocations.

Scaling with level:
- life +30% per level
- damage +18% per level
- armour 3 × level
- experience +25% per level

Enemies respawn 20 s after death, with a new level rolled within their range.

### 4.6b Townsfolk (14 Nov 2026; `src/render/townsfolk.js`)

People who live in Ravenhold and go about their day, to make the town feel lived in: nine of them, three kinds (a townswoman, a dock labourer, an old townsman; Meshy models `townswoman`, `labourer`, `townsman` in `assets/manifest.month1.json`, idle and walk). Decoration only: each player's game runs its own, so they cost no network or server time and can't be clicked.
- Each has a home (a house door) and picks errands: browse the market stalls, call at a shop (sometimes going in), look out to sea from the quay or out at the wilds from the gate, stop to chat with a neighbour who's at the market, or go home for a while. They walk the town's nav grid, so they keep off walls, stalls and props, at an amble (1.05-1.35 m/s).
- At night (21:00-6:00) most go home and stay in; one or two are still about. After dawn they come out within half a minute.
- **Models:** Meshy (meshy-7.1, about 10,400 triangles, one material each, idle and "Casual Walk", 512 px textures), about 0.4 MB each in `public/models/`; unarmed (`UNARMED` in `src/render/models.js`). Only townsfolk whose model exists walk: the game's code-built figures were tried as stand-ins and were too heavy to have walking about (see PERFORMANCE.md).

### 4.6c The town's people: Meshy figures (14 Nov 2026)

The seven quest givers and the two vendors have their own Meshy figures (`NPC_MODEL` in `src/main.js`; ids in `assets/manifest.month1.json`): Oswin the Smith (`smith`), Mira the Herbalist (`herbalist`), Harbourmaster Wend (`harbourmaster`), Captain Edda Hale (`captain_hale`, now a woman, as her name says), Brother Aldous (`aldous`, hood up), Hesk the Tanner (`tanner`), Old Fenn (`fenn`, a scarf like a mask over his mouth), Tamsin Reed (`tamsin`), Corin Vael (`corin`, a belted coat). Everyone else (the gate guards, the market merchant, the tavern's people) keeps the code-built figure.
- They stand at their spots with an idle; while you're in their dialogue or their shop they play a talk animation (Meshy "Talk with Hands Open"). Oswin works at his anvil, swinging a hammer, until someone comes within 3.5 m; then he turns to face them, and back to his work when they leave. Mira turns to you too.
- Unarmed (`UNARMED` in `src/render/models.js`), except Oswin's hammer (`modelCharacter(id, { hold: 'hammer' })`).
- Textures at 512 px, like the townsfolk (`TEX_MAX=512` for `tools/blender_prep.py`): they're small on screen, and twelve figures at 1024 px took 192 MB of graphics memory (48 MB now). Their textures go to the graphics card at load, behind the loading screen, not when each is first seen.

### 4.7a Rift Stones (14 Nov 2026; rules in `shared/rift.js`, the server's side in `Sim.placeStone` / `stoneWaves` / `stoneLoot`, the look in `src/render/rift.js`)

Cursed standing stones split by glowing veins. Each map has its own colour of rift: yellow-green in the wilds, violet in the Hollow Deep, ice-blue in Frostfang Glacier.

- **Where:** four at a time in the wilds, at random spots outside the walls, at least 18 m from each other and 12 m from a dungeon door; one in each run of the Hollow Deep and two in each run of the glacier, in a random room that isn't the first or the boss's, 12 m or more from guardians and braziers. A broken wild stone is replaced somewhere else after 3 to 5 minutes.
- **The fight:** a stone never moves or hits back; it has a health bar that always shows near it. When its life falls below 75%, 50% and 25%, a wave pours out: 2, then 3, then 3 creatures of the kinds that live nearby (the dungeon's own in a dungeon); the last wave brings one big one (a bear, a brute, an ice golem) where big ones live. They come straight for whoever broke the stone open. Left alone for 30 s, wave creatures go back into the rift; killed, they don't come back.
- **Level:** a wild stone keeps to the level of the nearest player within 22 m, rechecked every second until someone starts on it (as the wild creatures do), so its life, its waves and its loot always fit whoever finds it; in a dungeon, the run's level. Base life 520 (200 until 15 Nov 2026: "too easy to destroy"; on screen about 1,170 at level 5 and 2,440 at level 15). A stone now takes an archer who stands and shoots 50-70 s and 2-4 potions (`npm run check:rift`); 120 experience at level 1.
- **What it leaves:** gold (14-22 × level), two items (one is Rare, 10% of the time Unique; the other rolled with +60% magic find), two healing potions, and half the time a mana potion.
- **On screen:** one line the first time you hit one ("Rift Stone: creatures pour out as it cracks — break it for its treasure"), one at each wave, a banner when it breaks; a diamond on the minimap in its colour.
- **Animations** (all on the client, cheap): the veins breathe and widen as it loses life; five shards circle it, faster as it weakens; a ring of runes turns on the ground; motes rise off it; a hit flashes and jolts it; each wave bursts out of it in a shock ring; when it breaks, the stone sinks into the ground and its shards fly off.
- **Balance** (`npm run check:rift`, an archer in rare gear a level below who stands and shoots): all survived at levels 5, 10 and 15 in the wilds, 8 in the Hollow Deep and 16 in the glacier, 20-50 s and 0.3-3.5 potions a stone (level 5 uses the most).
- **Model:** the Meshy shape (`rift_stone` in `assets/manifest.month1.json`, second try, meshy-7.1, untextured for now): a broad boulder split down the middle with crystal spikes bursting from its top, 2.6 m across in the game; cut to 4,000 triangles by `tools/blender_rift_stone.py`, 111 KB: `public/models/rift_stone.glb`. The veins and the glowing crystals are drawn by a shader from the stone's own coordinates, so it needs no texture.

### 4.8 Quests
- **First quest:** "Howls Beyond the Gate", from Harbourmaster Wend on the quay, who stands under a golden light beam. A wolf pack has taken the old carters' camp; kill 5 (the camp wolves, the lone road wolf and their dire-wolf leader) for 150 experience. Wend also warns that bears have come down to the southern fields.
- The server counts kills and only pays the reward when the count is met; the client only displays progress.
- **Writing:** short, practical, weary lines. No exposition dumps. At most three lines per dialogue step.

---

## 5. Multiplayer and technology

### 5.1 Architecture
- **Client:** Three.js on WebGL2 (`src/`). Renders the world, smooths movement between server updates, and sends only what the player wants to do (move, attack, skill, use a door, chat).
- **Server:** Node with `ws` (`server.js`). Runs the authoritative simulation 20 times a second and sends the full state to every client.
- **Shared code:** `shared/` holds the map data, collision, 8-direction pathfinding with path smoothing, and the game rules. It runs on the server, and in the browser as an offline fallback when no server is reachable.
- **Zones** keep players apart, and each zone has its own navigation grid.

### 5.1a Accounts and saved characters
- **Accounts** (`server/accounts.js`): a username (3–16 letters, numbers or _) and a password (at least 8 characters). Up to 8 characters per account, playable from any browser or device. The landing pages (§2.10) have **Log in**, **Create account** and **Try as guest**; an optional email can be given at sign-up (stored only, nothing is sent).
- **Passwords** are hashed with scrypt and a random salt per account; the password itself is never stored or logged. Logins compare in constant time, an unknown username takes as long as a wrong password, and 8 failed attempts from one address lock it out for 10 minutes.
- **Account screen** (the "Account" link once logged in): change password (needs the current one; logs out every other device), make a new recovery code (needs the password; the old code stops working), and log out on all devices.
- **Forgot password:** there is no email, so each account gets a **recovery code** (20 characters, shown as `XXXXX-XXXXX-XXXXX-XXXXX`, without look-alike letters). It is shown once when the account is created, with Copy and "I've saved it", and stored only as a scrypt hash. "Forgot password?" takes the username, the code (any case, dashes or spaces optional) and a new password. The code works once: using it logs out every device and shows a fresh code to save. Wrong codes count toward the same 8-attempt lockout as passwords. Accounts made before this have no code until they make one on the Account screen.
- **Sessions:** logging in gives the browser a random token (kept in `localStorage` `rh-session`) that lasts 30 days. The server only stores its hash (`data/sessions.json`), so logins survive a server restart. **Log out** ends the session on the server.
- **Character keys never leave the server** for account characters: the browser only sees a public character id. The game connection sends the token plus the character id (or a new character's name, class and look), and the server checks that the character belongs to that account.
- **Guests:** "Try as guest" works as before: the browser keeps a secret key per character (`rh-chars`) and the server keeps the character. On logging in, the game offers to move this browser's guest characters into the account; once moved, the guest key no longer works on its own.
- **Deleting** an account character (✕, with a confirmation) removes it and its save for good; it is refused while that character is in the game.
- **Files:** `data/accounts/<username>.json` (salt, hash, list of characters), `data/saves/<hash of key>.json` (one per character), `data/sessions.json`. All writes go to a temp file first, then rename. `DATA_DIR` moves the whole folder.
- **What a save keeps:** name, class, look, level, experience, gold, kills, finished quests, bag, equipment, skill ranks, skill bar, passive tree, unspent points and the smith's current stock, and **where you were** (zone, spot and facing; since 13 Nov 2026).
  - **Coming back:** you return to the same place. In the dungeon you return just outside the cave mouth, because its copy ends when you leave. If you quit while dead, you return to the town square.
  - **If the map changed:** a saved spot that's no longer walkable moves to the nearest open ground, or the town square if there's none. Saves from before this start at the town square.
  - **Not kept:** life and mana (full on login), buffs, cooldowns and loot on the ground.
- **When it saves:** on creation, every 15 s, on level-up, on finishing a quest, on disconnect, and for everyone online when the server is stopped (Ctrl+C / SIGTERM).
- **Loading checks the file:** levels, gold and points are clamped, unknown skills and passive nodes are dropped, and skills from the other class are ignored (`Sim.restore`).
- **One window per character:** opening the same character again saves and closes the older window ("opened in another window").
- **No server** (static hosting or offline): only guest play, saved in the browser (`rh-save:<key>`) every 10 s, on level-up and when the page closes.
- **Not yet:** email (and reset by email), deleting a whole account. Use HTTPS when hosting publicly, because the password is sent to the server as typed.

### 5.2 Rendering pipeline
WebGL2, sRGB output, ACES tone mapping, soft shadow filtering, rendering resolution capped at 1.5× (high-DPI screens). Post-processing goes through `EffectComposer`. Geometry is merged per material per building to keep draw calls low. Grass and flowers use instancing; trees and buildings are separate groups only where they need to fade.

### 5.3 Performance budget (1280×720, mid-range laptop)
The full budgets, rules and the `npm run perf` check are in `PERFORMANCE.md`.

| Item | Budget |
|---|---|
| Frame rate | 60 target, never below 45 |
| Draw calls | < 600 |
| Triangles on screen | < 2.5 M (grass is the biggest share) |
| Dynamic point lights | < 12 per zone |
| Shadow casters | sun (4096 px) + one point light indoors |
| Load to playable | < 4 s on broadband |

Measured on an M4 Pro (13 Nov 2026), GPU time per frame at 1440×900 in town: **18.2 ms before, 10.2 ms after** an optimisation pass (5.6 ms on frames that skip the shadow redraw):
- **Frame pacing** (`frame()` in `src/main.js`): at most 60 frames a second (120 Hz screens drew 120), 20 while the window isn't in focus.
- **Sun shadow** redrawn every other frame (`shadowMap.autoUpdate = false`), and fitted to what the camera shows (`fitSunShadow`): a 2048 px map over about 30 × 24 m instead of 4096 px over 68 × 68 m.
- **Ambient occlusion** at half resolution, and a light quarter-resolution bloom (`BloomLite` in `src/render/post.js`) added inside the grade pass instead of three's UnrealBloomPass.
- **Render size** capped at about 3.2 million pixels (was 4.2).
- **Leak fixed:** finished effects (arrows, glows, tracers) now free all their geometry and materials.
- **Don't** set a canvas `filter` before drawing many shapes: Chrome re-runs it per shape on the GPU. That crashed the GPU on load (world.js ground masks, the world map); draw the shapes, then blur once.

---

## 6. Asset pipeline

- **Meshy** (`tools/meshy.mjs`): text → 3D model → textures → automatic skeleton → animation clips. One job at a time, and resumable (progress saved in `assets/raw/<id>/state.json`) so nothing is paid for twice. The API key goes in `.env` (excluded from git).
- **Blender 5.2** (`tools/blender_prep.py`, runs without opening the app): scale to real height, origin at the feet, rename clips to `idle walk run attack hit death`, cap textures at 1024 px, compress, export GLB to `public/models/` and render a preview image.
- **One command:** `npm run assets [ids…]` runs both steps and writes `public/models/index.json`.
- **Item models, built in Blender** (`tools/blender_items.py`, `npm run items [bases…]`, no Meshy credits needed): every weapon and shield is modelled from code in Blender, so the set can be rebuilt or extended at any time.
  - **Three looks per base**, chosen by item tier: crude (tier 0), forged (tiers 1–2), ornate (tiers 3–4).

    | Base | Crude | Forged | Ornate |
    |---|---|---|---|
    | One-handed sword | rusted blade, wheel pommel | arming sword with fuller, wrapped grip | blackened runed blade (glowing blue runes), gold scrolled guard, ruby pommel |
    | Two-handed sword | rusted greatsword | zweihänder with leather ricasso and parrying hooks | wavy flamberge with red runes, gold guard |
    | Hammer | iron-banded wooden mallet | forged war maul with langets | flanged black doom hammer, gold trim, spikes, glowing core |
    | Bow | short self bow | pale longbow with horn nocks | dark recurve with gold fittings |
    | Crossbow | wooden prod | steel prod and stirrup | steel prod, gold bands |
    | Shield | domed buckler, iron rim and boss | red heater shield with a gold cross | black heater with a steel cross pattée, gold rim and rivets |

  - **Modelling:** blades have a lenticular cross-section with a fuller and an ogive point; hilts, pommels and grips are turned profiles; guards, bow limbs, prods and rims are swept tubes; shields are bowed outward. Edges are bevelled.
  - **Textures** are generated in the script (brushed and rusted steel, iron, gold, wood grain, wrapped leather, worn paint over wood), each with a normal map, 256 px and embedded as JPEG. About 1.6–2 MB for all 18 models, 1–3k triangles each.
  - **Conventions:** the grip is at the origin, the blade or shaft runs along +Y in glTF, and a shield's face points along +Z. Empties `trail_base` / `trail_tip` mark where the swing trail is drawn.
  - **Icons:** a 128 px transparent icon is rendered in Blender (Eevee, three-point light) next to every model, in `public/models/items/icons/`, and the inventory, vendor and equipment slots use them.
- **Armour models, built in Blender** (`tools/blender_armour.py`, `npm run armour [slots…]`): five looks per slot, one per tier, matching the item names.

  | Tier | Helmet | Body | Gloves | Boots |
  |---|---|---|---|---|
  | 0 | stitched leather cap with ear flaps | quilted padded jack, high collar, padded skirt and sleeves | cloth wraps | cloth wraps bound with leather thongs |
  | 1 | mail coif, open face, flaring to the shoulders | leather jerkin, crossed straps, buckled belt, riveted shoulder caps, tabbed skirt | leather gloves | leather boots, turned cuff, strap |
  | 2 | banded nasal helm with a mail curtain | mail hauberk to mid-thigh, elbow sleeves, belt | studded leather gloves | tall riding boots, flared cuff, spur |
  | 3 | barbute with a T-shaped opening and crest | red brigandine with a field of rivets, steel shoulder plates, mail skirt | mail gauntlets with a knuckle plate | greaves and knee cops over leather |
  | 4 | flat-topped great helm, eye slits, breaths, gold cross | plate cuirass: ridged breastplate, gorget, faulds, tassets, layered pauldrons, elbow and forearm plates | plate gauntlets | full greaves and segmented sabatons |

  - **Fitting:** armour has to move with the body, so each set is modelled around the figure's own measurements (`src/render/hero.js`) and split into one piece per joint, each in that joint's own space: `head`, `torso`, `skirt_f` / `skirt_b` (on the tunic panels, so skirts swing with the legs), `sh_n` / `sh_p`, `el_n` / `el_p`, `hand_n` / `hand_p`, `knee_n` / `knee_p`, `ankle_n` / `ankle_p` (`_n` is the −x side).
  - **Rarity:** pieces made of the `trim` material (rims, bands, rivets, buckles) take the rarity colour in game: brass, gold, bronze, or glowing red-gold.
  - **Loading:** icons are rendered alongside the models into `public/models/armour/icons/`. About 3.7 MB for all 20 sets. Tiers 0–2 preload; tiers 3–4 load the first time someone wears or drops one. The code-built pieces in `armour.js` stand in until a set has loaded, and they're still used by the Classic theme.
- **Town buildings, built in Blender** (`tools/blender_buildings.py`, `npm run buildings`), Dark fantasy only:
  - **Geometry:** every building is built to its exact footprint and floor count from `BUILDINGS` in `shared/world.js`. That includes stone plinths, masonry or limewashed walls, half-timber framing, jetties on brackets, windows with frames, sills, shutters and flower boxes, doors, tiled roofs laid in courses with ridge tiles and moss, and chimneys with pots.
  - **One file:** all buildings go into `public/models/buildings.glb`, one node per building id, sharing textures (about 4 MB).
  - **In the game:** each building gets its own copies of its materials, so it can fade when you walk behind it. Roof and plaster colours are tinted per building. `glassLit` panes glow at night, and `smoke_<id>` markers place the chimney smoke. Classic and High fantasy keep the code-built houses.
- **Roads and grass (Dark fantasy):**
  - **Streets:** rounded corners where streets meet; ragged edges where cobbles break into dirt; a muddy verge.
  - **Gate road:** the dirt track wanders, with wheel ruts that catch the light.
  - **Puddles:** in hollows and ruts.
  - **Meadow:** patches of lush, dry and mossy grass. The grass is about 3× denser, drawn in 10 m chunks so off-screen grass is skipped.
- **Shared Blender tooling** lives in `tools/blender_lib.py` (generated textures, PBR materials, the mesh builder). `npm run models` rebuilds weapons and armour together.
  - **In game** (`src/render/item-models.js`): models load in the background after the start screen and are shared between characters. A character holds the model for its equipped item's tier (the server sends `wq`/`sq` = tier × 4 + rarity + 1), dropped weapons and shields lie on the ground as their model, and the old code-built shapes stay as a stand-in until a model has loaded.
- **Model standards:**
  - characters about 20k triangles, props 2–8k
  - one material where possible
  - feet at y = 0, facing +z
  - characters in A-pose before rigging

**Asset list**
| Asset | Status |
|---|---|
| Bandit | ✅ done |
| Weapons and shields (18 models + icons, Blender) | ✅ done |
| Armour: helmet, body, gloves, boots (20 sets + icons, Blender) | ✅ done |
| Player archer (Meshy model + 14 clips) | ✅ done (Dark fantasy) |
| Player warrior | ⏳ next |
| Captain (own model) | ⏳ blocked on Meshy credits |
| Props (barrel, crate, cart, well, stall, lamp, anvil, tent) | ⏳ blocked on Meshy credits |

---

## 7. Known issues
- Under the new pines outside the gate the light gets too dim.
- The warrior is still the code-built figure (the archer now uses its Meshy model).
- Frame rate is below target in busy views; ambient occlusion and bloom are the main cost.
- The minimap and quest tracker overlap on very small screens.
- Items on the ground are lost when you log out. Forgetting both the password and the recovery code means the account can't be recovered.

## 8. Roadmap

**Next: polish the slice**
1. Meshy hero, captain and props, replacing the code-built figures.
2. Fix the light and colour outside the gate, and make the grass density and colour consistent.
3. Performance: render ambient occlusion at half resolution, cut grass at a distance, and simplify far-away trees.
4. ~~Sound~~ (done 13 Nov 2026 with CC0 recordings; see 2.11). Later: recorded fanfares and drums, and MP3 copies if Safari players need them.

**Then: content**
5. A second enemy area and a small dungeon, with a boss that has two attack phases.
6. Necklaces and weapon rarity shown on the character (armour and weapons already show).
7. 4–6 more skills, each with its own mana cost and visual effect.
8. More quests and NPCs, with town reactions to what the player has done.

**Later: online**
9. A real database (Postgres) instead of files, optional email for account recovery, parties, trading.
10. Binary updates that only send changes, smoother movement on the player's own screen, server instances per region.
