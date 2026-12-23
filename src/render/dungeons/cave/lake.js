// The lake: a flooded chamber you wade through, dark, glossy and still, with stones in it.
import * as THREE from 'three';
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';

const STONES = 8;

export function addLake({ group, findRoom, pieces }) {
  const lake = findRoom('lake');
  if (!lake) return;
  group.add(createWater(lake));
  for (let count = 0; count < STONES; count++) {
    const angle = randomBetween(0, FULL_TURN);
    const distance = randomBetween(2, lake.r * 0.7);
    pieces.stone.push({
      x: lake.x + Math.cos(angle) * distance,
      y: 0.1,
      z: lake.z + Math.sin(angle) * distance,
      sx: randomBetween(0.4, 0.8),
      sy: randomBetween(0.3, 0.6),
      sz: randomBetween(0.4, 0.8),
      ry: randomBetween(0, FULL_TURN),
    });
  }
}

function createWater({ x, z, r }) {
  const material = new THREE.MeshStandardMaterial({
    color: 0x0c2228,
    roughness: 0.1,
    metalness: 0.3,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const water = new THREE.Mesh(new THREE.CircleGeometry(r * 0.85, 48).rotateX(-Math.PI / 2), material);
  water.position.set(x, 0.06, z);
  water.renderOrder = 1;
  return water;
}
