# Ravenhold: notes for agents

Browser multiplayer ARPG: three.js r170 client (`src/`), Node server (`server.js`, `server/`), dev server on http://localhost:5173 (`npm run dev`).
Game design lives in `DESIGN.md` (an index) and `docs/design/` (one file per system: items, combat, dungeons, ...): read the index, then only the files you need.
Where the code for each part lives (the client's and the simulation's split files) is listed under "Where the code is" in `DESIGN.md`.

## Performance comes first

This is a browser game and it must stay playable on ordinary laptops. Read `PERFORMANCE.md` before adding features.

- **Every new feature gets a performance check** (`npm run perf`, before and after) against the budgets in `PERFORMANCE.md`.
- **Tell the user if a feature is too heavy.** If it adds more than about 0.3 ms to the frame at full speed (the `npm run perf` number), grows memory, or breaks a budget,
  say so with the numbers while testing, and recommend a lighter version or not adding it. Don't quietly ship something heavy.
- **Optimise everything you build**: shared geometry and materials, instancing, freeing temporary effects, no new lights for effects,
  small textures, no allocations in the frame loop. The rules are in `PERFORMANCE.md`.
- Never run the game in the user's own Chrome for testing. `npm run perf` uses a separate test browser with a 4 GB limit.
  Never set a canvas `filter` before drawing many shapes (this crashed the GPU and disabled WebGL in Chrome).

## Other rules

- New work targets the **Dark fantasy** theme only (`THEME.id === 'dark'`); leave Classic and High fantasy as they are.
- Meshy and Tripo credits cost money: show model shapes before texturing, and don't regenerate without asking. Never print the keys in `.env` (`MESHY_API_KEY`, `TRIPO_API_KEY`). Tripo is `npm run tripo` (`tools/tripo.mjs`, log in `assets/tripo.md`); it's being tried on the archer's assets only.
- The town map's lists (buildings, props, decoration, roads, regions, chest spots, creature spawns) are in `shared/maps/town.json`, and every dungeon's shape, creatures, doors and boss in `shared/maps/dungeons.json` (mechanics stay in code), both edited at `/editor` on a `RAVENHOLD_DEV=1` server (`docs/design/map-editor.md`). Saving there writes the real file, which any dev server on this folder (the user's 5173 too) picks up: test editor saves from a copy of the project.
- To test dungeons and fights quickly, run a separate test server with test commands on: `RAVENHOLD_DEV=1 PORT=5280 DATA_DIR=<scratch folder> node server.js` (commands in `devCmd`, `shared/sim/creatures.js`). Never on the user's server.
