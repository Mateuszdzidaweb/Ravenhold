// The smoke over the chimneys.
import * as THREE from 'three';
import { random } from '../world-random.js';

const BUSY = 7; // puffs a second, over the smithy
const QUIET = 2.5;

// Some houses have no fire lit.
export function pickSmokeRate(building) {
  if (building.chimneySmoke) return BUSY;
  return pickQuietSmoke(0.5);
}

export const pickQuietSmoke = chance => (random() < chance ? QUIET : 0);

// `top` is the chimney's top from the middle of the house.
export function addChimneySmoke(world, building, top, rate) {
  const pos = new THREE.Vector3(building.cx + top.x, top.y, building.cz + top.z);
  world.emitters.push({ type: 'smoke', zone: 'town', pos, rate });
}
