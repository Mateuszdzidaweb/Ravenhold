// What stands about in every place: clusters of ice crystals, tall spikes, snow-capped boulders, and in some places
// crystals that glow. They keep off the middle, so fights have room.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';
import { createCopies } from '../copies.js';
import { leanAtRandom } from '../scatter.js';
import { createGlowingIce } from './ice-materials.js';
import { SHARD } from './shapes.js';
import { SNOWY_ROCK } from './snowy-rock.js';

// `light`: the colour of the pool of light under each.
const GLOWING_PLACES = [
  { id: 'grotto', count: 9, light: [0.05, 0.16, 0.23] },
  { id: 'geode', count: 7, light: [0.11, 0.06, 0.21], isPurple: true },
  { id: 'grotto_deep', count: 5, light: [0.05, 0.15, 0.22] },
  { id: 'throne', count: 8, light: [0.06, 0.14, 0.22] },
  { id: 'frost_hall', count: 4, light: [0.05, 0.14, 0.2] },
];

export function addCrystals({ dungeon, group, findPlace, isInside, makeIce, snowyRock }) {
  const crystals = [];
  const boulders = [];
  const isOnCamp = createCampTest(findPlace('gate'));
  for (const place of [...dungeon.rooms, ...(dungeon.polys ?? [])]) {
    const isArena = place.id === 'throne';
    const count = Math.round(place.r * (isArena ? 0.7 : 0.9));
    for (let index = 0; index < count; index++) {
      const angle = randomBetween(0, FULL_TURN);
      const distance = place.r * (isArena ? randomBetween(0.8, 0.95) : randomBetween(0.45, 0.9));
      const x = place.x + Math.cos(angle) * distance;
      const z = place.z + Math.sin(angle) * distance;
      if (isInside(x, z, 0.8) && !isOnCamp(x, z)) placeOne({ crystals, boulders }, x, z);
    }
  }
  group.add(createCopies(SHARD, makeIce(0x8ccbe6), crystals));
  group.add(createBoulders(snowyRock, boulders));
}

export function addGlowingCrystals({ group, findPlace, isInside, pools }) {
  const blue = [];
  const purple = [];
  for (const { id, count, light, isPurple } of GLOWING_PLACES) {
    const place = findPlace(id);
    if (!place) continue;
    for (let index = 0; index < count; index++) {
      const angle = (index / count) * FULL_TURN + randomBetween(-0.2, 0.2);
      const distance = place.r * randomBetween(0.72, 0.9);
      const x = place.x + Math.cos(angle) * distance;
      const z = place.z + Math.sin(angle) * distance;
      if (!isInside(x, z, 0.3)) continue;
      const crystal = { x, y: 0, z, s: randomBetween(1.0, 1.9), ...leanAtRandom(0.25) };
      (isPurple ? purple : blue).push(crystal);
      pools.push({ x, z, r: 3.2, col: light, flick: 0 });
    }
  }
  group.add(createCopies(SHARD, createGlowingIce(0xbff2ff, 0x2a9ccc), blue));
  group.add(createCopies(SHARD, createGlowingIce(0xe6ccff, 0x7a3ad0), purple));
}

// The camp at the Ice Gate (camp.js) keeps its ground.
function createCampTest(gate) {
  return (x, z) => gate !== null && Math.hypot(x - (gate.x - 2.5), z - (gate.z + 4)) <= 4;
}

// Mostly a cluster of crystals, sometimes a boulder, now and then a tall spike.
function placeOne({ crystals, boulders }, x, z) {
  const chance = Math.random();
  if (chance < 0.65) {
    placeCluster(crystals, x, z, { count: 4, spread: 0.5, sizes: [0.45, 1.1], lean: 0.5 });
  } else if (chance < 0.9) {
    boulders.push({
      x,
      y: randomBetween(0.2, 0.5),
      z,
      sx: randomBetween(0.6, 1.3),
      sy: randomBetween(0.5, 0.9),
      sz: randomBetween(0.6, 1.2),
      ry: randomBetween(0, FULL_TURN),
    });
  } else {
    placeCluster(crystals, x, z, { count: 3, spread: 0.4, sizes: [1.2, 1.9], lean: 0.3 });
  }
}

function placeCluster(crystals, x, z, { count, spread, sizes, lean }) {
  for (let index = 0; index < count; index++) {
    const at = { x: x + randomBetween(-spread, spread), y: -0.1, z: z + randomBetween(-spread, spread) };
    crystals.push({ ...at, s: randomBetween(...sizes), ...leanAtRandom(lean) });
  }
}

function createBoulders(material, boulders) {
  const mesh = createCopies(SNOWY_ROCK, material, boulders);
  const colour = new THREE.Color();
  for (let index = 0; index < boulders.length; index++) {
    mesh.setColorAt(index, colour.setHSL(0.6, 0.08, randomBetween(0.7, 0.95)));
  }
  return mesh;
}
