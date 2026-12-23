// What stands on the land beyond the paths: snow-capped boulders at the foot of the cliffs, crags and great shards of
// ice higher up, and frosted dead pines. Nothing along the lips of the chasms, so the drop shows.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';
import { createCopies, splitIntoChunks } from '../copies.js';
import { leanAtRandom } from '../scatter.js';
import { PINE } from './pine.js';
import { SHARD } from './shapes.js';
import { SNOWY_ROCK } from './snowy-rock.js';

const SPACING = 1.4; // metres between the spots tried
const REACH = 20; // metres beyond the dungeon's bounds

export function addCliffs({ dungeon, group, makeIce, snowyRock }, getLand) {
  const { boulders, crags, shards, pines } = scatter(dungeon.bounds, getLand);
  addInChunks(group, SNOWY_ROCK, snowyRock, boulders, c =>
    c.setHSL(0.6, randomBetween(0.05, 0.15), randomBetween(0.75, 0.95)),
  );
  addInChunks(group, SNOWY_ROCK, snowyRock, crags, c =>
    c.setHSL(0.6, randomBetween(0.05, 0.12), randomBetween(0.6, 0.85)),
  );
  addInChunks(group, SHARD, makeIce(0xffffff), shards, c =>
    c.setHSL(randomBetween(0.53, 0.58), randomBetween(0.5, 0.8), randomBetween(0.45, 0.72)),
  );
  addPines(group, pines);
}

function scatter({ minX, maxX, minZ, maxZ }, getLand) {
  const found = { boulders: [], crags: [], shards: [], pines: [] };
  for (let x = minX - REACH; x <= maxX + REACH; x += SPACING) {
    for (let z = minZ - REACH; z <= maxZ + REACH; z += SPACING) {
      const spot = { x: x + randomBetween(-0.5, 0.5), z: z + randomBetween(-0.5, 0.5) };
      const land = getLand(spot.x, spot.z);
      if (land.distance < 0.6) continue;
      placeBoulder(found.boulders, spot, land);
      placeCragOrShard(found, spot, land);
      placePine(found.pines, spot, land);
    }
  }
  return found;
}

function placeBoulder(boulders, { x, z }, { height, distance }) {
  if (distance >= 2.6 || height <= -0.4 || Math.random() >= 0.6) return;
  boulders.push({
    x,
    y: height + randomBetween(0.1, 0.4),
    z,
    sx: randomBetween(0.7, 1.3),
    sy: randomBetween(0.6, 1.3),
    sz: randomBetween(0.7, 1.3),
    ry: randomBetween(0, FULL_TURN),
  });
}

// Crags stand out of the rising cliffs, so that from the high camera they read as walls and not as slopes.
function placeCragOrShard({ crags, shards }, { x, z }, { height, distance }) {
  const canBeCrag = distance > 1.2 && distance < 4.5 && height > 1.2;
  if (canBeCrag && Math.random() < 0.3) {
    const tall = randomBetween(1.6, 3.4) + height * 0.25;
    crags.push({
      x,
      y: height * 0.4,
      z,
      sx: randomBetween(1.2, 2.2),
      sy: tall,
      sz: randomBetween(1.0, 1.8),
      ry: randomBetween(0, FULL_TURN),
    });
  } else if (distance < 7 && height > 2 && Math.random() < 0.12) {
    shards.push({ x, y: height - 0.6, z, s: randomBetween(2, 4.4), ...leanAtRandom(0.3) });
  }
}

// Thin on the cliff tops, a forest on the slopes far below, where their tops stay under the path.
function placePine(pines, { x, z }, { height, distance }) {
  if (distance <= 2.5) return;
  const isOnTop = height > 1 && Math.random() < 0.035;
  const isInChasm = height < -7 && distance > 5 && Math.random() < 0.045;
  if (!isOnTop && !isInChasm) return;
  const at = { x: x + randomBetween(-0.5, 0.5), y: height - 0.2, z: z + randomBetween(-0.5, 0.5) };
  const size = randomBetween(5, 9.5);
  pines.push({
    ...at,
    s: isOnTop ? size : Math.min(size, -height - 1.5),
    ...leanAtRandom(0.06),
  });
}

function addPines(group, pines) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    flatShading: true,
  });
  const tint = colour => colour.setHSL(0.6, 0.1, randomBetween(0.6, 1));
  const onTop = pines.filter(({ y }) => y > 0);
  const inChasm = pines.filter(({ y }) => y <= 0);
  addInChunks(group, PINE, material, onTop, tint);
  // shadows down there would fall on nothing you see
  addInChunks(group, PINE, material, inChasm, tint, false);
}

// In chunks, so the ones off screen aren't drawn. `tint` sets the colour of each copy.
function addInChunks(group, shape, material, places, tint, castsShadow = true) {
  const colour = new THREE.Color();
  for (const inChunk of splitIntoChunks(places)) {
    const mesh = createCopies(shape, material, inChunk, castsShadow);
    inChunk.forEach((_, index) => mesh.setColorAt(index, tint(colour)));
    group.add(mesh);
  }
}
