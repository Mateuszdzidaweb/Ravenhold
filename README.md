# Ravenhold — prototype

An isometric multiplayer action-RPG set in a 17th-century European harbour town (Anno 1648), playable in the browser.

```bash
npm install
npm run dev        # http://localhost:5173  (game server + Vite with hot reload on one port)
npm run build && npm start   # production: serves ./dist + WebSocket server
```

Players create an account (or play as a guest) on the start screen. Accounts, sessions, characters, stashes, friends and the market are stored in one SQLite database, `data/ravenhold.db` (move the folder with `DATA_DIR`; Node 22.13 or newer, which has SQLite built in). Back it up while the server runs with `sqlite3 data/ravenhold.db ".backup backup.db"`, or copy the folder while it's stopped. Stop the server with Ctrl+C so everyone online is saved; it also autosaves every 15 s. Serve it over HTTPS when it's public, since passwords are sent to the server. Players can change their password on the Account screen; a forgotten password is reset with the one-time recovery code shown when the account was created.

Open the URL in two browser windows to see multiplayer. If no server is reachable (e.g. static hosting), the client falls back to an in-browser copy of the same simulation.

## 3D models (Meshy + Blender)
`npm run assets` (or `npm run assets -- hero`) generates the models listed in `assets/manifest.json` with Meshy (text → 3D, PBR textures, auto-rig, animations), cleans them up in Blender, and writes game-ready GLBs to `public/models/`. Requires `MESHY_API_KEY` in `.env` and Meshy API credits. Jobs run one at a time and are resumable (`assets/raw/<id>/state.json`), so nothing is paid for twice. Anything without a model falls back to the procedural version. Currently generated: **bandit** (also used, larger and darker, for the captain). A first-month plan for the Premium plan (67 assets, about 2,300 of 3,000 credits; first-map enemies are wolves and bears) is in [`assets/meshy-month1.md`](assets/meshy-month1.md); run it with `MANIFEST=assets/manifest.month1.json npm run assets`. Props can set `"model": "meshy-6-lite"` for cheaper models (5 instead of 20 credits).

## Creatures (Blender)
`npm run creatures` builds the wolf and bear (metaball body, fur textures, four-legged skeleton, idle/walk/run/attack/hit/death clips and a bear roar) and adds them to `public/models/index.json`. The first map's enemies are wolves and bears; variants (black wolf, dire wolf, pack leader, black bear, cave bear) are size and colour changes of these two.

## Item and armour models (Blender)
`npm run items` (or `npm run items -- sword1 shield`) builds the weapon and shield models in Blender from `tools/blender_items.py`: three looks per weapon by item tier, generated textures, GLBs in `public/models/items/` and inventory icons in `public/models/items/icons/`.
`npm run armour` (or `npm run armour -- helmet body_t4`) builds the armour from `tools/blender_armour.py`: five tiers each of helmet, body armour, gloves and boots, split into one piece per body joint so they move with the character, in `public/models/armour/`.
`npm run models` runs both. Needs only Blender (the `blender` command, 5.x). The game falls back to its code-built shapes while a model loads.

`npm run compress-models` (or `npm run compress-models -- public/models/wolf.glb`) Draco-compresses the shapes of any model that isn't yet (`tools/compress-models.mjs`, 14 Dec 2026). Run it after re-exporting anything from Blender: the exports are plain, about twice the size. Every loader in the game decodes Draco.

## Themes
Three presentations of the same game, chosen on the start screen (or `?theme=classic` / `?theme=dark` / `?theme=fantasy`), configured in `src/theme.js`:
- **Classic** — Anno 1648, warm painted look, orthographic isometric camera, wood-and-brass HUD.
- **High fantasy** — gothic town with steep slate roofs, corner turrets, pointed-arch and stained-glass windows, a round mage tower with a floating crystal, fire braziers, a glowing rune circle round the well, drifting wisps. Heroes are Knight / Mage / Ranger / Paladin; the bandits become Risen Skeletons led by a Grave Knight in a barrow circle lit by green witch-fire; the flintlock becomes an Arcane Bolt. Built procedurally (`src/render/fantasy-characters.js`, fantasy branches in `src/render/world.js`).
- **Dark fantasy** (default) — close perspective action camera, hard raking sunlight, normal-mapped rounded cobbles, slate roofs, street clutter and banners, dust motes, desaturated filmic grade, iron-and-gilt HUD.

All share: life/mana globes, skill bar, minimap, quest tracker, NPC dialogue, and the first quest ("Smoke Beyond the Gate" / "The Restless Dead" in High fantasy): talk to the quest giver on the quay; the server verifies kills before paying the XP reward.

## Controls
LMB move / attack (hold to keep walking) · click the tavern door to enter · **1** / RMB Flintlock Shot · **2** Healing Draught · **N** day ↔ dusk · **Enter** chat · wheel zoom · **O** toggle post-processing.

## Tech choices
| Layer | Choice | Why |
|---|---|---|
| Rendering | **Three.js (WebGL2)**, orthographic iso camera | Mature, fast, PBR, shadows, huge ecosystem; WebGPU renderer path is available in the same library later. |
| Look | PBR materials, 4K soft sun shadows that follow the player, GTAO ambient occlusion, bloom, ACES tone mapping, filmic grade + vignette, splat-blended ground, instanced grass, alpha-card trees with wind, particle fire/smoke/gunpowder | Gets close to the reference screenshots with zero art assets; every texture is procedurally painted at load time. |
| Netcode | **Node + `ws`**, server-authoritative 20 Hz sim, client interpolation | Clients only send intents (move/attack/skill); the server decides outcomes, which prevents cheating. |
| Shared code | `shared/` runs on both server and client | One source of truth for map, collision, A* pathfinding and rules. |

## Layout
```
shared/world.js   map data: zones, buildings, props, portals, nav-grid builder
shared/roads.js   streets and dirt paths as polylines with a width: segments, on-road tests, outlines
shared/maps/      the map files: town.json (the town's lists) and dungeons.json (every dungeon), their format and validation; edited at /editor (RAVENHOLD_DEV=1 only)
src/editor/       the map editor: editor.js (town, roads, regions), dungeon.js (dungeons)
shared/path.js    8-way A* + line-of-sight smoothing
shared/sim.js     authoritative game rules (movement, combat, AI, XP, skills)
server.js         HTTP + WebSocket server (Vite middleware in dev), on the parts in server/
src/main.js       client: camera, lighting, input, interpolation, HUD
src/render/*      procedural textures, world builder, characters, particles, post-fx
src/ui/style.css  the interface's look: a list of the files in src/ui/style/, one for each window or part
```

## Next steps toward "better than the reference"
1. Replace procedural characters with skinned glTF models + motion-captured animations (Mixamo/own mocap), and buildings with authored or photogrammetry-based PBR kits.
2. Baked lightmaps / light probes for interiors, then move to Three's WebGPU renderer for more lights and better AO/GI.
3. Server: rooms/shards (Colyseus or a custom ECS), a database instead of files (accounts and saving are done), delta-compressed binary snapshots, client-side prediction.
4. Gameplay: inventory/equipment, more skills, quests, NPC dialogue, ships and sea travel.

`npm run perf:players` (or `-- --days 7`) shows how the game runs on players' machines: frame-rate drops, how many players Auto had to lower the graphics for and by graphics chip, from the minute reports in `data/perf/` (`tools/perf-report.mjs`, 14 Dec 2026).
