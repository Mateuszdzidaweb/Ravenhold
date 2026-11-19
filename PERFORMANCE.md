# Ravenhold performance rules

Ravenhold is a browser game. It shares the player's machine with their browser tabs, their video call and their battery,
and a crashed GPU in Chrome takes WebGL down for every tab and can leave it switched off after a restart.
So the game has to stay light. **Every new feature is checked against the budgets below before it is called done.**
If a feature can't fit, we say so plainly and either make it cheaper, put it behind a setting, or don't ship it.

## Budgets

Measured with `npm run perf` (1440×900, real GPU, M4 Pro). Keep plenty of room: most players have weaker machines.

| What | Budget | Why |
|---|---|---|
| Heaviest frame drawn at full speed | **≤ 5 ms** | a 60 fps frame is 16.7 ms; this leaves room for a GPU 3× slower than the M4 Pro |
| GPU busy per frame while playing at 60 fps, average | ≤ 12 ms | how hard the graphics chip works: heat, fans, battery |
| Frame rate | capped at 60 (20 when the tab isn't focused) | 120 Hz screens would double the heat for no gain |
| JavaScript memory | ≤ 450 MB | |
| Whole test browser | ≤ 2.5 GB | the crash that disabled WebGL went past 20 GB |
| Memory over time | **flat**: geometries and textures don't keep climbing during play | a leak turns into fans and a crash after a few minutes |
| Draw calls | < 600 | |
| Shadow casters (sun) | new props cast shadows only if they're big | the sun shadow is still a fifth of the frame |
| Dynamic point lights | < 12 per zone, none added per effect | every light makes every shader bigger and slower |
| Textures | 1024 px max for props and items, 2048 only for heroes and big buildings | |
| Load to playable | < 4 s on broadband | |

## Today's numbers (13 Nov 2026)

| | GPU per frame (town) |
|---|---|
| Before the optimisation pass | 18.2 ms |
| After it | **10.2 ms** average: 5.6 ms on plain frames, 14.6 ms on frames that redraw the sun shadow |

`npm run perf` baseline after fitting the sun shadow to the view (archer, 13 Nov 2026):

| | Town | Out fighting |
|---|---|---|
| Frame at full speed (with shadow redraw) | 2.3 ms (2.8 ms) ✅ | 3.1 ms (3.8 ms) ✅ |
| GPU busy at 60 fps, average (slowest 5%) | 9.8 ms (11.2 ms) ✅ | 11.0 ms (18.0 ms) ✅ |
| JS memory / whole test browser | 263 MB / 2.2 GB ✅ | |
| Geometries / textures over a minute | 568 → 585 / 94 → 107 (no leak) ✅ | |

**Frostfang Glacier (14 Nov 2026; replaced the Blackwater Undercroft, whose darkness grade was removed again).** Built the first time someone goes in, behind the loading screen: one floor plane with a canvas texture (4 px/m, blurred once), rocks, ice shards and room furniture as instanced meshes in 40 m chunks, crystal glow as additive light pools, no new lights. Snow and mist are particle emitters on the shared pool. The sun casts shadows there (open sky), as outdoors. Frame at full speed inside (test machine, tough hero among the golems): gate 1.28, lake 1.37, grotto 1.68 (24 golems near), falls 1.56, the Colossus's hall 1.31, Frost Hall 1.55 ms; 1.40-1.85 with shadow redraw. Cheaper than the town (2-3 ms). `npm run perf` (town and fighting) passes: 3.27 / 3.46 ms (3.9 / 3.46 with shadows), GPU 10.3 / 10.3 ms, no leaks. Two earlier runs that day failed on noise while other browsers shared the GPU (one at 5.53 ms fighting, one at 13.45 ms GPU busy); neither scene goes near the glacier. **Meshy ice golem (same day):** 1.1 MB file, three 1024 px textures (like the bandit's), loaded at start with the other models. A/B with `npm run perf`: the test browser's memory was 3184 MB without the golem and 2975-3131 MB with it while a second test browser (903 MB) was open; alone, 2324-2470 MB with it (budget 2500). Frames at full speed pass (town 2.56-3.55, fighting 4.19-4.69 ms with shadows). GPU busy swung from 8.5 to 17 ms between runs and failed with and without the golem (the machine was busy), so it isn't from this change. `npm run perf`'s browser memory counts every Chrome for Testing on the machine, so close other test browsers before measuring. **Glacier cliffs and pines (same day):** the land became one height-mapped mesh (about 54,000 vertices, built in about 200 ms behind the loading screen from a distance transform), plus instanced rock crags, 765 frosted pines (about 310 triangles each; the ones down in the chasms cast no shadow; a first try with 1,347 was cut back) and 40 mist sheets. Frame at full speed inside: gate 1.29, lake 1.92, grotto 1.94, falls 1.79, the Colossus's hall 1.29, Frost Hall 1.64, far ledge 1.36 ms (within 0.1 ms of before). `npm run perf` passes: town 2.0 / fighting 2.45 ms with shadows, GPU 9.5 / 8.2 ms, browser 2296 MB, no leaks. **Second pass:** a per-pixel detail and glint shader on the land, 40 wind-blown flakes a second, six posed (never animated) frozen warriors, shatter bursts. Frames inside rose about 0.2 ms: gate 1.47, lake 1.68, grotto 2.14, falls 2.11, shrine 2.05, the Colossus's hall 1.51, Frost Hall 2.10 ms. `npm run perf` passes: town 2.4 / fighting 3.97 ms with shadows, GPU 11.8 / 10.2 ms, browser 1651 MB, no leaks. **Dark edge fringe fixed (same day):** dark objects against bright snow had a dotted, jagged dark rim. It came from SMAA running before the output pass, on linear high-range colour (switching off AO, bloom or sharpening didn't change it; switching off SMAA did). SMAA now runs after the output pass, on the final sRGB picture, and the sharpen filter is clamped to each pixel's neighbourhood so it can't make a rim darker than either side. Same number of passes, no cost change: `npm run perf` town 3.2 / fighting 2.69 ms with shadows, GPU 9.3 / 10.0 ms, browser 1708 MB. **Painted minimap (same day):** the world map's art, scaled once per zone to the minimap's 6 px/m and cached (painting takes about 10 ms per dungeon, done when the browser is idle); each minimap redraw (12 a second) is one drawImage plus the markers, about 0.02 ms. `npm run perf` passes: town 2.55-3.14 / fighting 3.41-3.48 ms with shadows, GPU 9.1-9.3 / 8.7-9.8 ms (one run read 14.9 ms fighting GPU; the next two passed).

