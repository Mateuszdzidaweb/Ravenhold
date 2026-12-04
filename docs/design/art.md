# Ravenhold design: Art direction

Camera, lighting, the colour grade, palette, surfaces, buildings, plants and characters. Part of the design document, split by system on 17 Nov 2026; the index, known issues and roadmap are in [DESIGN.md](../../DESIGN.md). Section numbers are the old document's, so references like "DESIGN.md 3.3" still find their place.

## 2. Art direction

### 2.1 Camera
| Setting | Value | Why |
|---|---|---|
| Type | Perspective | Gives depth and parallax on buildings, unlike flat isometric |
| Field of view | 34° | Narrow enough to feel close to isometric, wide enough for depth |
| Pitch | 0.92 rad (~53°) | Steep top-down view, like the reference |
| Yaw | 45° (camera at south-east, looking north-west) | Standard diagonal ARPG view |
| Turning (18 Nov 2026, Dark fantasy) | Hold the wheel and drag: yaw all the way round, pitch 41°–74°; double-click the wheel for the usual view. Outdoors only (`CAM_TURN` in `src/main.js`) | To see doors and paths on the far side of buildings. The house, tavern and dungeons keep the usual view: their near walls are cut away for it. The minimap turns with the camera. A lower tilt (34°) cost 3 ms more per frame in town (it shows much more); 41° costs at most 0.2 ms |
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

