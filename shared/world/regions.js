// Finding your way among the regions of the wilds.
import { ENEMY_SPAWNS, REGIONS } from './town-map.js';

// How far past its radius a region still counts, for a place in it and for the creatures that live there.
const PLACE_REACH = 1.25;
const CREATURE_REACH = 1.6;

// The nearest region a place is in, or null.
export function regionAt(x, z) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const region of REGIONS) {
    const distance = Math.hypot(x - region.x, z - region.z);
    if (distance < region.r * PLACE_REACH && distance < nearestDistance) {
      nearestDistance = distance;
      nearest = region;
    }
  }
  return nearest;
}

// Where creatures of these kinds live. If that is several regions, the ones whose levels suit `level` best.
export function regionsOf(kinds, level) {
  const homes = new Set();
  for (const spawn of ENEMY_SPAWNS) {
    if (kinds.includes(spawn.kind)) homes.add(findHome(spawn));
  }
  homes.delete(null);
  const regions = [...homes];
  const levelsOff = ({ lvl: [lowest, highest] }) => Math.max(0, lowest - level, level - highest);
  const best = Math.min(...regions.map(levelsOff));
  return regions.filter(region => levelsOff(region) <= best + 1);
}

// The region a creature is deepest in for the region's size, or null.
function findHome({ x, z }) {
  let home = null;
  let leastShare = CREATURE_REACH;
  for (const region of REGIONS) {
    const share = Math.hypot(x - region.x, z - region.z) / region.r;
    if (share < leastShare) {
      leastShare = share;
      home = region;
    }
  }
  return home;
}
