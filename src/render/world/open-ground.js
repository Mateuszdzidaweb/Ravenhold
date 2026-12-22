// What the woods and the scattered rocks keep off, besides the props of the wilds (kept-clear.js): the roads, the
// dungeons' mouths, the middle of each region (camps, dens), the creatures' places and the town.
import { DUNGEONS } from '../../../shared/dungeon.js';
import { onRoad } from '../../../shared/roads.js';
import { DIRT_PATHS, ENEMY_SPAWNS, REGIONS } from '../../../shared/world.js';

// metres
const ROAD_MARGIN = 2;
const MOUTH_MARGIN = 9;
const SPAWN_MARGIN = 3;

const isNear = (place, x, z, distance) => Math.hypot(x - place.x, z - place.z) < distance;

export const isOnDirtRoad = (x, z) => DIRT_PATHS.some(road => onRoad(road, x, z, ROAD_MARGIN));

export function isTaken(x, z) {
  const isInTown = x < 36 && Math.abs(z) < 37;
  return (
    isInTown ||
    isOnDirtRoad(x, z) ||
    Object.values(DUNGEONS).some(dungeon => isNear(dungeon.mouth, x, z, MOUTH_MARGIN)) ||
    REGIONS.some(region => isNear(region, x, z, region.r * 0.5)) ||
    ENEMY_SPAWNS.some(spawn => isNear(spawn, x, z, SPAWN_MARGIN))
  );
}