Cobblestones are drawn at 3.8 m per texture tile (Dark fantasy's photo scan; High fantasy 2.7 m). Grass is an olive moor grass whose blades aren't lit straight from above, so it doesn't glare white under the top-down camera.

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
Textures are painted by code at load time (`src/render/textures.js`, dark mode `grim: true`), except Dark fantasy's photo-scanned cobblestones. Every surface gets a **normal map** made from its height data, so hard light picks out relief.

- **Cobblestones (the signature surface):** since 18 Nov 2026 Dark fantasy uses a **photo scan**, Poly Haven's *Cobblestone Floor 08* by Rob Tuytel (CC0), chosen with the user to match their concept: rounded, irregular stones with dark grit joints. Its colour is darkened and warmed towards the concept's brown-grey street (`cobble_c.webp`); the normal map (`cobble_n.webp`, already in our shader's convention) and height (`cobble_h.webp`, which also breaks up the street edges) are as scanned. 1024 px webp in `public/img/ground/`, 690 KB together; the 2 K originals aren't kept in the repo. The scan is 2 m square, drawn at 3.8 m a tile so the stones match the concept's size. Loading is faster than painting the old texture. High fantasy keeps its painted cobbles.
- **Plaster:** stained, with drip marks; patches have fallen away to show the stone underneath.
- **Stone blocks:** darker, irregular, with weathered mortar.
- **Ground blending:** cobbles, packed dirt and grass are blended per pixel from a painted mask with noisy edges. Hard edges between materials are not allowed.
- **Dirt roads in the wilds (18 Nov 2026, Dark fantasy; `src/render/world.js`):** the road data stays straight (`shared/maps/town.json`, which also places spawns and keeps trees off the roads), but each road is painted wandering in long, gentle curves, up to about 1.4 m either side. The curve straightens out over the last 10 m at each end, and every road is painted 3 m past its ends, so junctions still join.
  - **Cart tracks** (the 3.5 m roads) have two wheel ruts and a grassy strip down the middle (the ground mask's alpha), with grass blades growing on it. The wide roads have ruts and no strip; the 1.6 m footpaths have neither.
  - **Edges:** where grass meets road, each surface's photo decides: bright blades reach into the track, its stones into the grass. Grass grows thicker along road edges.
  - **Stones:** about 280 small stones (80 triangles each) lie on the roads, mostly at the edges and in the ruts, half sunk. They're instanced in 20 m chunks so the ones off screen aren't drawn, cast no shadows, and use the mossy-rock photo.
  - **Placement unchanged:** the road painter and the stones use random sequences of their own, so the trees and decoration placed after them stay where they were.
- **Sharper ground and props (3 Dec 2026, the user: better textures, better graphics; Dark fantasy):**
  - **2 K ground on the High preset.** The meadow, the forest track and the cobbles load their Poly Haven scans at 2048 px when the graphics preset is High (`rh-gfx` = `high`, read once at load); Balanced and Battery keep the 1024 px files. Made by `tools/ground_textures_2k.py` from the same scans' 2 K downloads (not kept in the repo), graded to match the 1024 px files: the nature grade for the wilds, and for the cobbles each colour channel's average and spread matched to `cobble_c.webp`. Rocks and bark stay at 1024 px.
  - **The scans' own ambient occlusion and roughness**, on every preset: one 1024 px map per surface (`meadow_arm`, `track_arm`, `cobble_arm`; red AO, green roughness), blended like the colours. The AO is divided by each map's average, so the creases darken and the tops brighten without dimming the ground; wet patches stay glossy.
  - **Cobble joints:** dirt fills the joints, with moss in patches and grass near the street edges; each stone's tone varies a little over a 3 m scale, so the street doesn't repeat. The forest track gets a fine second layer of its own grain and normal at a different scale, so it isn't smooth up close.
  - **Market stall canvas:** strips about 36 cm wide that sag between the four posts, with a pointed valance at the front, in a woven, lightly stained cloth texture (`T.canvas`, 256 px, painted at load). Stripes alternate between the stall's colour and cream; a pale stall alternates with a faded moss green instead. One material per colour, shared.
  - **Iron and lanterns:** iron (lamp posts, hoops, fittings) has a forged, pitted texture with rust; the street lanterns have a six-rib cage with two bands, a finial and a collar, dark glass, and glow faintly by day.

Standard: replace these with scanned or hand-authored texture sets (2K colour + normal + roughness) once there is an art budget, without changing how materials are set up.

### 2.6 Architecture
Late-medieval to early-modern harbour town, worn and lived-in (`buildHouse` in `src/render/world.js`):
- Stone ground floors, plaster or half-timbered upper floors, with upper floors sticking out over the street.
- Pitched slate and old-tile roofs with chimneys; some chimneys smoke.
- Shuttered windows with stone sills and flower boxes. Glass glows warm at night, about 60% of windows lit.
- Stone town walls with battlements, round towers and a gatehouse arch with red banners.
- The tavern (The Drowned Raven) has a hanging sign, a lantern, and an interior with the front walls cut away.
- **Photo-scanned surfaces (18 Nov 2026, Dark fantasy):** the Blender kit (`tools/blender_buildings.py`) dresses the buildings in Poly Haven scans (CC0), chosen with the user: rubble stone `castle_wall_slates`, plaster `plastered_wall` (with rain streaks, grime and damp patches added), beams `wood_planks_dirt` (turned so the grain runs along the beam), doors and shutters `medieval_wood`, tile roofs `roof_09`, the hall's slate `roof_slates_02`. `tools/building_textures.py` tones them (brightness and saturation the game's per-building roof and plaster tints expect) into 1024 px JPGs in `assets/tex/buildings/`; the 2 K originals aren't kept. Surfaces without a scan keep the kit's painted textures. `buildings.glb` grew from 4.1 to 7.7 MB.
- **Sharper, weathered buildings (3 Dec 2026, the user: the buildings could look better; Dark fantasy):**
  - **Swapped at load, not rebuilt:** `src/render/models.js` (`upgradeKit`) gives the kit's materials (stone, plaster, timber, wood, roof, slate) each scan's AO and roughness (1024 px `public/img/buildings/<key>_arm.webp`, every preset) and, on the High preset, 2048 px colour and normal maps. `tools/building_textures_2k.py` makes them from the same Poly Haven scans with the same grade as `tools/building_textures.py` (which now shares its code; it still reproduces the kit's 1024 px files exactly). The AO strength is set per surface so each loses about 15% on average (the stone scan's AO averages 0.45, the plaster's 0.96).
  - **Weathering in the shader:** the walls' feet darken with damp and mud up to about 1.1 m, unevenly; limewash gets broad, tall stains. The plaster is a warm, old limewash now (its tint x(0.84, 0.8, 0.72), was x1.12 and near-white in the sun); the stone loses its blue cast (x(1, 0.95, 0.88)); the roof tiles' relief is 1.5 times stronger (slate 1.3).
  - **Town walls and towers:** the code-built stonework (`M.stone`, `M.stoneDark`) uses the same wall scan (`stone_c`/`stone_n`, 1024 px; 2048 on High) instead of the painted 512 px blocks, darker than the buildings' because the wall tops face the sun.
  - **Trees: photo leaves (4 Dec 2026).** A first try with the bushes' leaf clusters came out blurry (512 px domes of 150 leaves are too coarse for crowns), so `tools/tree_atlas.py` composes `public/img/nature/tree_sprays.webp` (2048 x 1024, 4 x 2 sprays) from the shrub scans downloaded again at the user's word (Poly Haven `shrub_02`-`04`, CC0, 4.5 MB, not kept in the repo): each spray is a curved twig with side shoots and about 100 leaves, drawn at 1024 px and shrunk to 512 so they stay sharp. The leaves' stalks and the bits of twig stuck to some of them are cut away (leaves with twig fused on are left out); no leaf crosses its cell's edge. Oak and birch crowns (`makeTree` in `src/render/nature.js`) use the sprays instead of the painted leaves: oak heart and oval leaves, birch the narrow ones, the same number of cards as before, each tinted by the tree's own hue mixed towards white (less for the autumn-rust trees). The cards draw from a random stream of their own, after the old cards' draws are made and thrown away, so every tree and decoration placed after them stays where it was. Pines and cypresses keep their needle cards.
- **Detail pass (18 Nov 2026, Dark fantasy kit):**
  - **Roofs:** dormer windows on the bigger roofs (glass lit at night like the rest), exposed rafter ends under every eave, and on unjettied houses an iron gutter with a downpipe and spout.
  - **Walls:** dressed stone lintels with keystones over windows in stone walls, tiled canopies on struts over doors (not on jettied houses), hanging shop signs on iron brackets at the merchant and the smithy, and ivy climbing some stone ground floors (single two-sided leaf cards, to keep it cheap).
  - **Cost:** the town's buildings went from 53k to 65k triangles; `buildings.glb` 8.5 MB.
- **Street clutter is required:** sacks, crates, barrels and firewood along the walls, and loose stones on the cobbles. An empty street reads as unfinished.

### 2.7 Vegetation
`src/render/nature.js`:
- **Grass:** instanced clumps of 9 real curved blades, darker at the root and lighter at the tip, swaying in wind gusts. Grows in uneven, natural patches with a few wildflowers. Dark fantasy uses about 28% of the density of Classic, so the town reads as paved and trodden.
- **Trees:** generated branching trunks with root flares. Leaf cards sit at the branch tips and their lighting points outward from the canopy, with darker leaves deeper inside. Species: oak, birch, pine, cypress, bush. Every tree fades when it hides the hero.
- **Wind:** one shared time value drives grass, leaves (sway plus flutter) and banners.
- **The wilds in photo scans (18 Nov 2026, Dark fantasy):** Poly Haven scans (CC0) chosen with the user, prepared by `tools/nature_textures.py` into 1024 px webp in `public/img/nature/` (3.3 MB):
  - **Meadow floor:** `sparse_grass`, nudged towards olive green. **Dirt tracks:** `forest_ground_04`. Both are sampled at two scales, one turned, so the repeat doesn't show, and only where the cobbles don't cover them (the ground shader in `src/render/world.js`, `uPhoto`); their normal maps too.
  - **Grass (rebuilt the same evening):** photographed tufts on cards instead of drawn blades. The five tufts at the foot of Poly Haven's `grass_medium_01` atlas (Rob Tuytel and Rico Cilliers, CC0; its normal map was downloaded but isn't used) are cut out by `tools/grass_atlas.py`: strays removed, the stretched rows under each base cut off, colour bled into the see-through parts. They're packed green above dried in `public/img/nature/grass_tufts.webp` (2560 x 512, 450 KB).
    - **Clumps:** five cards leaning out like petals (upright cards were thin crosses from the high camera) and one upright card through the middle, 12 triangles each. Each clump shows one of the five tufts, stretched its own way, with its own shade; about one in ten is dried. Thickened the same evening at the user's word: about 92,000 clumps (1.7 times the old blade count), each 25% bigger, and far fewer bare patches, so the meadow reads as near-continuous grass. They're lit like the ground and darker in the roots.
    - **Wind:** gusts roll across the meadow in one direction.
    - **Walked through** (`GRASS_PUSH`, `grassPush` in `src/render/nature.js`, fed each frame from `src/main.js`): the grass leans away from and is pressed down round the hero, and the hero's last five steps spring back up with a little sway over about 1.5 s. The two nearest moving creatures or players push it too. Softened the same evening at the user's word: a gentle lean (0.15 of a blade's height) and press (0.08), within 0.85 m, and the hero's steps never add up to more than one push.
    - **Cost:** in a meadow, measured frame at full speed with the grass on and off, the new grass costs about 0.5 ms a frame against the old blades' 0.43 ms (about 5,000 clumps, 61,000 triangles on screen). Thickened: about 0.88 ms against 0.6 ms measured just before (6,400 clumps on screen), +0.28 ms, at the 0.3 ms guideline.
  - **Bushes and ferns (18 Nov 2026, the user: bushes like the grass):** Poly Haven's `shrub_02`, `shrub_03`, `shrub_04` and `fern_02` (CC0) hold single photographed leaves and whole fronds, so `tools/bush_atlas.py` composes six leaf clusters (about 150 leaves of one kind each, deeper ones darker, over a few twigs; narrow, heart and oval leaves, the heart ones toned down) into `public/img/nature/bush_clusters.webp`, and cuts the fronds into `fern_fronds.webp` (620 KB together).
    - **Bushes:** a dome of nine cards each (three upright, five leaning out, one across the top for the high camera), 18 triangles, each bush one cluster, its own size and shade; they cast leaf-shaped shadows (a matching shadow material).
    - **Ferns:** rosettes of seven arching fronds (two lengths each) round about half the wild trees, in their shade, off the roads.
    - **Movement:** both sway in the wind and lean gently aside when walked through (the grass's pushers).
    - **Placement:** every place that had a bush still has one (390). The old builder still runs, unused, so the trees' shapes and everything placed after them stay as they were.
    - **Cost:** about 0.02 ms a frame at the bushiest spot, lighter than the old leaf-card bushes they replace (`makeBushes` in `src/render/nature.js`).
  - **Trees:** oak and pine bark is `bark_brown_02`; every tree gets its own shade of green and about one in six turns autumn rust. Birches keep their painted bark.
  - **Boulders:** lumpy, smooth-shaded and wrapped in `mossy_rock` with a world-space (triplanar) mapping.
  - **Cost:** none measurable (alternating runs with and without it on a busy machine).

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
- **His look (19 Nov 2026; the user: improve the look and model of the character, no credits; `polish` in `src/render/meshy-hero.js`):** Meshy's relief maps on the archer and his armour were nearly blank, so he read flat. Each of his materials now takes its colour texture as a bump map as well (seams, straps, folds and quilting stand out; the blank normal map is dropped), and runs its colours through a curve: a touch more saturation, the darkest painted patches lifted to a floor keeping their hue (more under hoods), near-white kept from blooming. His head is 7% bigger than life (set on the bone after each animation frame) so it reads from the high camera. The hair stops drawing under every hood: the dark holes on the hoods were his hair poking through their tops (loose hoods used to keep it for the face opening).
- **Premium armour (19 Nov 2026; the user: more equipment looks on the body, rarer should look more premium; `premium` in `meshy-hero.js`):** each worn piece shows its rarity and item level (the armour code, tier × 4 + rarity + 1, already sent): item levels 1–4 look worn (greyer, dustier, rougher), 13 and up polished (richer and glossier); Rare makes the metal in a piece (gold, brass and silver, picked out of its texture by colour: yellow and saturated, or grey and bright, not leather's brown) shine like metal; Unique also glows softly in the rarity's orange, and a band of light sweeps up the hero every 4.5 s; Legendary glows red-gold and breathes, with the sweep and embers rising round him (the shared particle pool, `v.emb` in `src/main.js`); the red-gold glow on the ground under him was removed the same day (the user didn't want the red light). One shader program for every piece.
- **Bows and crossbows by rarity (19 Nov 2026; the user: bows should look more unique and premium; `src/render/bow-look.js`):** the same models, dressed by rarity (from the weapon code) and, for Legendaries and set pieces, by which one it is (`wl`, added to the player snapshot: the Legendary or set id). Each look builds on the one below. **Rare:** lacquered wood, richer and glossier, the metal fittings polished, a faint gold string. **Unique:** dark-stained wood, an edge glow and a glowing string in the rarity's orange (a set bow in its set's colour: the Huntsman's green, the Rimewalker's ice), a light running along the limbs, a gem set in the grip above the hand, ribbons tied below the limb tips that sway. **Legendary:** near-black wood with glowing veins that breathe, a brighter gem, the same in its own colour (Emberheart fire orange, Glacierbreaker frost blue, Sorrowmaker lightning blue, any other red-gold), and its particles drifting off the bow while he holds or carries it (the shared pool, `v.bemb` in `src/main.js`). A crossbow, mostly steel and broad, gets half the edge glow and fewer veins. The character window's figure and bows lying on the ground get the rarity look too (on the ground without a Legendary's own colour).
- **Everyday moments (19 Nov 2026; Meshy library clips, `assets/meshy-month1.md`):** he bends to pick up loot (when an item is picked up), pumps a fist when he gains a level, talks with his hands when a trader or quest giver opens, and when he has stood still out of a fight for 9–16 s he breathes and looks round (one of two). These don't take the bow off his back or put him in his combat stance, and they stop as he walks off (moving, a cheer plays on the upper body only).
- **The dodge roll (19 Nov 2026; the user: after a roll he looked like he was sliding; `SEG.roll` / `rise` and `cutRoll` in `src/render/meshy-hero.js`):** the roll clip used to play from its start (a short run-up) to the archer kneeling, stretched over 0.76 s, while the roll itself moves him for 0.42 s. So he glided upright for the first quarter second, and if he moved on straight after the roll he crouched and knelt for another half second while running along the ground. Now the roll plays from the dive to the bottom of the roll over the roll's movement (0.47 s, the client's catch-up included), then he rises to one knee (0.26 s) and stands. If the server says he's running again, the rise is dropped within 0.1 s and the run takes over. Measured (hip height while moving faster than 1 m/s after the roll): crouched for 0.5 s before, 0.14 s now (the roll's own last stretch). The code-built warrior (`hero.js`) had no get-up and is unchanged. `npm run perf`: frames at full speed the same as the old code back to back (town 1.98 → 1.83 ms, fighting 2.75 → 2.75 ms); the GPU-busy check failed for both that evening, the machine being busier.
- **Weapon on his back (18 Nov 2026; the user: put the weapon away when not fighting, take it up at once to shoot; `placeWeapon` / `sheatheTick` in `src/render/meshy-hero.js`):** 5 s after his last shot, skill, roll or hit, the archer reaches back over his shoulder (upper body only, so he can keep walking) while his bow or crossbow swings in an arc from his left hand onto his back (0.45 s). There it rides his upper spine, slung across his back over the quiver: a bow with its top over his left shoulder and its string against him, a crossbow with its prod up at the left shoulder. His next shot or skill swings it back into his hand in 0.16 s, under the draw, so the arrow isn't held back. Rolling, drinking and being hit don't take it out. While it's on his back he stands in his plain idle, not the aiming stance. New characters and anyone who logs in start with it on their back. The character window's figure always holds it in hand (`holdOut`). Cost: nothing measurable (about 4 µs per archer per frame either way).
- **Player warrior (Dark fantasy, Meshy, 26 Nov 2026):** `public/models/player_warrior.glb`, driven by `src/render/meshy-warrior.js` like the archer: 25 library clips (slashes, the hammer swing, the slam, the jump-slam, the spin, the shield push, the block, the shout, the taunt, the charge, hits, death, the everyday moments and the roll), the weapon in his right fist and the shield on his left hand from the item models, the shared armour sets fitted to his skeleton with his chest, hair and shins hidden under them. Since 28 Nov 2026 he has his own Meshy gear (a sword, a greatsword, a war maul, a shield, a helm, a cuirass, gauntlets and boots, the armour fitted and skinned to him like the archer's) and two-handed moves with both hands on the haft. Details in [warrior-paths.md](../warrior-paths.md) §5.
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
