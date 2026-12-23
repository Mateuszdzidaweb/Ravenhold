// Dark fantasy's further wild trees and its groves of ancient trees. They came later: their places are from a sequence
// of their own and the others are put back afterwards, so nothing built after them moves.
import * as THREE from 'three';
import { QUAY_X, REGIONS, ZONES } from '../../../../shared/world.js';
import { MODELS } from '../../models.js';
import { keepPlantSequence } from '../../nature/sequence.js';
import { createRandom } from '../../random.js';
import { MAP_MARKS } from '../map-marks.js';
import { isTaken } from '../open-ground.js';
import { keepSequence } from '../world-random.js';

const FULL_TURN = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);

const WILD_TREES = 35;
const FOREST_TREES = 16;
const TREE_GAP = 3.5; // metres between a new tree and the others
const GROVE_GAP = 5.5; // between two ancient trees
const GROVE_TREE_GAP = 3; // between an ancient tree and the others

// How many ancient trees stand round each region.
const GROVES = { wolfwood: 9, copse: 7, rookwood: 8, thornwood: 7, poachers: 8, hills: 6 };

const isNearAny = (places, x, z, gap) => places.some(([otherX, otherZ]) => Math.hypot(x - otherX, z - otherZ) < gap);

export function addExtraWoods({ world, plants }, isKeptClear) {
  const putSequenceBack = keepSequence();
  const putPlantSequenceBack = keepPlantSequence();
  const { random } = createRandom(6203);
  const { bounds } = ZONES.town;
  addTrees(plants, random, { count: WILD_TREES, tries: 600 }, () => {
    const x = 37 + random() * (bounds.maxX - 38);
    return [x, bounds.minZ + 1 + random() * (bounds.maxZ - bounds.minZ - 2)];
  });
  // north and south of the town's walls
  addTrees(plants, random, { count: FOREST_TREES, tries: 300 }, () => {
    const x = QUAY_X + 3 + random() * (34 - QUAY_X - 3);
    return [x, (random() < 0.5 ? -1 : 1) * (38 + random() * (bounds.maxZ - 39))];
  });
  addGroves({ world, plants, random }, isKeptClear);
  putSequenceBack();
  putPlantSequenceBack();
}

function addTrees(plants, random, { count, tries }, pickSpot) {
  let planted = 0;
  for (let index = 0; index < tries && planted < count; index++) {
    const [x, z] = pickSpot();
    if (isTaken(x, z) || isNearAny(plants.wildTrees, x, z, TREE_GAP)) continue;
    plants.addTree(x, z, 1 + random() * 0.7);
    planted++;
  }
}

// The town's "Ancient Guardian" tree, 18,400 triangles: each grove is one instanced mesh, skipped whole when it is off
// the screen.
function addGroves({ world, plants, random }, isKeptClear) {
  const model = MODELS.props.ancient_tree;
  const tree = model && findFirstMesh(model.gltf.scene);
  if (!tree) return;
  for (const [id, count] of Object.entries(GROVES)) {
    const region = REGIONS.find(candidate => candidate.id === id);
    if (!region) continue;
    const spots = pickGroveSpots({ region, count, random, wildTrees: plants.wildTrees }, isKeptClear);
    if (!spots.length) continue;
    for (const { x, z, scale } of spots) {
      MAP_MARKS.groves.push([x, z, scale]);
      plants.wildTrees.push([x, z]);
    }
    world.town.add(createGrove(model, tree, spots));
  }
}

function findFirstMesh(scene) {
  scene.updateMatrixWorld(true);
  let first = null;
  scene.traverse(part => {
    if (part.isMesh) first ??= part;
  });
  return first;
}

function pickGroveSpots({ region, count, random, wildTrees }, isKeptClear) {
  const { bounds } = ZONES.town;
  const isInside = (x, z) =>
    x >= bounds.minX + 2 && x <= bounds.maxX - 2 && z >= bounds.minZ + 2 && z <= bounds.maxZ - 2;
  const spots = [];
  for (let tries = 0; tries < 400 && spots.length < count; tries++) {
    const angle = random() * FULL_TURN;
    const distance = region.r * (0.6 + random() * 0.8);
    const x = region.x + Math.cos(angle) * distance;
    const z = region.z + Math.sin(angle) * distance;
    if (!isInside(x, z) || isTaken(x, z) || isKeptClear(x, z)) continue;
    if (spots.some(spot => Math.hypot(x - spot.x, z - spot.z) < GROVE_GAP)) continue;
    if (isNearAny(wildTrees, x, z, GROVE_TREE_GAP)) continue;
    spots.push({ x, z, scale: 0.8 + random() * 0.4, turn: random() * FULL_TURN });
  }
  return spots;
}

function createGrove(model, tree, spots) {
  const grove = new THREE.InstancedMesh(tree.geometry, tree.material, spots.length);
  spots.forEach(({ x, z, scale, turn }, index) => {
    const size = model.scale * scale;
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(x, -model.minY * size, z),
      new THREE.Quaternion().setFromAxisAngle(UP, turn + (model.yaw || 0)),
      new THREE.Vector3(size, size, size),
    );
    grove.setMatrixAt(index, matrix.multiply(tree.matrixWorld));
  });
  grove.castShadow = true;
  grove.receiveShadow = true;
  grove.computeBoundingSphere();
  return grove;
}