**Brighter night (14 Nov 2026).** Only numbers changed (moon, sky light, exposure, three lines of the grade shader), plus the hero's lantern pool (removed 18 Nov 2026): one additive textured disc that follows the hero at night and is hidden by day. No lights were added or switched, so nothing recompiles.

**Treasure chests (14 Nov 2026, `shared/chests.js`, `src/render/chests.js`).** At most 16 in the wilds plus four per cave run. The list goes to a player only when it changes (an open or a respawn), not every tick. Each chest is a box and a lid sharing geometry and materials by kind; only chests on screen animate (a glint's opacity, the lid for half a second when opened), and the light inside is an additive textured plane plus, once opened, a small open tube with a short shader (its program is compiled at load with the town's, so the first chest doesn't stutter), with a few motes from the shared particle pool; it all goes out after about seven seconds. No real lights. The server checks a chest's guards only when someone tries to open it.

**Landing pages (14 Nov 2026, `src/ui/landing.js`).** Plain HTML and CSS over the game; the only 3D on them is the dashboard's live figure, the same small `preview.js` renderer the Character window uses (low-power, 240×330, stopped when you leave the page or enter the game). The painting is one WebP in two sizes (140 KB at 1×, 256 KB at 2×; the browser takes one) plus a 94 KB crop for the dashboard card. The drift, mist and 18 embers are CSS animations of transforms and opacity, and the frosted card is one backdrop blur; all of it stops when the page is hidden on entering the game. `npm run perf` drives these pages to log in as a guest.

**Closed hands (14 Nov 2026, `curlFingers` / `holdWeapon` in `src/render/meshy-hero.js`).** The archer's fingers are bent once per model at load (about 750 vertices, shared by every archer and the character window), and each frame one wrist is turned to keep the bow upright: a few quaternion multiplies, no allocations. `npm run perf` after, at night: frame at full speed 2.88 ms town / 2.71 ms fighting with the shadow redraw (baseline 2.8 / 3.8) — no measurable cost. The "GPU busy at 60 fps" line read 15 / 13 ms that night (budget 12); it's the unreliable number (see "Reading the numbers"), and night turns the bloom up.

**Frost skill rework (14 Nov 2026, `src/render/frost.js`).** Every new piece is one object: the dome is a single hemisphere with a 10-line shader; bursts, the trap's column and the ice on frozen creatures are instanced meshes on the two shared crystal shapes; the Blizzard's hail is one instanced mesh of 110 splinters recycled as they land (no spawning per frame). All of it is freed when it ends. `npm run perf` afterwards (by day, nothing else running): frame at full speed 2.69 ms town / 2.98 ms fighting with the shadow redraw, every budget PASS. The check doesn't cast skills, so a Blizzard's own cost wasn't timed; it is one more draw call plus the particles the old version already spawned.

**Sun shadow fit (13 Nov 2026).** The shadow used to cover a fixed 68 × 68 m square around the hero. The camera only shows about 30 × 24 m of it (40 × 30 m fully zoomed out). `fitSunShadow` in `src/main.js` now fits the shadow to the view every frame:
- the shadow redraw now costs about 0.6 ms, down from 1.4 ms
- the shadow map is 2048 px instead of 4096, and just as sharp, which saves 48 MB of graphics memory
- the town's slowest frames (GPU timer, 95th percentile) went from 21 ms to 11 ms

**Performance pass after the glacier and the Rift Stones (14 Nov 2026).** Measured on the test machine (1440×900, real GPU) with a CPU profile of the page while fighting in the wilds. The scene held about 8,600 objects, 4,500 of them skeleton bones, and most of the main thread's time went to bookkeeping, not drawing:
- **Positions of hidden models.** three.js works out every object's position each frame, hidden or not, and did it again for each pass that draws the scene (the scene, the AO normal pass). The ~140 creature models off screen in the wilds (4,100 objects) were updated every frame for nothing. Now every creature and player model sits in an `actors` group that skips hidden models, the scene skips hidden zones (the tavern, the dungeons while you're outside, the town while you're in one), and positions are worked out once a frame, just before drawing (`scene.matrixWorldAutoUpdate` off; `src/main.js`). Mouse picking only tries models on screen, since hidden ones keep their old positions.
- **The AO pass walked the whole scene twice a frame** (three's `GTAOPass` hides points and lines by remembering every object's visibility in a Map). The game already hands it its particles; anything else of the sort is now found by a walk every 60 frames (`src/render/post.js`).
- **A shader compiled about once a second in fights.** Every arrow made its own shaft, tip and glow and freed them when it landed; freeing the last material of a kind freed its shader too, so the next arrow compiled it again (~1.5 ms each, a small hitch). Arrows now share them, and a few far-away keeper meshes hold the shaders of the other short effects (`src/render/effects.js`, `frost.js`). Shader compiles while fighting: 17 in 15 s before, 4 in a minute after (each a first sight of something new).

Same scenes, old code and new code side by side (two rounds each; main thread = the whole frame's work on the CPU at 60 fps, frame at full speed with the shadow redraw):

| | Main thread, before → after | Frame at full speed, before → after |
|---|---|---|
| Wilds, fighting a big pack (~60 creatures on screen) | 5.3-5.7 → 3.6-3.9 ms | 3.8-4.1 → 2.9-3.0 ms |
| Wilds, another pack | 5.4-5.6 → 3.85-3.95 ms | 3.5 → 3.0-3.2 ms |
| Hollow Deep, fighting in the hub | 3.2-3.3 → 1.9-2.0 ms | 1.7-1.8 → 1.4-1.5 ms |
| Frostfang Glacier, fighting on the lake | 2.8-2.9 → 1.8-1.9 ms | 1.66-1.74 → 1.66 ms |

`npm run perf`, old / new code, two runs each: fighting 3.65-3.92 → 2.49-2.6 ms at full speed with the shadow redraw; town 1.99-3.38 → 1.92-2.62 ms; browser 1.6-2.4 GB → 1.4-1.6 GB; no leaks. "GPU busy at 60 fps" read 10.5-15.8 ms on both (budget 12): the unreliable number, see below. The server isn't a concern: with 20 players (6 in dungeon copies, 1,620 creatures) a tick takes 1.6 ms on average (2.2 ms at the 95th percentile) of its 50 ms, and building the snapshots 0.8 ms. What's left in a big wilds fight is mostly drawing the creatures themselves (about 900,000 triangles with their shadows for ~60 Meshy models, about 1 ms) and three.js's animation of their skeletons (about 0.3 ms).

**Townsfolk (14 Nov 2026, `src/render/townsfolk.js`).** Nine people walking about the town, client-side only (no network or server cost). Off screen they only move along their path (0.005 ms a frame for all nine); on screen they animate like any creature, in a group that skips hidden ones when positions are worked out. Tried first with the game's code-built figures as stand-ins: **too heavy**. Each is about 35 parts, so the town went from ~575 to 780-915 draw calls (budget 600) and the frame at full speed from 1.9 to 2.1-2.4 ms with 3-6 of them on screen (their shadows made little difference). So they walk only as Meshy models. **With the Meshy models** (about 10,400 triangles, one material each), three rounds with and without them in the market, 5-6 on screen: main thread +0.12-0.2 ms, frame at full speed +0.14-0.19 ms (+0.10-0.13 with the shadow redraw), +15-18 draw calls, +155,000-186,000 triangles. `npm run perf` after: all PASS (town 2.61 / fighting 2.88 ms with shadows, GPU busy 11.95 / 9.53 ms, browser 1604 MB, no leaks), loaded in 3.2 s.

**Quest givers and vendors as Meshy figures (14 Nov 2026).** Nine skinned figures (about 12,000 triangles each, one material) in place of code-built ones. Three things found while measuring:
- Skinned figures never cull themselves (`frustumCulled` off), so at first all nine were drawn every frame wherever you were in the town zone (the wilds included). They're now hidden off screen, like the creatures; 2-4 are drawn at the gate.
- Twelve new figures (these and the townsfolk) at 1024 px took 192 MB of graphics memory, and the test browser once read 2,590 MB (budget 2,500). They're 512 px now (48 MB); up close they look the same.
- Each figure's textures went to the graphics card the first time it came on screen: a small hitch each, and `npm run perf` read it as texture growth (31-40, budget 20). They're sent at load now.
With them, measured in place (two rounds): at the gate with Oswin, Hale, Fenn and Tamsin on screen, +0.04-0.06 ms main thread, +0.16-0.2 ms frame at full speed, +20 draw calls; at the market with Mira, nothing measurable. `npm run perf` afterwards: two of three runs clean (town 2.63-3.17, fighting 2.77-3.21 ms with shadows, browser 1.57-1.76 GB, no leaks); the third had a 6.8 ms town frame, and two earlier runs a 6 ms fighting frame. Those spikes came in either scene at random, while a Chrome on the same machine had the game open on the dev server (its page was reloading with each change), and never showed in the in-page timing of the same route.

**Painted loading screens (15 Nov 2026).** Five WebP paintings (1.4 MB together), fetched a few seconds after the game starts and kept by the browser; one `<img>`, shown only while the loading screen is (display: none otherwise), so nothing in play changes. The drift is a CSS transform, so it keeps moving while a dungeon is built on the main thread. `npm run perf` after: all PASS (town 3.64 / fighting 2.81 ms with shadows, GPU busy 5.3 / 5.6 ms, browser 1689 MB, no leaks).

**Potions, way out, more glacier creatures (15 Nov 2026).** Potions restoring over time are a few lines of the server's player tick; the bars' light band is one more element each, moved only when the numbers change. The way-out portal is one more town-portal view (shared shapes and shader, a gold material). The glacier's creatures went from 49 to 93: players are sent only creatures within 34-40 m, so on the Frozen Lake about 12 are on screen at once; frame at full speed there 1.67-1.84 ms (1.53-1.66 before), +0.15 ms. Server: a glacier copy holds 44 more creatures (a tick with 20 players and 6 copies was 1.6 ms of 50). `npm run perf` after: all PASS (town 2.15 / fighting 2.84 ms with shadows, GPU busy 7.6 / 9.4 ms, browser 1601 MB, no leaks).

**Potion bars and bottles (15 Nov 2026).** The potions' light band and the potion buttons' drain bars are plain elements, moved only when the numbers change; the growing edge's glow and the drink flash animate opacity only, and only while a potion is working (the old band pulsed all the time). The painted bottles are six 128 px images, 48 KB in all. Nothing per frame in 3D. `npm run perf`, old / new, alternating: new 3.6 / 3.78 and 3.62 / 3.7 ms (town / fighting, with the shadow redraw), all passing; old 2.76-3.68 ms, with two runs over budget (7.71 and 7.69 ms) while the machine was busy. The same noise hit one new run (6.63 ms) before them.

**The map editor's 3D view (16 Nov 2026).** It's a separate page (`/editor`, dev servers only), so it adds nothing to the game. In the game, `buildWorld` now remembers its starting random seeds (and lists the splat texture it makes): one variable each, and the town's instance fingerprint is identical before and after. `npm run perf` after: town 2.87 / fighting 2.44 ms with the shadow redraw, GPU busy 8.5 / 9.0 ms, browser 1877 MB, all passing. In the editor, the 3D view draws only on a change (no frames while idle or hidden), rebuilds the town in about 0.9 s after an edit, and frees each build (texture count steady over six rebuilds).

**Graphics presets: the laptop's fans (16 Nov 2026).** The user's fans spun up after 15 minutes of play. Measured in a Retina-sized window (1512 × 982 at 2×, as a 14-inch MacBook Pro; our usual tests run at 1×, a third of the pixels):
- **Before:** in town the game kept the M4 Pro's GPU at 57% busy (11% with nothing running) and the browser's processes at about 41% CPU; in a wilds fight (60 creatures on screen) 66-68% and 55-65%. The main thread was about 27% busy in the fight (4.8 ms a frame: 3.1 ms of updates, 1.75 ms preparing ~340 draw calls and 2 million triangles), spread thin: no single hot spot.
- **Where the frame goes:** on the M4 Pro the frame is mostly the CPU's work of submitting draws, so a lower resolution barely changed it; on a slower GPU the pixels count for more. Ambient occlusion was the biggest piece (~1 ms: it draws the whole scene a second time), edge smoothing ~0.6 ms, bloom ~0.1 ms.
- **The fix: three presets** (`docs/design/ui.md`): High (as before), Balanced (default), Battery saver.
- **Results** (GPU busy / browser CPU):

  | Situation | High | Balanced | Battery saver |
  |---|---|---|---|
  | Town, standing still | 60 fps, 48% / 40% | 30 fps, 44% / 28% | 30 fps, 41% / 28% |
  | Wilds fight | 60 fps, 68% / 55% | 60 fps, 48% / 51% | 30 fps, 47% / 37% |

  Balanced takes about a third off the game's GPU load in a fight (above the 11% idle) and about a third of the browser's CPU when calm, and looks the same as High. Battery saver halves the frames.
- **Reading the GPU numbers:** Apple's GPU slows its clock when it has less to do, so "% busy" understates the saving; power isn't readable without admin rights.
- `npm run perf` (Balanced, the default) passes every budget: town 2.27 / fighting 2.72 ms with the shadow redraw, browser 1723 MB, no leaks. The town scene ran at 30 fps (calm).
- **The local server:** while nobody is connected, it no longer builds and encodes a snapshot of all ~700 creatures 20 times a second for no one (idle CPU 12% -> 10%; the rest is its tick, timers and the dev server). With players connected, nothing changed.

**The fans again: a big monitor and the background (19 Nov 2026).** The user's fans spun up after a short play. Measured with a Retina-scale test browser (2×) on the M4 Pro, the game in Balanced:
- **My own test browser was half of it.** A test browser left on the game page after testing kept the GPU at 45% busy (16% with it on a blank page) the whole time the user played, and two test servers ran beside theirs. Test browsers and servers are now closed when the testing is done.
- **The screen effects ignored the window's size after loading.** The composer (`src/render/post.js`) took the renderer's pixel ratio once, when it was made. A window made bigger after loading (maximised, or full screen on the user's 6K monitor, 3360 × 1890 at 2×) kept its canvas capped by the preset (1977 × 1112) but drew every pass at the old ratio of the new size: 4200 × 2362 buffers, 4.5 times the pixels. A frame at full speed took 16.1 ms instead of 5.6 ms, and the GPU sat at 100% busy in a fight (54% after the fix). The same bug meant that changing the preset during play didn't change the passes' resolution until a reload. `setSize` now passes the ratio on, and a window moved to a screen of another scale is caught too (`fitView` in `src/main.js`).
- **The window not in focus** (another app in front, the game on a second screen) drew 20 frames a second for as long as it was left: about half the CPU of playing. It drops to 10 after 3 s now: the test browser's CPU went from 24% to 15%.
- **Calm (Balanced's 30 frames a second)** never came while any creature stood within 20 m, so standing at the town gate beside a grazing pack ran at 60. Only creatures that are fighting (`fg`) count now: there it went from 60 to 33 fps, and the test browser's CPU from 39% to 27%.
- **Not the cause:** the local server (about 6% of one core; its main thread is idle 96% of the time), the pixel count on the laptop's own screen (the same frame time at 1× and 1.25×: the frame there is mostly the CPU's work of sending about 240 draw calls) and the sound.
- `npm run perf`, old code / new code on fresh test servers side by side (two rounds each; with the shadow redraw): town 1.84-1.85 / 1.89-2.02 ms, fighting 2.62-2.77 / 2.71-2.88 ms, all within budget. The check's window never changes size, so it can't see the main fix; its numbers show nothing else changed.

**Loot on the ground no longer leaks (19 Nov 2026).** Every gold pile made five new coin geometries, every potion a sphere and a material, the stand-in shapes (necklace, belt, shield, a weapon whose model hadn't loaded) and every Unique or Legendary beam their own geometry and material, and nothing was freed when the loot was picked up or vanished, so the GPU's geometry count rose with every kill until the page was reloaded (the perf check's geometry growth went over after weapons got stronger and the archer killed more in its minute). Now every shape and material loot is drawn with is made once in `src/game/loot.js` (`LG`, `POTM`, `BEAMM`, with the coins, quest items, stones and rings that already were) and shared; a drop only makes small `Mesh` objects that point at them, so there's nothing to free. The Blender models were already clones sharing theirs. The labels' per-frame update also stopped making a new vector for each piece of loot each frame, and sets `display` only when it changes.
- **Measured:** the same test (kill everything round four spots three times, about 120 piles on the ground) ended at 563 GPU geometries on the old code and 487 on the new. `npm run perf`: geometry growth after warm-up 41 → 32, textures 28 → 17, every budget passed (town 1.89 ms, fighting 2.95 ms a frame at full speed).

**The archer's look, premium armour and new moments (19 Nov 2026).** All in his own materials and a few new clips: a bump from the colour texture (three lookups per pixel of him, and one texture fewer: the blank normal maps are dropped), a colour curve, and on worn pieces the rarity and item-level shader (a colour test, metal and roughness, emissive glow and a sweeping band; one program for all pieces); a Legendary hero adds one ember emitter in the shared particle pool (its additive ground disc was removed the same day). Measured at 1440×900, old and new code back to back, an archer in Legendary gear, a frame at full speed with the shadow redraw: 2.22 / 2.25 → 2.18 / 2.22 ms at the normal zoom, 2.31 / 2.31 → 2.30 / 2.31 zoomed right in: no difference. `npm run perf`: town 1.85 ms, fighting 2.81 ms, every budget passed. The model file grew by 0.3 MB (five clips; 1.96 MB), loaded once with the game.

**Bows by rarity (19 Nov 2026).** The held bow's own material copies with a few shader lines (a colour test, metal and roughness, edge glow, a running band, veins), a gem and two ribbons from shared shapes, a brighter string colour, and for a Legendary one emitter in the shared particle pool; only the bow's pixels pay. `npm run perf` (its archer carries a Normal bow, so none of this runs there): frames at full speed 1.94 ms in town and 2.90 fighting, as before; the GPU-busy check read 14.4 ms fighting (budget 12) with Spotify and a Spotlight indexer each at about 90% of a core: the same check failed for the old code that evening too, and it reads high when the machine is busy.

**Combat feel (19 Nov 2026; `src/game/combat-feel.js`).** Stuck arrows are one instanced mesh (34 triangles each, at most 64, one draw call, no shadow); each frame a matrix multiply per arrow on screen and no allocations. Blood is one instanced mesh of at most 48 flat quads with a lit material (so it darkens at night), a 256 px texture drawn once, no depth write, and kept out of the ambient-occlusion pass. A kill adds 34 blood drops and a landing piece of loot 4 dust specks to the shared particle pool. Measured directly, with every splatter and arrow on screen at once, at night in town among the torches, in a 2× test browser: 0.13 ms a frame at full speed. `npm run perf`, old and new code back to back: frame at full speed town 1.70 → 1.58 ms (1.87 → 1.75 with the shadow redraw), fighting 2.49 → 2.33 ms (2.90 → 2.75); 137 shader programs in town (130 before), compiled while loading. The GPU-busy check failed for both (fighting 15.4 old / 15.7 new, budget 12; the old code read 10.9 an hour earlier), and so did texture growth over the minute (28 old / 22 new, budget 20; it depends on what drops in that minute).

**Lightning skills (19 Nov 2026; `src/render/lightning.js`).** Every bolt on screen is one mesh of camera-facing ribbons (at most 72 bolts, 2,048 segments, one draw call, buffers rewritten only as far as they're used); ground light and Conductive Mark's runes are an instanced mesh each; a Storm Rod or a Ball Lightning is a few small meshes sharing shapes and materials made once (with shader keepers, so nothing compiles in a fight). The per-frame crackles reuse their option sets and points: no allocations each frame. Measured with far more than play ever shows (all 72 bolts at once, sky strikes included, plus a rod and an orb, in a 2× test browser): drawing it 0.013 ms a frame at full speed; updating it 0.04 ms a frame (0.08 ms when every bolt re-forms on the same frame). `npm run perf` (its archer has no Lightning skills: this shows the always-there meshes cost nothing), old and new code back to back: town 1.74 → 1.64 ms (1.99 → 1.83 with the shadow redraw), fighting 2.27 → 2.31 ms (2.79 → 2.83), every budget passed; 150 shader programs in town (137 before), compiled while loading. The archer's model grew by 0.11 MB (three clips; 2.02 MB).

**Map files and the map editor (15 Nov 2026).** The town's lists moved into `shared/maps/town.json`, imported once at load: the same data (the exported lists and walkable grids dumped before and after are identical), so nothing in the frame changed. The editor is a separate page (`/editor`, dev servers only) and adds nothing to the game; the game gained only a `?tp=` check when it joins. A/B with `npm run perf`, two test servers side by side (old ce099d2 / new), alternating: town 2.14 / 2.02 and 2.9 / 2.51 ms, fighting 2.91 / 2.67 and 3.26 / 3.03 ms (with the shadow redraw), browser 1.6-1.9 GB on both, no leaks on the new code (one texture-growth FAIL on the old). GPU busy read 10.3-16.2 ms on both and failed on both (the noisy measure). The editor's own counter estimates draw calls in the busiest spot (fitted to measurements at 18 spots, mean error ~28 calls), the creatures on one screen and the lamp lights (each lamp light is a real PointLight; new lamps start without one).

**Roads as polylines (map editor phase 2, 15 Nov 2026).** Roads are walked segment by segment once, when the town is built or the maps are painted; nothing per frame. The ground masks, world-map art, flat minimap and all 56,161 instanced trees, bushes and grass tufts came out byte-identical to the old code with the converted map. A/B with `npm run perf` (old phase-1 commit / new), alternating: town 1.95 / 2.5 and 2.66 / 1.98 ms, fighting 2.53 / 2.63 and 2.98 / 3.12 ms (with the shadow redraw), GPU busy 8.3-10.5 ms on both, all passing. One new run read texture growth 32 (budget 20). A rerun read 1, the ground is identical, and the old code has failed this check before; a third new run read fighting 4.51 ms with a busier scene (5,446 objects), under the 5 ms budget.

**Dungeons from the map file (map editor phase 3, 15 Nov 2026).** The dungeons' data loads once with the game; the 3D builders run once per dungeon as before. With the Hollow Deep and the glacier read from `shared/maps/dungeons.json`, their builders (seeded) made byte-identical meshes, instances and textures, so a frame inside costs what it did. Per frame the game now looks up a dungeon's theme instead of comparing its name, which costs nothing measurable. A/B with `npm run perf` (old phase-2 commit / new), four rounds each, alternating:
- town: old 2.02-2.77 ms, new 2.53-2.89 ms (with the shadow redraw)
- fighting: old 2.4-2.82 ms, new 2.61-3.12 ms, except one new run at 5.6 ms. During that run GPU busy read 22 ms; the other seven runs read 11.8-15.9 ms, and the three new runs after it read 2.61-2.9 ms. It was the machine, not the code.
- browser memory 1.7-2.0 GB, no leaks on the new code; one old run failed texture growth
A new dungeon costs like the old ones in proportion to its size and creatures: the editor's counter shows the most creatures on one screen (the glacier's busiest view has about 17-24, the Hollow Deep's 27) and its size in m² (the 3D land is built from the bounds behind the loading screen, about 1-2 s for the existing two).

**Skill Tree window (15 Nov 2026).** Plain HTML and CSS, built when the tab is shown or something changes (a pick, a rank, a click), not every frame; the lines are one small SVG measured from the boxes after each build. Nothing while it's closed. `npm run perf` that night swung between runs in both scenes (one of town or fighting at about 6 ms full speed in three runs of four, the other normal), while two Chrome renderers, another desktop app and `top` were using the machine; this change can't touch drawing (the window isn't open in the check).

**Reading the numbers.** At 60 fps the Mac's graphics chip slows its clock to save power, so the GPU timer's "busy" time stretches. It tells you about heat, but it can't show what a frame costs; frames with less work can even read slower. To compare changes, use **frame at full speed**: frames drawn back to back, so the chip runs flat out.

Where the time goes at 1440×900:

| Pass | Cost |
|---|---|
| Sun shadow redraw | about 0.6 ms at full speed after the fit (was 1.4 ms); done every other frame |
| Ambient occlusion | about 4.6 ms at full size, now drawn at half size |
| Old bloom (UnrealBloomPass) | about 6 ms; replaced by `BloomLite` |

`assets/perf/history.csv` keeps every `npm run perf` result, so a slowdown can be traced to the change that caused it.

## How to check a feature

1. Start the game server (`npm run dev`) and run `npm run perf` **before** the change. Note the numbers.
2. Build the feature.
3. Run `npm run perf` again (add `-- --class warrior` for warrior features). It prints PASS or FAIL for each budget.
4. Compare. Anything that adds **more than about 0.3 ms to the frame at full speed** (about a tenth of today's frame), or makes geometries, textures or memory keep growing, gets reported to the user with the numbers, before the work is called done.
5. If it's over budget: make it cheaper (see the rules below). If it still can't fit, tell the user it's too heavy for a browser game and suggest a lighter version or dropping it.

For effects that only show during combat (skills, hits), also fire them repeatedly for a minute in the test browser and check that the geometry and texture counts come back down afterwards.

**Never test in the player's own Chrome.** `npm run perf` uses a separate "Chrome for Testing" with its own profile, and kills it if it uses more than 4 GB.

## Rules for writing fast code

**Canvas and textures**
- Never set a canvas `filter` (blur etc.) and then draw many shapes: Chrome reruns the filter on the GPU for every shape. That's what crashed the GPU on load. Draw everything sharp, then blur the finished canvas once.
- Canvases that are read back with `getImageData` are created with `{ willReadFrequently: true }`.
- Generate procedural textures once and reuse them; never per frame.

**Geometry, materials and memory**
- Share geometry and materials between copies (one `BoxGeometry` for every crate). Mark shared ones `userData.sharedGeo = true` so effect clean-up leaves them alone.
- Many copies of the same thing → `InstancedMesh`.
- Anything temporary (arrows, glows, decals, shards) must be freed when it ends: `fx.free(obj)` in `src/render/effects.js` disposes its geometry and materials. Check the counts don't climb.
- Don't allocate in the frame loop (`new Vector3()`, arrays, closures per frame). Reuse scratch objects.
- Keep models light: use Meshy's lower polycounts for small props, and shrink textures to the sizes above.
- Worn pieces (armour, hoods) are small on screen and skinned every frame: thin them (Decimate) and use 512 px textures. `tools/blender_archer_armour.py` does this; 1024 px archer armour was costing about 100 MB of graphics memory per set.

**Lighting and shadows**
- No new real lights for effects. Fake glow with emissive materials, sprites or the bloom.
- Small props don't cast shadows (`castShadow = false`). Shadows are for characters, big buildings and trees.
- Don't add another shadow-casting light.
- The sun's shadow box follows the camera's view (`fitSunShadow`). If the camera changes (new zoom limits, angle, field of view), check that shadows still reach the screen edges.

**Post-processing**
- Full-screen passes run at half or quarter size where possible (AO is half, bloom is quarter).
- Each new full-screen pass costs about 1–3 ms at 1440×900. It needs a real reason.

**Shaders**
- New material types mean new shader compiles (hitches on first use). Reuse existing materials and add uniforms rather than making new material kinds.
- Warm new shaders up at load (`renderer.compile`) so the first use doesn't stutter.

**Game loop**
- Things far from the camera update less often or not at all.
- UI updates only when something changed, not every frame.

**Server and network**
- The server sends each player only the creatures within 34 m (`NEAR` in `server.js`; they stay until 40 m away, so they don't flicker at the edge). Sending every creature to every player 20 times a second was ~215 KB/s per player. With 127 creatures it's now 7–100 KB/s depending on the area, and far-off enemies are never created on the player's machine (half the scene objects in town).
- A creature's kind, name and zone are sent only the first time a player sees it (and in full now and then): about half the bytes. With 274 creatures, the busiest areas send 104–168 KB/s per player, still below the 215 KB/s that 89 creatures cost before nearby-only sending.
- Server work grows in a straight line with the number of creatures (13 Nov 2026):
  - `separate()` uses a 0.75 m grid instead of comparing every pair.
  - Creatures look for players in one list built per tick.
  - One tick takes 0.18 ms with 274 creatures (0.46 ms with 127 before these fixes), against 50 ms per tick.
- On the player's machine each creature on screen costs about 0.02 ms, mostly its skinned model (its shadow is nearly free).
  - The wolf, dire wolf and bandit models were thinned to about half their triangles (`npm run lod`, `tools/blender_lod.py`); each wolf on screen went from 0.027 to 0.018 ms.
  - The bear is left as it was: thinned, its fur showed patches.
  - The originals are kept in `assets/raw/_lod_backup/`. **After rebuilding a creature, delete its backup and run `npm run lod` again**, or the old model comes back.
- With 403 creatures, the busiest spot found (35 on screen, Southern Copse) draws a frame in 4.6 ms at full speed, close to the 5 ms budget. This is about as many as should share the screen; more creatures should go into new areas, not denser ones.
- **Bigger packs (14 Nov 2026), 403 → 687 creatures in the wilds, 152 → 245 in the cave.** Measured at the five most crowded spots (GPU test browser, by day, the player fighting; frame with the shadow redraw, plus the creatures' animation update):
  - before: 27–35 on screen, 2.56–3.14 ms + 0.14–0.21 ms animation
  - after: 50–71 on screen, 3.41–4.35 ms + 0.26–0.39 ms animation (worst: 71 on screen north of the Copse, 4.35 + 0.39 ms against the 5 ms budget)
  - the cave's busiest chambers: 1.53–1.75 ms (was 1.46–1.63)
  - a server tick with three players fighting in the busiest spots: 0.51 ms (of 50)
  - **the network:** one player at the busiest spot now receives about 280 KB/s (176 creatures within 34 m), up from 104–168 KB/s. Fine on a local network; for a public server, sending creatures beyond ~20 m ten times a second instead of twenty would roughly halve it.
  - `npm run perf`: town 3.63 ms, fighting 3.28 ms, all frame and memory budgets pass; the texture count grew by 25 over the minute (budget 20; 21 the run before, 9–17 earlier). More kills drop more kinds of loot, whose models load once and stay cached, which is the likely cause; not yet confirmed.
  - This is about the limit for one screen: the next step up should go into new areas or come with a lighter creature (fewer bones, half-rate animation far from the player).

**Dungeons**
- The cave is built once, the first time someone goes in. It's cheap: one instanced mesh for the walls, one textured plane for the floor, six lights of its own since 19 Nov 2026 (below), and no sun shadow inside (`sun.castShadow` is off in the cave; the shader recompile this causes is hidden by the loading screen). A frame inside costs about 1.4 ms with 7 monsters on screen. The bigger cave (12 chambers, 51 monsters, ~1,700 rocks, crystals and bones in 6 draw calls) costs the same; building it the first time is hidden by the loading screen. Six players in their own copies (312 extra creatures) keep a server tick at 0.5 ms.
- The biggest cave so far (19 chambers, 96 monsters, ~3,200 instances in ~36 instanced meshes) costs 1.3–1.5 ms a frame in every chamber (lake 1.54, mine 1.46, shrine 1.46, forge 1.43, grotto 1.43, throne 1.34; budget 5 ms). Going in takes about 1.8 s behind the loading screen.
  - Boulders are split into 40 m chunks, so the ones off screen aren't drawn.
  - Light on the floor is one additive mesh of quads that flicker in a shader, never real lights. Since 19 Nov 2026 it has real lights too: see "The Hollow Deep's new look" below.
- **The Hollow Deep's new look (19 Nov 2026; the user: the first dungeon "too boring"; `src/render/dungeons/cave-interior.js`).** Six point lights without shadows (the zone's own lighting, within the "< 12 per zone" budget; none per effect) that follow the torches, braziers, crystals, mushrooms and ceiling shafts nearest the hero (`caveLights`: about 70 sources, picked each frame without allocating; a light stays on its source while it's among the nearest and fades against the first one left out, so nothing pops). The cave's flat ambient went from 2.0 to 2.6 from above but darker in colour (`src/game/lighting.js`). The floor shows the wilds' photographed dirt-and-gravel scan with its normal map under the cave's layout canvas (now 6 px/m, with blood, soot, bone dust and the shrine's rune painted in at build); walls, stalagmites, pebbles and cut stone show their rock scan projected from three sides. Both scans are the texture objects the wilds already load (passed in as `out.tex`): no new downloads and no new texture memory. Three additive cones (one merged mesh) for the ceiling shafts, dust in them (the `motes` emitter's new `r`), embers over the forge and braziers, and the cart, anvils, barrels, crates and carcasses the game already loads.
  - **The cost was mostly the lights:** turning them off took 0.23–0.34 ms back. Floor and rock in Lambert (matte: no specular per light) instead of the standard material roughly halved that.
  - **Measured** at the perf check's 1440×900, old and new code back to back, a frame at full speed in each chamber: mouth 1.07 → 1.03, den 1.19 → 1.30, shrine 1.18 → 1.42–1.53, hall 1.27 → 1.53, gallery 1.24 → 1.33, mine 1.18 → 1.38–1.42, lake 1.24 → 1.43, grotto 1.20 → 1.27, forge 1.18 → 1.35, catacomb 1.21 → 1.30, throne 1.13 → 1.25 ms: about 0.15 ms more on average, at most about 0.3 ms (shrine, hall), every chamber still below the town's 1.8–2 ms. 43 draw calls (42 before), 189,000 triangles (152,000), 226 shader programs (216). `npm run perf` (town and wilds): town 1.97 ms, fighting 3.13 ms, every budget passed.
  - **Lighter if needed:** `CAVE_LIGHTS` 6 → 4 takes back about a third of the extra; the textures and props alone cost under 0.1 ms.
  - **Tried and left out:** mist over the lake and grotto (the particle sprites read as square blotches in the dark), and the standard material on rock (twice the light cost).
- **Frostfang Glacier's new look (19 Nov 2026; the user: improve the frost dungeon too; `src/render/dungeons/glacier-interior.js`, `src/game/lighting.js`, `ICE_SUN` in `src/main.js`).** Mostly numbers and shader lines on what was already drawn: a low warm sun on the far side (2.5, was a cold 1.9 behind the camera, where its shadows hid behind what cast them), a dimmer blue sky light (0.5, was 0.85) and environment (0.2, was 0.35), so the shadows that were always drawn now show; wind ripples and grain in the snow from a 256 px normal map made at build (two lookups in the land's shader, snow only); the wilds' rock scan projected from three sides on the cliffs (only where the land is rock) and on the boulders and crags (their snow left white); ice dark at the foot and bright at the tips with a pale rim (a few shader lines). New: the camp at the Ice Gate (five of the game's props, a fire emitter, one real light: the only one in the glacier), the crystals' floor glows halved, the frozen falls glowing less.
  - **Measured** at 1440×900, old and new code back to back, a frame at full speed with the shadow redraw: Ice Gate 1.35 → 1.58 (the camp), pass 1.81 → 1.83, shrine 1.86 → 1.87, grotto 1.99 → 2.11, geode 1.72 → 1.84, deep grotto 1.87 → 1.90, Frost Hall 1.75 → 1.85, west ledge 1.73 → 1.84, falls 1.95 → 1.96, the Colossus's hall 1.39 → 1.43, lake 1.58 → 1.58 ms: about 0.07 ms more on average, 0.23 at most (the camp). 64 draw calls (62), 405,000 triangles (398,000), 238 shader programs (220). `npm run perf`: town 2.02 ms, fighting 2.86 ms, every budget passed.
  - With monsters in the tunnels too (152 in all) a frame in a tunnel fight costs 1.46–1.63 ms. Six players in their own copies (912 cave creatures, all fighting) put a server tick at 1.26 ms (of 50 ms).
  - Scaling open-world creatures to the player (an idle one looks for the nearest player once a second) leaves the server tick where it was: 0.27 ms with three players in the wilds.
  - The creatures' fight motion (crouch, lunge, flinch, laid over the clips) adds nothing measurable: the whole animation update for 16 creatures in a fight is 0.1 ms, and the motion itself is a few sines per creature.
  - The dungeon loading screen costs nothing while hidden (`display: none`). Its art is about 5 KB of SVG, built once per version, and it animates only `transform` and `opacity`, so the embers, torches and progress bar keep moving while the cave is built on the main thread. The cave build now waits until the screen has painted.
  - Sound runs on the browser's audio thread. About 90 short recorded effects (Ogg, 0.2–1 s) are fetched and decoded once after the first click, about 8 MB decoded. Ambience and music (8 files, 3 MB of the 3.6 MB download) aren't decoded into memory: they stream from `<audio>` elements through the mixer, and one that has faded out is paused. Playing an effect is a buffer source, a gain and a panner, freed when it ends. Each sound has a minimum gap and at most 4 copies, with 28 voices in all. Levels change 4 times a second, and audio is suspended while the tab is hidden.
  - The day/night cycle only changes numbers each frame: light colours and strengths, fog, exposure and the grade. Lights and shadows are never switched on or off, so nothing recompiles; shader programs stayed at 77 through a whole day. Frame cost is the same at noon, dusk and midnight (town 2.04–2.09 ms, wilds 3.12 ms). The sun moves in small steps (every ~2 s of play), so shadow edges don't crawl.
  - Town portals share one geometry and one material per part (the swirl is a shader on a single quad, no lights, no textures). An open portal on the town square measured +0.05 ms a frame, within noise.
  - Transparent overlays (light pools, water) must go in `scene.userData.noAO`: the ambient occlusion pass otherwise treats them as solid and darkens everything under them.
- Every run brings brand-new creatures, so creature views must free what they made when they're removed (`dispose()` in `modelCharacter`, `removeView` in `src/main.js`). Before this fix each run leaked 18 geometries and 7 textures. Four runs in and out now return to the same counts.

## Known costs to watch

- The **sun shadow** is still about a fifth of a frame. Each tree draws about 12,000 leaf triangles into it, and each code-built character about 40 small parts.
- The **grass** is the largest share of triangles.
- **Night** turns the bloom up; check night scenes as well as day.

**Glacier objectives, milestone 1 (14 Nov 2026).** Three braziers (a few small meshes each, fire from the shared particle pool at 34 a second when lit, one additive glow disc and halo each) and the Ice Wall (one instanced mesh of blocks and one of spikes per barrier); no lights. Server: one copy of the glacier's walkable grid per run (a Uint8Array of about 127,000 cells), dropped when the copy ends. Nothing new is drawn outside the glacier. `npm run perf` before (same day, 16:05-16:07): town 2.55-3.14 / fighting 3.41-3.48 ms with shadows, GPU 9.1-9.3 / 8.7-9.8 ms. After (16:46, machine quiet): town 3.33 / fighting 3.71 ms, GPU 11.6 / 11.1 ms, browser 2457 MB, all passing. Three runs in between failed while the machine was busy (load average up to 16, other apps using the CPU): treat single runs taken under load as noise.

**Glacier milestone 2 (14 Nov 2026): guardians, runes, the seal.** Three tinted existing models, three small crystal-pillar groups, a shield bubble (one shared geometry and material), the seal (two instanced meshes per barrier plus six rune stones); no lights. Server: three guardians' scripts tick only while they fight. A/B with `npm run perf` against two test servers side by side (milestone 1 and milestone 2 code, same clock, alternating): town 4.2 / 2.2 vs 3.88 / 3.65 ms, fighting 2.19 / 4.18 vs 3.69 / 3.85 ms with shadows, GPU 9.7-11.4 vs 9.3-10.6 ms: no difference beyond noise, all within budget. Note for measuring: `npm run perf`'s town scene changes with the server's time of day (the dev `time` command moves it for everyone on that server; 2,900-6,400 objects), so compare servers with the same clock, and run A/B pairs when single runs disagree.

**Glacier milestone 3 (14 Nov 2026): the Colossus's fight.** Four more burning braziers in his hall (fire on the shared particle pool, one glow disc and halo each), an ice shell while he's armoured (one shared mesh), falling icicles (a cone each, only while they fall), the whiteout (one full-screen CSS gradient layer, shown 8 s at a time; the snow emitters triple meanwhile). Frame at full speed mid-fight in his hall with seven creatures: 2.07 ms (2.11 with shadows), like the busiest grotto fights. `npm run perf` (nothing new outside the glacier): town 1.88 / fighting 2.45 ms with shadows, GPU 10.3 / 10.4 ms, browser 2264 MB, all passing.

**Glacier milestone 4 (14 Nov 2026): Rime Casters, Pale Cultists.** Enemies stay at 49 (50 before). An ice shard is one small mesh while it flies (one shared shape), the server moves it (a list ticked only while shards fly). The casters and cultists are the bandit model in two flat looks (no textures). `npm run perf` before 1.88 / 2.45 ms (town / fighting, with shadows), after 2.5 / 2.22 ms, GPU 8.8 / 8.3 ms, browser 1644 MB, all passing; nothing new is drawn outside the glacier.

**Glacier milestone 5 (14 Nov 2026): checkpoints, quest, rewards.** Nothing new is drawn (a quest target and messages); the server keeps a dungeon copy through a death instead of ending it. `npm run perf`: frames 2.5-4.3 ms with shadows, all passing; the town's GPU-busy reading swung 9.0-13.3 ms between runs of the same code (an A/B against milestone 4 on a second server: 9.7 / 10.3 ms old, 13.3 / 9.0 ms new), as it has all day on a busy machine; treat single readings near the 12 ms line as noise.

**Rift Stones (14 Nov 2026).** Per stone: one mesh (the Meshy shape, 4,000 triangles, 111 KB file loaded once with the other props), five small shards (one shared shape and material), two flat ground planes (shared shapes), no lights; at most four in the wilds and two in a dungeon run; motes come from the shared particle pool at about 6-12 a second, only while the stone is on screen. Measured with one on screen in the wilds (test browser, M4 Pro): frame at full speed 3.65 ms with it, 3.61 without (+0.04 ms; +0.04 to +0.11 ms with the shadow redraw); its animation 0.0004 ms a frame. With the second, bigger shape (4,000 triangles): +0.05 to +0.11 ms. `npm run perf` before / after: town 1.99 / 2.07 ms heaviest frame, fighting 3.61 / 3.46 ms, JS heap 289 / 302 MB, no leaks; GPU busy while fighting over budget on both the old and the new code (13.6 / 14.3 ms, the usual noise of this measure).
