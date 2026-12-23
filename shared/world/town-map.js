// The town map's lists, from shared/maps/town.json, which the map editor edits (docs/design/map-editor.md). The walls,
// the harbour, the doors and the people are not in it: they have files of their own here.
import TOWN from '../maps/town.json' with { type: 'json' };

// Each { cx, cz: its middle, w: metres from west to east, d: from north to south, floors, style: how it looks, door:
// { side: 'n', 's', 'e' or 'w', at: metres off the middle of that side }, portal: the place its door leads to }.
export const BUILDINGS = TOWN.buildings;

// What stands in the town, the wilds and the tavern (`zone`). `type` is how it looks; it blocks the way as a circle
// (`shape` 'c', radius `r`) or a box ('r', `w` by `d`), unless it has `pass`. `walk`: a deck over water.
export const PROPS = TOWN.props;

// Looks only: nothing here blocks the way. Drawn in Dark fantasy. `s`: times its usual size.
export const DECOR = TOWN.decor;

export const STREETS = TOWN.streets;
export const DIRT_PATHS = TOWN.dirtPaths;

// The named parts of the wilds, tougher the farther they are from the east gate. `r`: radius, `lvl`: the levels met
// there, [lowest, highest].
export const REGIONS = TOWN.regions;

export const CHEST_SPOTS = TOWN.chestSpots;

// Creatures of one `pack` come to each other's aid.
export const ENEMY_SPAWNS = TOWN.enemySpawns;

const LISTS = ['buildings', 'props', 'decor', 'streets', 'dirtPaths', 'regions', 'chestSpots', 'enemySpawns'];

// A newer version of the map, from the editor. The lists stay the same arrays, so that everyone who has them sees the
// change; the server then rebuilds what it made from them (Sim.reloadTown).
export function applyTownMap(map) {
  for (const name of LISTS) {
    if (Array.isArray(map[name])) TOWN[name].splice(0, TOWN[name].length, ...map[name]);
  }
}
