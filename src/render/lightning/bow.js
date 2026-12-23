// Lightning on the archer's bow: gathering in the hand, running along the string, thrown ahead at the release, and
// crackling round the arrow in flight.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { lightUp } from './glow.js';
import { SPARK, SPARK_END, throwSparks } from './sparks.js';

const TAU = Math.PI * 2;
const NOCK_GAP = 0.05; // metres each arrow is above or below the pull point
const ARROW_LENGTH = 0.62; // metres

// These crackles are made again and again while they last. Where a look changes as the draw fills, it is changed in
// place, so that nothing is allocated each frame.
const stringLook = { w: 0.014, life: 0.05, br: 0, rough: 0.2, every: 1, a: 0.7 };
const nockLook = { w: 0.02, life: 0.05, br: 0, rough: 0.05, every: 1, a: 0.8 };
const pullLook = { w: 0.014, life: 0.06, br: 0, rough: 0.28, every: 1 };
const FLIGHT_ARC = { w: 0.016, life: 0.05, br: 0, rough: 0.3, every: 1 };

const STRING_SPARK = { sideways: 0.8, rise: [-0.4, 0.9], life: [0.08, 0.18], size: [0.04, 0.07], drag: 5 };
const NOCK_SPARK = {
  sideways: 0.3,
  rise: [-0.2, 0.3],
  life: [0.05, 0.1],
  size: [0.07, 0.1],
  drag: 4,
  end: [0.6, 0.7, 1, 0],
};
const GATHERED_SPARKS = {
  sideways: 1.5,
  rise: [-1, 1.5],
  life: [0.1, 0.2],
  size: 0.1,
  color: [0.95, 0.97, 1, 1],
};
const FLIGHT_SPARK = { sideways: 0.6, rise: [-0.6, 0.6], life: [0.1, 0.22], size: 0.08 };
const HEAVY_FLIGHT_SPARK = { ...FLIGHT_SPARK, size: 0.12 };
const PULLED_SPARK = [0.9, 0.94, 1, 1];
const PULLED_SPARK_END = [0.6, 0.7, 1, 0.5];

const start = new THREE.Vector3();
const end = new THREE.Vector3();

// Sparks and small arcs pulled into the hand for `seconds`, and a pop at the end. `place` may move meanwhile.
export function gatherInHand(light, place, seconds, size) {
  const step = progress => {
    if (Math.random() < 0.7) pullArc(light, place, size, progress);
    for (let count = 0; count < 2; count++) {
      pullSpark(light.fx, place, size);
    }
  };
  light._run(seconds, step, () => throwSparks(light.fx, place, 8, GATHERED_SPARKS));
}

function pullArc(light, { x, y, z }, size, progress) {
  const angle = randomBetween(0, TAU);
  const rise = randomBetween(-0.6, 0.8);
  const distance = randomBetween(0.25, 0.5) * size;
  start.set(x + Math.cos(angle) * distance, y + rise * distance, z + Math.sin(angle) * distance);
  pullLook.w = 0.014 + 0.012 * progress;
  light.bolt(start, end.set(x, y, z), pullLook);
}

function pullSpark(fx, { x, y, z }, size) {
  const angle = randomBetween(0, TAU);
  const rise = randomBetween(-0.6, 0.8);
  const distance = randomBetween(0.3, 0.6) * size;
  const speed = distance / randomBetween(0.15, 0.25);
  fx.add.spawn(
    x + Math.cos(angle) * distance,
    y + rise * distance,
    z + Math.sin(angle) * distance,
    -Math.cos(angle) * speed,
    -rise * speed,
    -Math.sin(angle) * speed,
    randomBetween(0.12, 0.2),
    0.07,
    0.03,
    PULLED_SPARK,
    PULLED_SPARK_END,
  );
}

// Lightning Arrow's draw: the string from its top nock to the pull point to its bottom nock (stringPts in
// meshy-hero.js), brighter and thicker as the draw fills (0 to 1).
export function lightString(light, top, pull, bottom, draw) {
  stringLook.a = 0.55 + 0.45 * draw;
  stringLook.w = 0.012 + 0.014 * draw;
  light.bolt(top, pull, stringLook);
  light.bolt(pull, bottom, stringLook);
  if (Math.random() < 0.6) throwSparks(light.fx, pull, 1, STRING_SPARK);
}

// Forked Volley's draw: two arrows of lightning, one above the other. `aim`: level, 1 long.
export function nockTwoArrows(light, pull, aim, draw) {
  nockLook.a = 0.5 + 0.5 * draw;
  for (let side = -1; side <= 1; side += 2) {
    const height = pull.y + side * NOCK_GAP;
    start.set(pull.x, height, pull.z);
    end.set(pull.x + aim.x * ARROW_LENGTH, height, pull.z + aim.z * ARROW_LENGTH);
    light.bolt(start, end, nockLook);
    if (Math.random() < 0.7) throwSparks(light.fx, end, 1, NOCK_SPARK);
  }
}

// Sparks thrown ahead at the release. `aim`: level, 1 long.
export function sparkOffBow(light, place, aim, isBig) {
  const { x, y, z } = place;
  const sparks = isBig ? 16 : 10;
  for (let count = 0; count < sparks; count++) {
    const speed = randomBetween(2, 6);
    light.fx.add.spawn(
      x,
      y,
      z,
      aim.x * speed + randomBetween(-1.2, 1.2),
      randomBetween(-0.4, 1.1),
      aim.z * speed + randomBetween(-1.2, 1.2),
      randomBetween(0.08, 0.2),
      randomBetween(0.05, 0.09),
      0.02,
      SPARK,
      SPARK_END,
      5,
    );
  }
  lightUp(light.fx, place, isBig ? 16 : 9);
  light.glow(x, z, isBig ? 1.6 : 1.1, 0.15, 0.6);
}

// Called each frame of its flight.
export function crackleInFlight(light, place, isHeavy) {
  if (Math.random() < (isHeavy ? 0.75 : 0.55)) {
    const reach = randomBetween(0.12, isHeavy ? 0.4 : 0.3);
    end.set(
      place.x + randomBetween(-reach, reach),
      place.y + randomBetween(-reach, reach),
      place.z + randomBetween(-reach, reach),
    );
    light.bolt(place, end, FLIGHT_ARC);
  }
  if (Math.random() < 0.6) throwSparks(light.fx, place, 1, isHeavy ? HEAVY_FLIGHT_SPARK : FLIGHT_SPARK);
}
