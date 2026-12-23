// Crystals bursting up from the ground in a ring, or in rings one inside the other (Frost Nova, a sprung Frost Trap).
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { MIST_END } from './cold-light.js';
import { pointAlong, raiseCrystals } from './crystals.js';

const TAU = Math.PI * 2;
const CRYSTALS_PER_CLUSTER = 3;
const LAST_DELAY = 0.18; // seconds until the furthest come up
const WIDTH = 0.55; // the widest, as a share of the height
const DUST = [0.88, 0.93, 0.96, 0.8];

// `count`: the clusters in a ring. `life`: seconds.
export function raiseSpikes(frost, center, { radius, count = 14, rings = 1, life = 1.8 }) {
  const crystals = [];
  for (let ring = 0; ring < rings; ring++) {
    for (let index = 0; index < count; index++) {
      const angle = ((index + ring * 0.5) / count) * TAU + randomBetween(-0.12, 0.12);
      const distance = radius * pickRing(ring, rings) * randomBetween(0.9, 1.05);
      addCluster(crystals, center, { angle, distance, radius });
    }
  }
  raiseCrystals(frost, crystals, { life, growTime: 0.12, sinkDepth: 0.8 });
  throwUpIceDust(frost.fx, center, radius, count * rings);
}

// How far out it is, as a share of the radius.
function pickRing(ring, rings) {
  if (rings === 1) return randomBetween(0.6, 1);
  return 0.45 + (0.55 * ring) / (rings - 1);
}

// A main crystal and smaller ones, leaning out.
function addCluster(crystals, center, { angle, distance, radius }) {
  const x = center.x + Math.cos(angle) * distance;
  const z = center.z + Math.sin(angle) * distance;
  const share = distance / radius;
  for (let index = 0; index < CRYSTALS_PER_CLUSTER; index++) {
    const isMain = index === 0;
    const outward = randomBetween(0.25, 0.7);
    const lean = new THREE.Vector3(
      Math.cos(angle) * outward + randomBetween(-0.25, 0.25),
      1,
      Math.sin(angle) * outward + randomBetween(-0.25, 0.25),
    );
    crystals.push({
      x: x + randomBetween(-0.15, 0.15),
      z: z + randomBetween(-0.15, 0.15),
      turn: pointAlong(lean.normalize()),
      height: (isMain ? randomBetween(0.7, 1.1) : randomBetween(0.35, 0.6)) * (0.75 + 0.5 * share),
      width: WIDTH * (isMain ? 1 : randomBetween(0.5, 0.75)),
      delay: share * LAST_DELAY,
    });
  }
}

function throwUpIceDust(fx, center, radius, count) {
  for (let index = 0; index < count; index++) {
    const angle = Math.random() * TAU;
    const distance = radius * randomBetween(0.4, 1);
    fx.norm.spawn(
      center.x + Math.cos(angle) * distance,
      0.2,
      center.z + Math.sin(angle) * distance,
      Math.cos(angle) * randomBetween(0.5, 1.5),
      randomBetween(1, 2.5),
      Math.sin(angle) * randomBetween(0.5, 1.5),
      randomBetween(0.5, 0.9),
      randomBetween(0.12, 0.22),
      0.4,
      DUST,
      MIST_END,
      3,
      1,
    );
  }
}
