// Crystals bursting out of a point in every direction, then breaking up (an Ice Shot landing, the last hail arrow).
import * as THREE from 'three';
import { easeOut } from '../easing.js';
import { randomBetween } from '../random.js';
import { flashCold, GLINT, GLINT_END } from './cold-light.js';
import { createCrystalMesh, drawCrystal, pointAlong } from './crystals.js';
import { throwSplinters } from './splinters.js';

const TAU = Math.PI * 2;
const GROW_TIME = 0.1; // seconds
const BREAKING = 0.72; // the part of its life after which it breaks up
const GLINTS = 16;

// `size`: 1 for an ordinary one. `life`: seconds.
export function burstIntoCrystals(frost, center, { count, size, life }) {
  const crystals = createSpray(count, size);
  const mesh = createCrystalMesh(count);
  const { material } = mesh;
  const { opacity } = material;
  const at = new THREE.Vector3();
  const shown = { turn: null, height: 0, width: 0 };
  const step = progress => {
    const grown = easeOut(Math.min(1, (progress * life) / GROW_TIME));
    const broken = Math.max(0, (progress - BREAKING) / (1 - BREAKING));
    for (let index = 0; index < crystals.length; index++) {
      const { direction, turn, height, width } = crystals[index];
      shown.turn = turn;
      shown.height = height * grown * (1 - broken);
      shown.width = width * shown.height;
      at.copy(center).addScaledVector(direction, shown.height * 0.45);
      drawCrystal(mesh, index, at, shown);
    }
    mesh.instanceMatrix.needsUpdate = true;
    material.opacity = opacity * (1 - broken * 0.6);
  };
  frost._run(mesh, life, step, [material, mesh]);
  throwGlints(frost.fx, center);
  flashCold(frost.fx, center, 16 * size);
  const middle = center.clone();
  const splinters = { count: 10 + Math.round(6 * size), reach: 1.3 * size };
  setTimeout(() => throwSplinters(frost, middle, [splinters]), life * 700);
}

function createSpray(count, size) {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * TAU + randomBetween(-0.3, 0.3);
    const rise = randomBetween(-0.15, 1.0);
    const flat = Math.cos(rise);
    const direction = new THREE.Vector3(Math.cos(angle) * flat, Math.sin(rise), Math.sin(angle) * flat);
    const height = randomBetween(0.35, 0.7) * size;
    return { direction, turn: pointAlong(direction), height, width: 0.45 * randomBetween(0.5, 0.9) };
  });
}

function throwGlints(fx, { x, y, z }) {
  for (let count = 0; count < GLINTS; count++) {
    fx.add.spawn(
      x,
      y,
      z,
      randomBetween(-2, 2),
      randomBetween(-0.5, 2.5),
      randomBetween(-2, 2),
      randomBetween(0.25, 0.5),
      randomBetween(0.08, 0.16),
      0.03,
      GLINT,
      GLINT_END,
      3,
      2,
    );
  }
}
