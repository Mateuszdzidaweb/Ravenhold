// Scanned coast rocks breaking the water (Poly Haven, CC0): clusters out in the harbour, rubble at the foot of the quay
// wall, and a rocky stretch past each end of the town's wall.
import { QUAY_X } from '../../../../shared/world.js';
import { MODELS } from '../../models.js';
import { createSequence } from '../../random.js';
import { MAP_MARKS } from '../map-marks.js';
import { tonedMaterial } from '../scans.js';
import { WATER_LEVEL } from './harbour-sizes.js';

const CLUSTERS = 9;
const TRIES = 200;
const CLUSTER_GAP = 3; // metres
const WET_SHADE = 0.62; // wet rock is darker than the scans

// `isClear(x, z, radius)`: no boat, ship or pier there. The rocks have a sequence of their own.
export function addHarbourRocks({ batch }, isClear) {
  const { coast_rocks_05: cluster, coast_rocks_03: shoreRocks } = MODELS.ph;
  if (!cluster) return;
  const random = createSequence(9157);
  const between = (min, max) => min + random() * (max - min);
  const wetMaterials = new Map();

  const addRock = (part, { x, z, scale, sunk }) => {
    if (!wetMaterials.has(part.mat)) wetMaterials.set(part.mat, createWetRock(part.mat));
    const y = WATER_LEVEL - part.size.y * scale * sunk;
    const turns = [between(-0.06, 0.06), between(0, Math.PI * 2), between(-0.06, 0.06)];
    batch.add(wetMaterials.get(part.mat), part.geo, x, y, z, ...turns, scale, scale, scale);
  };

  const placed = [];
  for (let tries = 0; tries < TRIES && placed.length < CLUSTERS; tries++) {
    const spot = pickClusterSpot(cluster[0].size, between);
    if (!isClear(spot.x, spot.z, spot.radius) || isNearAnother(placed, spot)) continue;
    addRock(cluster[0], { ...spot, sunk: 0.4 });
    placed.push(spot);
    MAP_MARKS.coast.push([spot.x, spot.z, spot.radius]);
  }
  for (let z = -58; z < 58; z += between(4, 9)) {
    const x = QUAY_X - between(1.4, 2.4);
    if (isClear(x, z, 0.5)) addRock(cluster[0], { x, z, scale: between(0.3, 0.55), sunk: 0.5 });
  }
  if (!shoreRocks) return;
  for (const z of [-47, 47]) {
    addRock(shoreRocks[0], { x: QUAY_X - 9, z, scale: 0.6, sunk: 0.55 });
  }
}

function pickClusterSpot(size, between) {
  const scale = between(0.8, 1.5);
  const radius = (Math.max(size.x, size.z) * scale) / 2;
  const x = between(QUAY_X - 20, QUAY_X - 3 - radius);
  const z = between(-36, 36);
  return { x, z, scale, radius };
}

const isNearAnother = (placed, { x, z, radius }) =>
  placed.some(other => Math.hypot(x - other.x, z - other.z) < radius + other.radius + CLUSTER_GAP);

function createWetRock(source) {
  const material = tonedMaterial(source).clone();
  material.color.multiplyScalar(WET_SHADE);
  return material;
}
