// The four elements' marks: the flare in the hand as a skill is cast, what an element arrow leaves behind in flight,
// and how it lands.
import * as THREE from 'three';
import { THEME } from '../../theme.js';
import { randomBetween } from '../random.js';
import { flashAt } from './flash.js';
import { addArc } from './lightning-arcs.js';
import { toParticleColor } from './particles.js';

const IS_DARK = THEME.id === 'dark';
const FULL_TURN = 6.28; // radians
const CAST_MOTES = 18;
const CAST_COLORS = { fire: 0xffa04a, lightning: 0xb8c8ff, poison: 0xa8b04a, frost: 0xd4e4ec };
const PLAIN_CAST_COLOR = 0xffe2a0;
const HEAVY = 1.6; // times as much of everything when a heavy arrow lands

const TRAILS = { fire: trailFire, frost: trailFrost, lightning: trailLightning, poison: trailPoison };
const IMPACTS = { fire: hitWithFire, frost: hitWithFrost, lightning: hitWithLightning, poison: hitWithPoison };

// A short flare in the archer's hand.
export function castFlash(fx, place, element) {
  const color = new THREE.Color(CAST_COLORS[element] || PLAIN_CAST_COLOR);
  for (let index = 0; index < CAST_MOTES; index++) {
    const angle = (index / CAST_MOTES) * FULL_TURN;
    fx.add.spawn(
      place.x,
      place.y,
      place.z,
      Math.cos(angle) * 1.4,
      randomBetween(-0.3, 0.6),
      Math.sin(angle) * 1.4,
      randomBetween(0.2, 0.35),
      0.12,
      0.02,
      toParticleColor(color, 1),
      toParticleColor(color, 0),
      0,
      3,
    );
  }
  flashAt(fx, place, color, 10);
}

export function addElementTrail(fx, place, element, isHeavy) {
  const addTrail = TRAILS[element];
  if (!addTrail) return;
  for (let count = 0; count < (isHeavy ? 3 : 2); count++) addTrail(fx, place, isHeavy);
}

// `direction`: the arrow's, if it matters. In the Dark theme the particle kit (particle-kit.js) adds its own on top.
export function addElementImpact(fx, place, { element, isHeavy = false, direction = null }) {
  if (IS_DARK) fx.earth.vfx.elementHit(place, direction, element, isHeavy);
  IMPACTS[element]?.(fx, place, isHeavy);
}

function trailFire(fx, { x, y, z }, isHeavy) {
  fx.add.spawn(
    x + randomBetween(-0.04, 0.04),
    y,
    z + randomBetween(-0.04, 0.04),
    randomBetween(-0.2, 0.2),
    randomBetween(0.4, 1.1),
    randomBetween(-0.2, 0.2),
    randomBetween(0.25, 0.45),
    isHeavy ? randomBetween(0.22, 0.34) : randomBetween(0.14, 0.22),
    0.03,
    [1, 0.62, 0.22, 0.95],
    [0.85, 0.15, 0.02, 0],
  );
}

function trailLightning(fx, { x, y, z }) {
  fx.add.spawn(
    x + randomBetween(-0.12, 0.12),
    y + randomBetween(-0.12, 0.12),
    z + randomBetween(-0.12, 0.12),
    randomBetween(-1.5, 1.5),
    randomBetween(-1, 1),
    randomBetween(-1.5, 1.5),
    randomBetween(0.06, 0.14),
    0.07,
    0.02,
    [0.92, 0.95, 1, 1],
    [0.5, 0.6, 1, 0],
  );
}

function trailPoison(fx, { x, y, z }) {
  fx.norm.spawn(
    x,
    y,
    z,
    randomBetween(-0.1, 0.1),
    randomBetween(-0.6, -0.1),
    randomBetween(-0.1, 0.1),
    randomBetween(0.3, 0.55),
    randomBetween(0.07, 0.11),
    0.03,
    [0.6, 0.64, 0.22, 0.9],
    [0.4, 0.44, 0.12, 0],
    4,
  );
}

