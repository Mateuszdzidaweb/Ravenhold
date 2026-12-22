// The trees and bushes nobody placed by hand: round the houses, outside the gate, all over the wilds and along the edge
// of the map. All drawn from the world's sequence, so the order they are planted in matters.
import { BUILDINGS, QUAY_X, REGIONS, ZONES } from '../../../../shared/world.js';
import { THEME } from '../../../theme.js';
import { isTaken } from '../open-ground.js';
import { random, randomBetween } from '../world-random.js';

const FULL_TURN = Math.PI * 2;
const WILDS_X = 36; // the wilds begin east of the town's wall
const PINE_REGIONS = ['wolfwood', 'hills'];

// High fantasy has fewer trees.
const COUNTS =
  THEME.world.style === 'fantasy'
    ? { gateTrees: 6, wildTrees: 30, regionPines: 4, forestTrees: 12 }
    : { gateTrees: 14, wildTrees: 110, regionPines: 14, forestTrees: 44 };

export function addWoods({ batch, plants }) {
  const { bounds } = ZONES.town;
  const addBush = (x, z, scale) => plants.addBush(batch, x, z, scale);
  addBushesRoundHouses(addBush);
  plantOutsideGate(addBush, plants);
  plantWilds(addBush, plants, bounds);
  plantForestsBesideTown(addBush, plants, bounds);
  plantEdge(addBush, plants, bounds);
}

function addBushesRoundHouses(addBush) {
  for (const building of BUILDINGS) {
    for (let index = 0; index < 3; index++) {
      const spot = pickSpotAtWall(building);
      const isOnMainStreet = spot && (Math.abs(spot.z) < 3.5 || Math.abs(spot.x) < 3.5);
      if (spot && !isOnMainStreet) addBush(spot.x, spot.z, randomBetween(0.8, 1.3));
    }
  }
}

// Behind the house or at either end, never in front.
function pickSpotAtWall({ cx, cz, w: width, d: depth }) {
  const side = Math.floor(random() * 4);
  if (side === 0) return { x: cx + randomBetween(-width / 2, width / 2), z: cz - (depth / 2 + 0.5) };
  if (side === 1) return { x: cx - (width / 2 + 0.5), z: cz + randomBetween(-depth / 2, depth / 2) };
  if (side === 2) return { x: cx + width / 2 + 0.5, z: cz + randomBetween(-depth / 2, depth / 2) };
  return null;
}

// The camp just outside the east gate.
export const isInGateCamp = (x, z) => x > 44 && x < 58 && z > 4 && z < 22;

function plantOutsideGate(addBush, plants) {
  const pickSpot = () => [randomBetween(36, 64), randomBetween(-36, 36)];
  for (let index = 0; index < 40; index++) {
    const [x, z] = pickSpot();
    if (Math.abs(z) >= 3 && !isInGateCamp(x, z)) addBush(x, z, randomBetween(0.8, 1.4));
  }
  for (let index = 0; index < COUNTS.gateTrees; index++) {
    const [x, z] = pickSpot();
    if (Math.abs(z) >= 4 && !isInGateCamp(x, z)) plants.addTree(x, z, randomBetween(0.9, 1.5));
  }
}

function plantWilds(addBush, plants, bounds) {
  const pickSpot = () => [
    randomBetween(WILDS_X, bounds.maxX - 1),
    randomBetween(bounds.minZ + 1, bounds.maxZ - 1),
  ];
  for (let index = 0; index < 220; index++) {
    const [x, z] = pickSpot();
    if (!isTaken(x, z)) addBush(x, z, randomBetween(0.8, 1.5));
  }
  for (let index = 0; index < COUNTS.wildTrees; index++) {
    const [x, z] = pickSpot();
    if (!isTaken(x, z)) plants.addTree(x, z, randomBetween(1.0, 1.7));
  }
  for (const region of REGIONS.filter(({ id }) => PINE_REGIONS.includes(id))) {
    for (let index = 0; index < COUNTS.regionPines; index++) {
      const angle = randomBetween(0, FULL_TURN);
      const distance = randomBetween(region.r * 0.55, region.r * 1.3);
      const x = region.x + Math.cos(angle) * distance;
      const z = region.z + Math.sin(angle) * distance;
      if (!isTaken(x, z)) plants.addTree(x, z, randomBetween(1.1, 1.8), 'pine');
    }
  }
}

// North and south of the town's walls.
function plantForestsBesideTown(addBush, plants, bounds) {
  for (let index = 0; index < COUNTS.forestTrees; index++) {
    const x = randomBetween(QUAY_X + 3, WILDS_X);
    const z = (random() < 0.5 ? -1 : 1) * randomBetween(38, bounds.maxZ + 2);
    const scale = randomBetween(1.1, 1.8);
    const species = random() < 0.6 ? 'pine' : undefined;
    if (!isTaken(x, z)) plants.addTree(x, z, scale, species);
  }
  for (let index = 0; index < 90; index++) {
    const x = randomBetween(QUAY_X + 2, WILDS_X);
    const z = (random() < 0.5 ? -1 : 1) * randomBetween(36.5, bounds.maxZ);
    const scale = randomBetween(0.8, 1.5);
    if (!isTaken(x, z)) addBush(x, z, scale);
  }
}

// A line of pines just past the edge of the map and bushes along it, so the wilds end in forest, not bare ground.
function plantEdge(addBush, plants, bounds) {
  const pickPineScale = () => randomBetween(1.3, 1.9);
  for (let x = WILDS_X; x < bounds.maxX + 8; x += randomBetween(6, 9)) {
    const northZ = bounds.minZ - randomBetween(1.5, 4);
    const southZ = bounds.maxZ + randomBetween(1.5, 4);
    plants.addTree(x, northZ, pickPineScale(), 'pine');
    plants.addTree(x, southZ, pickPineScale(), 'pine');
  }
  for (let z = bounds.minZ; z < bounds.maxZ; z += randomBetween(6, 9)) {
    if (Math.abs(z) <= 4) continue; // the road
    const x = bounds.maxX + randomBetween(1.5, 4);
    plants.addTree(x, z, pickPineScale(), 'pine');
  }
  for (let x = WILDS_X; x < bounds.maxX + 8; x += 2.5) {
    for (const z of [bounds.minZ - 1, bounds.maxZ + 1]) {
      const bushX = x + randomBetween(-1, 1);
      addBush(bushX, z + randomBetween(-0.8, 0.8), randomBetween(1, 1.6));
    }
  }
  for (let z = bounds.minZ; z < bounds.maxZ; z += 2.5) {
    const x = bounds.maxX + 1 + randomBetween(-0.8, 0.8);
    addBush(x, z, randomBetween(1, 1.6));
  }
}
