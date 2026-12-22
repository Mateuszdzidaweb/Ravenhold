// The wilds' scanned rocks, stumps and fallen trunks (Dark fantasy; Poly Haven, CC0). Only for the eye: the tallest is
// about a metre.
import { ZONES } from '../../../../shared/world.js';
import { MODELS } from '../../models.js';
import { createRandom } from '../../random.js';
import { createCellBatches } from '../cell-batches.js';
import { sampleMask } from '../ground/ground-area.js';
import { MAP_MARKS } from '../map-marks.js';
import { isOnDirtRoad, isTaken } from '../open-ground.js';
import { tonedMaterial } from '../scans.js';

const FULL_TURN = Math.PI * 2;
const TRIES = 8; // to find a free spot

export function addWildRocks({ world }, { dirt }, isKeptClear) {
  const scans = MODELS.ph;
  if (!scans.rock_moss_set_01) return;
  const own = createRandom(7331);
  const cells = createCellBatches();
  const scatter = { ...own, cells, isKeptClear, pickSpot: () => pickFreeSpot(own.randomBetween, dirt) };
  addRockClusters(scatter, [...scans.rock_moss_set_01, ...(scans.rock_moss_set_02 || [])]);
  addBoulders(scatter, scans.boulder_01?.[0]);
  addStumps(scatter, scans.tree_stump_01?.[0]);
  addStumps(scatter, scans.tree_stump_02?.[0]);
  addTrunks(scatter, scans.dead_tree_trunk?.[0]);
  cells.addTo(world.town);
}

// In the grass, not on the bare ground of camps and dens. Null if none was found.
function pickFreeSpot(randomBetween, dirt) {
  const { bounds } = ZONES.town;
  for (let index = 0; index < TRIES; index++) {
    const x = randomBetween(36, bounds.maxX - 1);
    const z = randomBetween(bounds.minZ + 1, bounds.maxZ - 1);
    if (!isTaken(x, z) && sampleMask(dirt, x, z) < 0.1) return [x, z];
  }
  return null;
}

// options: { scale, kind (for the world map), sunk: the share of its height in the ground, isLevel: never tipped }
function addPart({ cells, isKeptClear, randomBetween }, part, [x, z], options) {
  const { scale, kind, sunk, isLevel = false } = options;
  if (isKeptClear(x, z)) return;
  MAP_MARKS.stones.push([x, z, kind, scale]);
  const pickTip = () => (isLevel ? 0 : randomBetween(-0.08, 0.08));
  const turns = [pickTip(), randomBetween(0, FULL_TURN), pickTip()];
  const y = -part.size.y * scale * sunk;
  cells.at(x, z).add(tonedMaterial(part.mat), part.geo, x, y, z, ...turns, scale, scale, scale);
}

// One to four mossy rocks, the biggest in the middle.
function addRockClusters(scatter, rocks) {
  const { random, randomBetween, pickSpot } = scatter;
  for (let cluster = 0; cluster < 46; cluster++) {
    const middle = pickSpot();
    if (!middle) continue;
    const count = 1 + Math.floor(random() * 4);
    for (let index = 0; index < count; index++) {
      const isMiddle = index === 0;
      const part = rocks[Math.floor(random() * rocks.length)];
      const angle = randomBetween(0, FULL_TURN);
      const distance = isMiddle ? 0 : randomBetween(0.6, 1.6);
      const spot = [middle[0] + Math.cos(angle) * distance, middle[1] + Math.sin(angle) * distance];
      if (!isMiddle && isOnDirtRoad(...spot)) continue;
      const size = isMiddle ? randomBetween(0.9, 1.5) : randomBetween(0.5, 0.9);
      const scale = size * Math.min(1, 0.9 / Math.max(part.size.y, 0.1));
      addPart(scatter, part, spot, { scale, kind: 'rock', sunk: 0.08 });
    }
  }
}

function addBoulders(scatter, part) {
  if (!part) return;
  for (let index = 0; index < 10; index++) {
    const spot = scatter.pickSpot();
    if (!spot) continue;
    const scale = scatter.randomBetween(0.45, 0.7) * Math.min(1, 1.6 / part.size.y);
    addPart(scatter, part, spot, { scale, kind: 'boulder', sunk: 0.15 });
  }
}

function addStumps(scatter, part) {
  if (!part) return;
  for (let index = 0; index < 13; index++) {
    const spot = scatter.pickSpot();
    if (!spot) continue;
    addPart(scatter, part, spot, { scale: scatter.randomBetween(0.8, 1.15), kind: 'stump', sunk: 0.05 });
  }
}

function addTrunks(scatter, part) {
  if (!part) return;
  for (let index = 0; index < 9; index++) {
    const spot = scatter.pickSpot();
    if (!spot) continue;
    const [x, z] = spot;
    if (isOnDirtRoad(x + 2, z) || isOnDirtRoad(x - 2, z)) continue; // it is long
    const scale = scatter.randomBetween(0.8, 1.1);
    addPart(scatter, part, spot, { scale, kind: 'trunk', sunk: 0.1, isLevel: true });
  }
}