function trailFrost(fx, place) {
  fx.norm.spawn(
    place.x + randomBetween(-0.05, 0.05),
    place.y,
    place.z + randomBetween(-0.05, 0.05),
    randomBetween(-0.15, 0.15),
    randomBetween(-0.1, 0.15),
    randomBetween(-0.15, 0.15),
    randomBetween(0.35, 0.6),
    randomBetween(0.07, 0.12),
    0.02,
    [0.88, 0.93, 0.96, 0.85],
    [0.8, 0.86, 0.9, 0],
  );
  if (IS_DARK) trailIceDust(fx, place);
}

// glittering, off the crystal head
function trailIceDust(fx, { x, y, z }) {
  fx.add.spawn(
    x + randomBetween(-0.08, 0.08),
    y + randomBetween(-0.08, 0.08),
    z + randomBetween(-0.08, 0.08),
    randomBetween(-0.3, 0.3),
    randomBetween(-0.6, 0.1),
    randomBetween(-0.3, 0.3),
    randomBetween(0.2, 0.4),
    randomBetween(0.05, 0.1),
    0.02,
    [0.8, 0.92, 1, 1],
    [0.6, 0.8, 1, 0],
  );
}

function hitWithFire(fx, place, isHeavy) {
  const strength = isHeavy ? HEAVY : 1;
  for (let count = 0; count < 14 * strength; count++) {
    fx.add.spawn(
      place.x,
      place.y,
      place.z,
      randomBetween(-2, 2),
      randomBetween(0.5, 3),
      randomBetween(-2, 2),
      randomBetween(0.25, 0.5),
      randomBetween(0.2, 0.35),
      0.04,
      [1, 0.7, 0.3, 1],
      [0.9, 0.2, 0.02, 0],
      2,
      1.5,
    );
  }
  flashAt(fx, place, 0xff8a3a, 14 * strength);
}

function hitWithLightning(fx, place, isHeavy) {
  if (IS_DARK) {
    fx.light.hit(place, isHeavy);
    return;
  }
  for (let count = 0; count < 3; count++) {
    const angle = randomBetween(0, FULL_TURN);
    const x = Math.cos(angle) * randomBetween(0.5, 1.1);
    const y = randomBetween(-0.6, 0.3);
    const z = Math.sin(angle) * randomBetween(0.5, 1.1);
    addArc(fx, place, place.clone().add(new THREE.Vector3(x, y, z)), true);
  }
}

function hitWithPoison(fx, { x, y, z }, isHeavy) {
  for (let count = 0; count < 16 * (isHeavy ? HEAVY : 1); count++) {
    fx.norm.spawn(
      x,
      y,
      z,
      randomBetween(-1.6, 1.6),
      randomBetween(0.5, 2.2),
      randomBetween(-1.6, 1.6),
      randomBetween(0.4, 0.8),
      randomBetween(0.08, 0.14),
      0.04,
      [0.62, 0.66, 0.22, 0.95],
      [0.4, 0.44, 0.12, 0],
      7,
    );
  }
  fx.norm.spawn(x, y, z, 0, 0.3, 0, 0.9, 0.3, 1, [0.5, 0.54, 0.2, 0.35], [0.45, 0.48, 0.18, 0], 0, 1);
}

function hitWithFrost(fx, { x, y, z }, isHeavy) {
  for (let count = 0; count < 12 * (isHeavy ? HEAVY : 1); count++) {
    fx.norm.spawn(
      x,
      y,
      z,
      randomBetween(-2.5, 2.5),
      randomBetween(0, 2),
      randomBetween(-2.5, 2.5),
      randomBetween(0.3, 0.55),
      randomBetween(0.06, 0.11),
      0.02,
      [0.88, 0.94, 0.97, 0.95],
      [0.7, 0.8, 0.86, 0],
      6,
      1,
    );
  }
  fx.add.spawn(x, y, z, 0, 0, 0, 0.18, 0.5, 0.05, [0.85, 0.92, 1, 0.6], [0.6, 0.75, 0.9, 0]);
}
