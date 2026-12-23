// Lightning striking: from one enemy to the next, out of the sky, and what bursts out where it lands.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { GROUND, placeRound } from './places.js';
import { PALE_SPARK, STRIKE_SPARK, throwSparks } from './sparks.js';

const TAU = Math.PI * 2;
const SKY = 11; // metres

const SMALL_ARC = { w: 0.028, life: 0.1, br: 0, rough: 0.17 };
const ARC = { w: 0.055, life: 0.2, br: 2, rough: 0.17, flash: 18 };
const ARC_SPARKS = { sideways: 3, rise: [-1, 3], life: [0.1, 0.25], size: 0.1, drag: 6, color: PALE_SPARK };

const FIRST_BEAM = { w: 0.11, life: 0.22, br: 3, rough: 0.12, every: 0.035, flash: 28 };
const NEXT_BEAM = { w: 0.085, life: 0.18, br: 3, rough: 0.12, every: 0.035, flash: 20 };
const FLICKER = { w: 0.04, life: 0.14, br: 1, rough: 0.22, every: 0.03 };
const GLOWING_AIR = { w: 0.05, life: 0.45, br: 0, rough: 0.07, every: 0.09, a: 0.42 };

const SKY_BOLT = { w: 0.1, life: 0.32, br: 4, down: 0.7, rough: 0.12, every: 0.06, flash: 34 };
const SIDE_CHANNEL = { w: 0.035, life: 0.22, br: 1, rough: 0.2, a: 0.6 };
const OVER_GROUND = { w: 0.022, life: 0.14, br: 0, rough: 0.25 };
const GROUND_SPARKS = {
  sideways: 4,
  rise: [1, 5],
  life: [0.2, 0.45],
  size: [0.06, 0.12],
  drag: 9,
  color: STRIKE_SPARK,
};

const HIT_SPARKS = {
  sideways: 3,
  rise: [-0.5, 3],
  life: [0.12, 0.3],
  size: [0.06, 0.1],
  drag: 7,
  color: STRIKE_SPARK,
};

const end = new THREE.Vector3();

export function leapBetween(light, from, to, isSmall) {
  light.bolt(from, to, isSmall ? SMALL_ARC : ARC);
  if (isSmall) return;
  throwSparks(light.fx, to, 10, ARC_SPARKS);
  light.glow(to.x, to.z, 1.4, 0.18, 0.5);
}

// Lightning Arrow, which has no arrow: a thick bolt with a thinner one flickering over it, the air along it left
// glowing for a moment. `isFirst`: from the bow, not on from one enemy to the next.
export function shootBeam(light, from, to, isFirst) {
  light.bolt(from, to, isFirst ? FIRST_BEAM : NEXT_BEAM);
  light.bolt(from, to, FLICKER);
  light.bolt(from, to, GLOWING_AIR);
  burstFromHit(light, to, isFirst);
}

// Arcs every way out of the hit, and one into the ground.
export function burstFromHit(light, place, isHeavy) {
  const { x, y, z } = place;
  const size = isHeavy ? 1.3 : 1;
  for (let count = 0; count < 5; count++) {
    const angle = randomBetween(0, TAU);
    const length = randomBetween(0.5, 1.1) * size;
    const height = Math.max(0.05, y + randomBetween(-0.7, 0.4) * length);
    placeRound(end, place, angle, length, height);
    light.bolt(place, end, { w: 0.03, life: randomBetween(0.08, 0.14), br: 1, rough: 0.22 });
  }
  end.set(x + randomBetween(-0.4, 0.4), GROUND, z + randomBetween(-0.4, 0.4));
  light.bolt(place, end, { w: 0.04, life: 0.14, br: 1, flash: 20 * size });
  light.glow(x, z, 1.3 * size, 0.2, 0.6);
  throwSparks(light.fx, place, 12 * size, HIT_SPARKS);
}

// Onto the ground: a thick bolt with a thinner one beside it, arcs crawling away over the scorched earth.
export function strikeGround(light, { x, z }) {
  const top = new THREE.Vector3(x + randomBetween(-1.5, 1.5), SKY, z + randomBetween(-1.5, 1.5));
  const foot = new THREE.Vector3(x, GROUND, z);
  light.bolt(top, foot, SKY_BOLT);
  light.bolt(top, foot, SIDE_CHANNEL);
  light.glow(x, z, 3.2, 0.45, 1);
  throwSparks(light.fx, { x, y: 0.15, z }, 18, GROUND_SPARKS);
  for (let count = 0; count < 4; count++) {
    placeRound(end, foot, randomBetween(0, TAU), randomBetween(0.6, 1.6), GROUND);
    light.bolt(foot, end, OVER_GROUND);
  }
  light.fx.fire.scorch(foot, 0.8, 5, 0.25);
}
