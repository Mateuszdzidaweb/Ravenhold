// What the map says about a place: its region, who lives there and at what level.
import { ENEMY_SPAWNS, REGIONS } from '../../../shared/world.js';

const DWELLERS = {
  wolf: 'Wolves',
  bear: 'Bears',
  raider: 'Raiders',
  goblin: 'Goblins',
  undead: 'The Dead',
  cult: 'Cultists',
  pale: 'The Pale Host',
  golem: 'Ice Golems',
};

const TOWN_EDGE = 34.5; // metres from the middle of the town
const FURTHEST_REACH = 1.5; // a region reaches this many times its radius

const levels = findLevels();

// The region a place belongs to, counting big regions as nearer; null if it is in none.
function findRegion(x, z) {
  let nearest = null;
  let nearestDistance = FURTHEST_REACH;
  for (const region of REGIONS) {
    const distance = Math.hypot(x - region.x, z - region.z) / region.r;
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = region;
    }
  }
  return nearest;
}

// The lowest and highest level of the creatures that spawn in each region.
function findLevels() {
  const found = new Map();
  for (const { x, z, lvl: spawnLevels } of ENEMY_SPAWNS) {
    const region = findRegion(x, z);
    if (!region || !spawnLevels) continue;
    const [lowest, highest] = found.get(region) ?? spawnLevels;
    found.set(region, [Math.min(lowest, spawnLevels[0]), Math.max(highest, spawnLevels[1])]);
  }
  return found;
}

// "Wolves · levels 2–4"
export function describeDwellers(region) {
  const dwellers = DWELLERS[region.kind];
  if (!levels.has(region)) return dwellers;
  const [lowest, highest] = levels.get(region);
  return `${dwellers} · ${lowest === highest ? `level ${lowest}` : `levels ${lowest}–${highest}`}`;
}

export function describeTownPlace(x, z) {
  const region = findRegion(x, z);
  if (region) return `${region.name} · ${describeDwellers(region)}`;
  return x < TOWN_EDGE && Math.abs(z) < TOWN_EDGE ? 'Within the walls of Ravenhold' : 'The wilds';
}

// "Ravenhold — Lower Town & Wilds" -> the name, and what follows the dash
export const splitTitle = title => title.split(/\s+[—-]\s+/);
