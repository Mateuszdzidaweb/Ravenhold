// Pines and cypresses, with needles on cards.
import * as THREE from 'three';
import { Batch } from '../builder.js';
import { addLeafCards } from './leaf-cards.js';
import { addLimb, traceLimb } from './limbs.js';
import { random, randomBetween } from './sequence.js';

const TAU = Math.PI * 2;
const BRANCHES = 6; // in each ring of a pine
const CYPRESS_TUFTS = 26;

// Rings of branches up a straight trunk, shorter towards the top.
export function createPine({ x, z, scale }, materials, tint) {
  const batch = new Batch();
  const foot = new THREE.Vector3(x, 0, z);
  const height = 9 * scale;
  const crown = createCrown(foot, height);
  const trunk = traceLimb(foot, new THREE.Vector3(0, 1, 0), { length: height, bends: 5, bend: 0.03 });
  addLimb(batch, materials.bark, { points: trunk, from: 0.25 * scale, to: 0.04 });
  const needles = { ...tint, hue: tint.hue + 0.06, light: tint.light * 0.8 };
  for (let y = 1.8 * scale; y < height - 0.4; y += randomBetween(0.45, 0.65) * scale) {
    const length = ((height - y) / height) * 3.0 * scale + 0.4;
    addPineRing(batch, materials, { foot, y, length, scale, crown }, needles);
  }
  const top = foot.clone().setY(height - 0.3);
  const topNeedles = { ...needles, light: tint.light * 0.85 };
  addLeafCards(batch, materials.needle, top, { crown, count: 4, spread: 0.3, size: 0.8 }, topNeedles);
  return batch;
}

function addPineRing(batch, materials, { foot, y, length, scale, crown }, needles) {
  const start = foot.clone().setY(y);
  const cluster = { crown, count: 3, spread: length * 0.35, size: length * 0.75 + 0.3 };
  for (let index = 0; index < BRANCHES; index++) {
    const angle = (index / BRANCHES) * TAU + y * 1.7;
    const direction = new THREE.Vector3(Math.cos(angle), randomBetween(-0.25, 0.05), Math.sin(angle));
    const points = traceLimb(start, direction, { length, bends: 2, bend: 0.1, droop: 0.12 });
    addLimb(batch, materials.bark, { points, from: 0.04 * scale, to: 0.015 });
    addLeafCards(batch, materials.needle, points[1].clone().lerp(points[2], 0.4), cluster, needles);
  }
}

// A short trunk under a flame-shaped crown.
export function createCypress({ x, z, scale }, materials, tint) {
  const batch = new Batch();
  const foot = new THREE.Vector3(x, 0, z);
  const height = 6.5 * scale;
  const crown = createCrown(foot, height);
  addLimb(batch, materials.bark, { points: [foot, foot.clone().setY(1.5)], from: 0.16, to: 0.12 });
  const needles = { ...tint, hue: tint.hue + 0.08, light: tint.light * 0.7 };
  for (let count = 0; count < CYPRESS_TUFTS; count++) {
    const share = random(); // of the way up
    const spread = Math.sin(Math.min(1, share * 1.15) * Math.PI) * 0.75 * scale + 0.15;
    const center = new THREE.Vector3(
      x + randomBetween(-0.15, 0.15),
      1.0 + share * (height - 1.0),
      z + randomBetween(-0.15, 0.15),
    );
    addLeafCards(batch, materials.needle, center, { crown, count: 4, spread, size: 0.9 * scale }, needles);
  }
  return batch;
}

function createCrown(foot, height) {
  return { center: foot.clone().setY(height * 0.55), radius: height * 0.5 };
}
