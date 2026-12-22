// Bursts with some weight: an explosion, dust thrown up by a landing, and a power flaring up round someone.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { setFlash } from './flash.js';
import { toParticleColor } from './particles.js';
import { addShockRing } from './shock-rings.js';

const FULL_TURN = 6.28; // radians
const FLARE_MOTES = 50;

export function explode(fx, { x, z }, color) {
  const tint = new THREE.Color(color);
  for (let count = 0; count < 70; count++) addFireball(fx, x, z, tint);
  for (let count = 0; count < 25; count++) addSmoke(fx, x, z);
  setFlash(fx, { x, y: 1.5, z }, color, 40);
}

export function throwUpDust(fx, place, radius) {
  for (let count = 0; count < 50; count++) addDust(fx, place, radius);
}

export function flareUp(fx, place, color) {
  const tint = new THREE.Color(color);
  for (let index = 0; index < FLARE_MOTES; index++) {
    const angle = (index / FLARE_MOTES) * FULL_TURN;
    addFlareMote(fx, place, { angle, tint });
  }
  addShockRing(fx, place, { radius: 3, color });
}

function addFireball(fx, x, z, tint) {
  fx.add.spawn(
    x,
    0.5,
    z,
    randomBetween(-5, 5),
    randomBetween(1, 6),
    randomBetween(-5, 5),
    randomBetween(0.3, 0.7),
    randomBetween(0.4, 0.8),
    0.1,
    [1, 0.8, 0.4, 1],
    [tint.r, tint.g * 0.4, 0, 0],
    4,
    2,
  );
}

function addSmoke(fx, x, z) {
  fx.norm.spawn(
    x,
    0.5,
    z,
    randomBetween(-2, 2),
    randomBetween(1, 3),
    randomBetween(-2, 2),
    randomBetween(1, 2),
    0.6,
    2,
    [0.25, 0.22, 0.2, 0.6],
    [0.4, 0.4, 0.4, 0],
    -0.3,
    1,
  );
}

function addDust(fx, { x, z }, radius) {
  const angle = Math.random() * FULL_TURN;
  const speed = randomBetween(2, 6);
  fx.norm.spawn(
    x + Math.cos(angle) * radius * 0.3,
    0.2,
    z + Math.sin(angle) * radius * 0.3,
    Math.cos(angle) * speed,
    randomBetween(1, 3),
    Math.sin(angle) * speed,
    randomBetween(0.8, 1.5),
    randomBetween(0.4, 0.7),
    randomBetween(1.2, 2),
    [0.42, 0.38, 0.32, 0.6],
    [0.35, 0.32, 0.28, 0],
    2,
    2.5,
  );
}

function addFlareMote(fx, { x, z }, { angle, tint }) {
  fx.add.spawn(
    x + Math.cos(angle) * 0.5,
    0.2,
    z + Math.sin(angle) * 0.5,
    Math.cos(angle) * 2.5,
    randomBetween(1, 3),
    Math.sin(angle) * 2.5,
    randomBetween(0.5, 0.9),
    0.3,
    0.05,
    toParticleColor(tint, 1),
    toParticleColor(tint, 0),
    0,
    2,
  );
}
