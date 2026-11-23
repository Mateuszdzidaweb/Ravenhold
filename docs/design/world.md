# Ravenhold design: World

The town map and zones, the townsfolk and the player's house. Part of the design document, split by system on 17 Nov 2026; the index, known issues and roadmap are in [DESIGN.md](../../DESIGN.md). Section numbers are the old document's, so references like "DESIGN.md 3.3" still find their place.

## 3. World

### 3.1 Current map — Ravenhold, Lower Town (`shared/world.js`)
About 110 × 76 m, at a scale of 1 unit = 1 m.
- **Market square** (centre): well, three market stalls, lamps.
- **Main street** east–west, from the harbour quay to the **east gate**.
- **Cross street** north–south, from the town hall and clock tower to the south houses.
- **Harbour** (west): stone quay, pier, rowboats.
- **Buildings:** 13 in total, including the tavern (enterable), warehouse, town hall, clock tower, your house (enterable) and smithy (with a working forge). Twelve come from the Blender kit; **houseM** (18 Nov 2026), north-east of your house with a dirt path down to the main street between your house and the smithy, is the Meshy-made test house (`house_meshy`, 6.3 x 8 m, 8.3 m tall, door to the south; `tools/blender_meshy_house.py`), added so the user can judge a Meshy building in the town.
- **Town walls** on the north, east and south sides, with corner and gate towers.
- **Beyond the gate:** a bandit camp with tents, a campfire and log seats, plus trees and rocks.

### 3.2 Zones
| Zone | Type | Notes |
|---|---|---|
| `town` | Outdoor | Main hub plus the first combat area |
| `tavern` | Interior, front walls cut away | Hearth with live shadows, chandeliers, seated patrons, light shafts through the windows |

New zones follow the same pattern: a bounds rectangle, a navigation grid built from shared data, and portals (doors) linking them.

### 4.6b Townsfolk (14 Nov 2026; `src/render/townsfolk.js`)

People who live in Ravenhold and go about their day, to make the town feel lived in: nine of them, three kinds (a townswoman, a dock labourer, an old townsman; Meshy models `townswoman`, `labourer`, `townsman` in `assets/manifest.month1.json`, idle and walk). Decoration only: each player's game runs its own, so they cost no network or server time and can't be clicked.
- Each has a home (a house door) and picks errands: browse the market stalls, call at a shop (sometimes going in), look out to sea from the quay or out at the wilds from the gate, stop to chat with a neighbour who's at the market, or go home for a while. They walk the town's nav grid, so they keep off walls, stalls and props, at an amble (1.05-1.35 m/s).
- At night (21:00-6:00) most go home and stay in; one or two are still about. After dawn they come out within half a minute.
- **Models:** Meshy (meshy-7.1, about 10,400 triangles, one material each, idle and "Casual Walk", 512 px textures), about 0.4 MB each in `public/models/`; unarmed (`UNARMED` in `src/render/models.js`). Only townsfolk whose model exists walk: the game's code-built figures were tried as stand-ins and were too heavy to have walking about (see PERFORMANCE.md).

### 4.6c The town's people: Meshy figures (14 Nov 2026)

