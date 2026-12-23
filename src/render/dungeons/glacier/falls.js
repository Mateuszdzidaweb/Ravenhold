// The Frozen Falls: a cascade of ice down the east wall, mist at its foot.
import * as THREE from 'three';
import { many } from '../../cave.js';
import { R, SHARD, TAU } from '../../glacier.js';

const MIST_RATE = 5; // puffs a second

export function addFalls({ dungeon, group, findPlace, makeIce, emitters }) {
  const falls = findPlace('falls');
  if (!falls) return;
  // glowing less than other ice, so the sun shapes its facets
  group.add(many(SHARD, makeIce(0xd8f0fa, { emissiveIntensity: 0.4 }), placeIce(falls)));
  for (const side of [-1, 0, 1]) {
    const pos = new THREE.Vector3(falls.x + falls.r - 2, 0.3, falls.z + side * 4);
    emitters.push({ type: 'mist', zone: dungeon.key, pos, rate: MIST_RATE });
  }
}

function placeIce({ x, z, r }) {
  return Array.from({ length: 26 }, () => {
    const angle = R(-0.9, 0.9);
    const distance = r + R(0.2, 2.5);
    return {
      x: x + Math.cos(angle) * distance,
      y: R(0, 1.5),
      z: z + Math.sin(angle) * distance,
      sx: R(1.2, 2.2),
      sy: R(3.5, 7),
      sz: R(0.9, 1.6),
      ry: R(0, TAU),
      rx: R(-0.15, 0.15),
    };
  });
}
