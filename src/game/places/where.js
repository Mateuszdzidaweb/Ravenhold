// Where things are: which dungeon a zone is, whether you are inside the town, and what a spot on the main map is
// called.
import { DUNGEONS } from '../../../shared/dungeon.js';
import { REGIONS } from '../../../shared/world.js';

const TOWN_EDGE = 34.5; // metres from its middle; the west side is the sea
const NEAR_REGION = 1.5; // times a region's radius: farther than this from every one is the wilds
const WILDS = 'The Wilds';

let game; // src/main.js's shared state

export function initWhere(sharedState) {
  game = sharedState;
}

// The dungeon this zone is (shared/maps/dungeons.json), or null. Its theme is 'cave' or 'ice'.
export function getDungeon(zone) {
  return DUNGEONS[zone] || null;
}

export function isInTown() {
  const { me, myZone } = game;
  if (myZone === 'tavern' || myZone === 'home') return true;
  return myZone === 'town' && Boolean(me) && isWithinWalls(me.x, me.z);
}

export function placeName(x, z) {
  if (x == null) return WILDS;
  if (isWithinWalls(x, z)) return 'Ravenhold';
  let nearest = null;
  let nearestDistance = NEAR_REGION;
  for (const region of REGIONS) {
    const distance = Math.hypot(x - region.x, z - region.z) / region.r;
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = region;
    }
  }
  return nearest ? nearest.name : WILDS;
}

function isWithinWalls(x, z) {
  return x < TOWN_EDGE && Math.abs(z) < TOWN_EDGE;
}
