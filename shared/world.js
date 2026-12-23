// The world, for the server's rules and the page alike, so that what you see is what you walk into. This is only the
// door: the parts are in world/. Metres: x is east, z south and y up, and a hero is about 1.75 tall.
export { DAY, dayLight } from './world/day.js';
export { FARM_PROPS, HOME_PROPS, MARKET_PROPS, STASH } from './world/furniture.js';
export { NPCS, VENDORS } from './world/people.js';
export { questTargets } from './world/quest-targets.js';
export { regionAt, regionsOf } from './world/regions.js';
export {
  applyTownMap,
  BUILDINGS,
  CHEST_SPOTS,
  DECOR,
  DIRT_PATHS,
  ENEMY_SPAWNS,
  PROPS,
  REGIONS,
  STREETS,
} from './world/town-map.js';
export { AGENT_RADIUS, buildGrid, CELL } from './world/walk-grid.js';
export { PIER, QUAY_X, TOWERS, WALL_HEIGHT, WALL_THICK, WALLS } from './world/walls-and-harbour.js';
export { inWater, streamPath, waterRim } from './world/water.js';
export { applyDungeonZones, PORTALS, ZONES } from './world/zones.js';