The seven quest givers and the two vendors have their own Meshy figures (`NPC_MODEL` in `src/main.js`; ids in `assets/manifest.month1.json`): Oswin the Smith (`smith`), Mira the Herbalist (`herbalist`), Harbourmaster Wend (`harbourmaster`), Captain Edda Hale (`captain_hale`, now a woman, as her name says), Brother Aldous (`aldous`, hood up), Hesk the Tanner (`tanner`), Old Fenn (`fenn`, a scarf like a mask over his mouth), Tamsin Reed (`tamsin`), Corin Vael (`corin`, a belted coat). Everyone else (the gate guards, the market merchant, the tavern's people) keeps the code-built figure.
- **Idony the Lapidary (23 Nov 2026):** the gem trader (items.md 4.6b), at the stall east of the well, `lapidary` in `NPC_MODEL` and `VENDORS`, her code-built fallback the merchant's. Her Meshy figure (`assets/manifest.month1.json`, `public/models/lapidary.glb`, 440 KB with textures at 512 px): a weathered woman in a long charcoal coat with big pockets, a belt, a scarf and a headscarf (Meshy left off the tray of gems and the loupe the prompt asked for, as it left off the labourer's sack); shape first, shown on 23 Nov 2026 (20 credits), then textured, rigged and given the idle and talk clips at the user's word (21 credits; `assets/meshy-month1.md`). Corin's figure in a violet wash stood in for her for the hour between.
- **The rebuilt questline's four (18 Nov 2026):** Ysolde Marr, the town clerk (`ysolde`, by the town hall), Bram, Oswin's apprentice (`bram`, beside the smithy), Orla Venn, the scholar (`orla`, by the well) and Jory, the carter's boy (`jory`, on the street inside the east gate; moved from behind the gate tower, where the camera couldn't see him). Shapes approved by the user, then textured, rigged and animated (idle, talk): 164 Meshy credits for the four. Textures at 512 px; 390–430 KB each.
- They stand at their spots with an idle; while you're in their dialogue or their shop they play a talk animation (Meshy "Talk with Hands Open"). Oswin works at his anvil, swinging a hammer, until someone comes within 3.5 m; then he turns to face them, and back to his work when they leave. Mira turns to you too.
- Unarmed (`UNARMED` in `src/render/models.js`), except Oswin's hammer (`modelCharacter(id, { hold: 'hammer' })`).
- Textures at 512 px, like the townsfolk (`TEX_MAX=512` for `tools/blender_prep.py`): they're small on screen, and twelve figures at 1024 px took 192 MB of graphics memory (48 MB now). Their textures go to the graphics card at load, behind the loading screen, not when each is first seen.

- **Your house (17 Nov 2026; `ZONES.home`, the `home-in` / `home-out` portals and `HOME_PROPS` in `shared/world.js`; `buildHome` in `src/render/world.js`):** the timber house on the north side of the market square (town.json id `merchant`, the old merchant's house: `portal: 'home'`, `name: 'Your House'`), with its door on the south side, facing the camera. It will become the player's house; for now it holds the stash.
  - **Locked until its quest (18 Nov 2026):** a new character gets the key from Ysolde Marr, the town clerk, in "A Roof Over Your Head" (level 3; `hasHome` in `shared/quests.js`); until then the door says it's locked and the maps don't mark it. Characters from before the questline was rebuilt keep theirs (docs/design/quests.md).
  - **Moved (18 Nov 2026):** it was houseC across the square, whose door faced north, away from the camera, and was hard to find. The door portals moved with it (in at 19, −5.1; out at 19, −4.1). houseC is an ordinary house now. Townsfolk never live in or shop at your house (`townsfolk.js` skips the building with `portal: 'home'`). The house still draws the same random numbers when the town is built, so every other building keeps its look; it just has no shop sign. The minimap and world-map markers work out which way the door faces from the portals, so they follow it wherever it is.
  - **Private:** each player who goes in gets their own copy of the zone, `home~<n>` (`Sim.homeZone`, like a dungeon's copy). The server shows it as `home` to you and as `away` to everyone else (`dgRes` in `server.js`), and offline play renames it the same way (`src/net.js`). Saving keeps you in your house next time (`placeOf` saves `home`; `restore` makes your copy). It is a safe zone (no PvP, no town portal).
  - **Inside:** a 10 × 8 m room like the tavern, with the front walls cut away. It has a plank floor, plaster walls with timber framing, two daylit windows, a bed, a table with a candle and a letter, a chair, a shelf, a rug and a hearth with fire. The stash chest stands against the back wall. Three point lights with the hearth's casting a shadow, like the tavern; the shadow updates only while you're inside. Its shaders are compiled in the background a few seconds after you enter the world (`renderer.compileAsync`), with no frame over 25 ms while it happens. Warming up at load added about 40 shaders and a longer load; with no warm-up, the first entry froze for 1.6 s. The first entry now peaks at about 100 ms. The house's lantern outside is unlit: only the tavern's lantern adds a light in town.
  - **On the maps:** the minimap draws a gold house in a dark disc at its door (upright however the map turns), and the chest inside. The world map shows the same house icon labelled "Your House · Stash" and a "Your house" legend entry, and paints the room and its furniture.
