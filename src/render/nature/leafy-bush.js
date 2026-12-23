// A bush of twigs and painted leaves.
import * as THREE from 'three';
import { Batch } from '../builder.js';
import { addLeafCards } from './leaf-cards.js';
import { addLimb } from './limbs.js';
import { randomBetween } from './sequence.js';

const TWIGS = 5;
const CLUSTERS = 4;
const FULL_TURN = 6.28; // radians

export function createLeafyBush({ x, z, scale }, materials, tint) {
  const batch = new Batch();
  const foot = new THREE.Vector3(x, 0, z);
  for (let count = 0; count < TWIGS; count++) {
    const angle = randomBetween(0, FULL_TURN);
    const end = new THREE.Vector3(Math.cos(angle) * 0.4 * scale, 0.6 * scale, Math.sin(angle) * 0.4 * scale);
    addLimb(batch, materials.bark, { points: [foot, end.add(foot)], from: 0.03, to: 0.015 });
  }
  const crown = { center: foot.clone().setY(0.5 * scale), radius: 0.9 * scale };
  const cluster = { crown, count: 10, spread: 0.5 * scale, size: 0.6 * scale };
  const leaves = { ...tint, light: tint.light * 0.95 };
  for (let count = 0; count < CLUSTERS; count++) {
    const angle = randomBetween(0, FULL_TURN);
    const center = new THREE.Vector3(
      Math.cos(angle) * 0.35 * scale,
      randomBetween(-0.1, 0.25) * scale,
      Math.sin(angle) * 0.35 * scale,
    );
    addLeafCards(batch, materials.leaf, center.add(crown.center), cluster, leaves);
  }
  return batch;
}
