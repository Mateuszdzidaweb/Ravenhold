// Fires that go on: a patch of burning ground and a burning creature. Both are called each frame while they burn.
import { randomBetween } from '../random.js';
import { lightUp } from './embers.js';

const TAU = Math.PI * 2;

// Flames a second: for each square metre inside a patch, and for each metre of its rim.
const INNER_RATE = 2.6;
const RIM_RATE = 5;

const PATCH_SMOKE = [0.12, 0.1, 0.09, 0.35];
const BODY_SMOKE = [0.15, 0.13, 0.12, 0.35];
const SMOKE_END = [0.3, 0.3, 0.3, 0];

// Flames all through it, and a wall of flame round its rim. `strength`: 0 to 1, for catching and dying down.
export function burnPatch(fire, { x, z }, radius, { dt, strength }) {
  for (let due = dt * radius * radius * INNER_RATE * strength; due > 0; due--) {
    if (Math.random() < due) addInnerFlame(fire, x, z, radius);
  }
  for (let due = dt * TAU * radius * RIM_RATE * strength; due > 0; due--) {
    if (Math.random() < due) addRimFlame(fire, x, z, radius);
  }
  if (Math.random() < dt * 3 * strength) addPatchSmoke(fire.fx, x, z, radius);
  if (Math.random() < dt * 6) lightUp(fire.fx, { x, y: 1, z }, 12 * strength);
}

function addInnerFlame(fire, x, z, radius) {
  const angle = Math.random() * TAU;
  const distance = Math.sqrt(Math.random()) * radius * 0.85;
  fire.flame(
    x + Math.cos(angle) * distance,
    0.02,
    z + Math.sin(angle) * distance,
    randomBetween(0.45, 0.75),
    randomBetween(0.7, 1.3),
    randomBetween(0.5, 0.9),
    0,
    randomBetween(0.1, 0.5),
    0,
    0.2,
  );
}

function addRimFlame(fire, x, z, radius) {
  const angle = Math.random() * TAU;
  const distance = radius * randomBetween(0.92, 1.04);
  fire.flame(
    x + Math.cos(angle) * distance,
    0.02,
    z + Math.sin(angle) * distance,
    randomBetween(0.5, 0.8),
    randomBetween(1.1, 1.8),
    randomBetween(0.45, 0.8),
    0,
    randomBetween(0.2, 0.6),
    0,
    0.35,
  );
}

function addPatchSmoke(fx, x, z, radius) {
  fx.norm.spawn(
    x + randomBetween(-radius, radius) * 0.6,
    1.2,
    z + randomBetween(-radius, radius) * 0.6,
    randomBetween(-0.2, 0.2),
    randomBetween(0.5, 1),
    randomBetween(-0.2, 0.2),
    randomBetween(1.5, 2.5),
    0.6,
    1.8,
    PATCH_SMOKE,
    SMOKE_END,
    -0.05,
    0.4,
  );
}

// `halfWidth` and `height`: the body's, in metres.
export function burnBody(fire, place, { halfWidth, height, dt }) {
  if (Math.random() < dt * (10 + 14 * halfWidth)) addBodyFlame(fire, place, halfWidth, height);
  if (Math.random() < dt * 3) addBodySmoke(fire.fx, place, height);
}

function addBodyFlame(fire, { x, z }, halfWidth, height) {
  const angle = Math.random() * TAU;
  const distance = randomBetween(0, halfWidth * 0.7);
  fire.flame(
    x + Math.cos(angle) * distance,
    height * randomBetween(0.15, 0.7),
    z + Math.sin(angle) * distance,
    randomBetween(0.3, 0.5) * (0.6 + halfWidth),
    randomBetween(0.45, 0.8) * (0.5 + height * 0.4),
    randomBetween(0.3, 0.55),
    0,
    randomBetween(0.3, 0.8),
    0,
    0.25,
  );
}

function addBodySmoke(fx, { x, z }, height) {
  fx.norm.spawn(
    x,
    height + 0.2,
    z,
    randomBetween(-0.1, 0.1),
    randomBetween(0.5, 0.9),
    randomBetween(-0.1, 0.1),
    randomBetween(1, 1.8),
    0.25,
    0.7,
    BODY_SMOKE,
    SMOKE_END,
    -0.05,
    0.5,
  );
}
