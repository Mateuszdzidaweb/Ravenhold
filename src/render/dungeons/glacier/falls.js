// The Frozen Falls: a cascade of ice down the east wall, mist at its foot.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';
import { createCopies } from '../copies.js';
import { SHARD } from './shapes.js';

const MIST_RATE = 5; // puffs a second

export function addFalls({ dungeon, group, findPlace, makeIce, emitters }) {
  const falls = findPlace('falls');
  if (!falls) return;
  // glowing less than other ice, so the sun shapes its facets
  group.add(createCopies(SHARD, makeIce(0xd8f0fa, { emissiveIntensity: 0.4 }), placeIce(falls)));
  for (const side of [-1, 0, 1]) {
    const pos = new THREE.Vector3(falls.x + falls.r - 2, 0.3, falls.z + side * 4);
    emitters.push({ type: 'mist', zone: dungeon.key, pos, rate: MIST_RATE });
  }
}

function placeIce({ x, z, r }) {
  return Array.from({ length: 26 }, () => {
    const angle = randomBetween(-0.9, 0.9);
    const distance = r + randomBetween(0.2, 2.5);
    return {
      x: x + Math.cos(angle) * distance,
      y: randomBetween(0, 1.5),
      z: z + Math.sin(angle) * distance,
      sx: randomBetween(1.2, 2.2),
      sy: randomBetween(3.5, 7),
      sz: randomBetween(0.9, 1.6),
      ry: randomBetween(0, FULL_TURN),
      rx: randomBetween(-0.15, 0.15),
    };
  });
}
