// Shock on an enemy: the stacks gathering on it, the moment it is full and stuns, and the hit that lets it all out.
// `body`: see places.js.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { crawlRound, CRAWLING } from './crawling-arcs.js';
import { GROUND, halfWidthOf, heightOf, placeRound } from './places.js';
import { SPARK, throwSparks } from './sparks.js';
import { burstFromHit } from './strikes.js';

const TAU = Math.PI * 2;
const FULL = 5; // stacks

const SMALL_ARC = { w: 0.014, life: 0.06, br: 0, rough: 0.34, every: 1, a: 0.9 };
const FULL_ARC = { w: 0.022, life: 0.09, br: 1, rough: 0.25, every: 1 };
const BOLT_ONTO_IT = { w: 0.05, life: 0.18, br: 2, rough: 0.16, flash: 18 };

const CIRCLING_END = [0.55, 0.65, 1, 0.6];
const CIRCLING = [0.9, 0.95, 1, 1];
const STACK_SPARK = { sideways: 1.2, rise: [-0.5, 1.2], life: [0.08, 0.18], size: [0.05, 0.08], drag: 5 };
const CHARGED_SPARK = {
  sideways: 0.6,
  rise: [0.2, 1.4],
  life: [0.1, 0.22],
  size: [0.06, 0.1],
  drag: 4,
  color: [0.92, 0.96, 1, 1],
  end: [0.45, 0.6, 1, 0],
};
const BURST_SPARKS = { sideways: 3, rise: [0, 3], life: [0.12, 0.3], size: [0.05, 0.09], drag: 8, color: SPARK };

const start = new THREE.Vector3();
const end = new THREE.Vector3();

// Called each frame: sparks and small arcs, more with each stack, and once full an arc to the ground now and then.
export function crackleWithStacks(light, place, body, { dt, stacks }) {
  const height = heightOf(body);
  const radius = halfWidthOf(body) * 0.9;
  circleWithStacks(light, place, { stacks, height, radius });
  if (Math.random() < dt * (1.5 + stacks * 1.6)) {
    crawlRound(light, place, { radius, height: [0.25, height * 0.85], turn: [0.5, 1.6], climb: 0.3 }, SMALL_ARC);
  }
  if (Math.random() < dt * stacks * 4) sparkOverBody(light.fx, place, radius, [0.3, height * 0.9], STACK_SPARK);
  if (stacks >= FULL && Math.random() < dt * 1.2) arcIntoGround(light, place, height);
}

// One light for each stack, to be counted; whiter and bigger when full.
function circleWithStacks({ fx, uTime }, { x, z }, { stacks, height, radius }) {
  const time = uTime.value;
  const distance = radius * 1.25 + 0.15;
  const size = stacks >= FULL ? 0.12 : 0.085;
  for (let index = 0; index < stacks; index++) {
    const angle = time * 3.2 + (index * TAU) / stacks;
    const y = height * 0.62 + Math.sin(time * 5 + index) * 0.06;
    const lightX = x + Math.cos(angle) * distance;
    const lightZ = z + Math.sin(angle) * distance;
    fx.add.spawn(lightX, y, lightZ, 0, 0, 0, 0.05, size, 0.02, CIRCLING, CIRCLING_END, 0);
  }
}

function sparkOverBody(fx, { x, z }, radius, [lowest, highest], look) {
  const place = {
    x: x + randomBetween(-radius, radius),
    y: randomBetween(lowest, highest),
    z: z + randomBetween(-radius, radius),
  };
  throwSparks(fx, place, 1, look);
}

function arcIntoGround(light, { x, z }, height) {
  const angle = randomBetween(0, TAU);
  start.set(x, height * randomBetween(0.4, 0.8), z);
  end.set(x + Math.cos(angle) * randomBetween(0.6, 1.1), GROUND, z + Math.sin(angle) * randomBetween(0.6, 1.1));
  light.bolt(start, end, FULL_ARC);
}

// Called each frame while it is stunned: arcs caging it from head to foot, and a blue flicker on the ground.
export function cageInArcs(light, place, body, dt) {
  const height = heightOf(body);
  const radius = halfWidthOf(body) * 1.05;
  if (Math.random() < dt * 16) arcHeadToFoot(light, place, height, radius);
  if (Math.random() < dt * 10) {
    crawlRound(light, place, { radius, height: [0.3, height], turn: [1.2, 2.6], climb: 0.5 }, SMALL_ARC);
  }
  if (Math.random() < dt * 24) sparkOverBody(light.fx, place, radius, [0.2, height], CHARGED_SPARK);
  if (Math.random() < dt * 5) light.glow(place.x, place.z, 1.6 + radius, 0.25, 0.7);
}

function arcHeadToFoot(light, place, height, radius) {
  const angle = randomBetween(0, TAU);
  const footAngle = angle + randomBetween(-0.9, 0.9);
  placeRound(start, place, angle, radius * 0.6, height * randomBetween(0.85, 1.05));
  placeRound(end, place, footAngle, radius, randomBetween(0.05, height * 0.35));
  light.bolt(start, end, CRAWLING);
}

// The moment it is full: a bolt down onto it, arcs spilling off it, sparks.
export function burstIntoShock(light, { x, z }, body) {
  const height = heightOf(body);
  start.set(x + randomBetween(-0.3, 0.3), height + 2.6, z + randomBetween(-0.3, 0.3));
  light.bolt(start, end.set(x, height * 0.7, z), BOLT_ONTO_IT);
  start.set(x, height * 0.6, z);
  for (let index = 0; index < 4; index++) {
    const angle = (index / 4) * TAU + randomBetween(-0.4, 0.4);
    placeRound(end, start, angle, randomBetween(0.6, 1.1), GROUND);
    light.bolt(start, end, { w: 0.025, life: randomBetween(0.12, 0.2), br: 1, rough: 0.24 });
  }
  light.glow(x, z, 2, 0.35, 0.8);
  throwSparks(light.fx, start, 14, BURST_SPARKS);
}

// The next hit on it: arcs flung wide and into the ground.
export function dischargeShock(light, { x, z }, body) {
  const height = heightOf(body);
  const middle = new THREE.Vector3(x, height * 0.55, z);
  burstFromHit(light, middle, true);
  for (let index = 0; index < 6; index++) {
    const angle = (index / 6) * TAU + randomBetween(-0.3, 0.3);
    placeRound(end, middle, angle, randomBetween(1.3, 2.2), randomBetween(GROUND, height * 0.5));
    const flash = index === 0 ? 26 : 0;
    light.bolt(middle, end, { w: 0.035, life: randomBetween(0.14, 0.24), br: 2, rough: 0.2, flash });
  }
  light.glow(x, z, 3, 0.4, 1);
}
