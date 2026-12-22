// Loose stones on the dirt roads (Dark fantasy), half sunk, mostly along the edges and in the middle.
import * as THREE from 'three';
import { DIRT_PATHS } from '../../../../shared/world.js';
import { THEME } from '../../../theme.js';
import { createSequence } from '../../random.js';
import { PEBBLE, projectFromThreeSides } from '../stones.js';
import { isCartRoad, walkRoad } from './road-lines.js';

const STEP = 1.1; // metres along a road between chances for a stone
const CHUNK = 20; // metres: the stones are drawn chunk by chunk, so those off the screen are not

// `random` is a sequence of their own, so the trees and the rest of the world stay where they are.
export function addRoadStones({ textures, world }) {
  if (THEME.id !== 'dark' || !textures.rockP) return;
  const random = createSequence(911);
  const between = (min, max) => min + random() * (max - min);
  const chunks = new Map();
  for (const road of DIRT_PATHS) {
    walkRoad(road, STEP, (x, z, segment) => {
      const stone = pickStone(random, between, segment);
      if (!stone) return;
      const stoneX = x + segment.nx * stone.aside + between(-0.3, 0.3);
      const stoneZ = z + segment.nz * stone.aside + between(-0.3, 0.3);
      const radius = random() < 0.12 ? between(0.18, 0.32) : between(0.05, 0.16);
      const key = Math.floor(stoneX / CHUNK) + ':' + Math.floor(stoneZ / CHUNK);
      if (!chunks.has(key)) chunks.set(key, []);
      chunks.get(key).push({ x: stoneX, z: stoneZ, radius });
    });
  }
  const rock = new THREE.MeshStandardMaterial({ map: textures.rockP.map, color: 0x9a948a, roughness: 0.92 });
  const material = projectFromThreeSides(rock, 0.9);
  for (const stones of chunks.values()) {
    world.town.add(createStones(stones, material, between));
  }
}

// How many metres to the side of the road's middle a stone lies, or null for no stone here.
function pickStone(random, between, segment) {
  const isWide = isCartRoad(segment);
  if (random() > (isWide ? 0.3 : 0.1)) return null;
  const side = random() < 0.5 ? -1 : 1;
  const chance = random();
  if (chance < 0.55) return { aside: side * segment.h * between(0.6, 1.05) };
  if (chance < 0.8 && isWide) return { aside: side * between(0.6, 0.95) }; // in a rut
  return { aside: between(-0.8, 0.8) * segment.h };
}

function createStones(stones, material, between) {
  const mesh = new THREE.InstancedMesh(PEBBLE, material, stones.length);
  const placed = new THREE.Object3D();
  stones.forEach(({ x, z, radius }, index) => {
    placed.position.set(x, -radius * 0.25, z);
    placed.rotation.set(between(-0.3, 0.3), between(0, 6.3), between(-0.3, 0.3));
    placed.scale.set(radius * between(0.8, 1.3), radius, radius * between(0.8, 1.3));
    placed.updateMatrix();
    mesh.setMatrixAt(index, placed.matrix);
  });
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}
