// The small puffs and sprinkles of play: blood, sparks, healing, footstep dust.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { toParticleColor } from './particles.js';

const FULL_TURN = 6.28; // radians

// Blunt or armoured things hit, and shots landing.
export function addSparks(fx, place, sparks = 8) {
  for (let count = 0; count < sparks; count++) addSpark(fx, place);
}

export function addBlood(fx, place, drops = 14) {
  for (let count = 0; count < drops; count++) addBloodDrop(fx, place);
}

// Something good or worth a look, off the ground at `place`.
export function addSparkle(fx, place, color) {
  const tint = new THREE.Color(color);
  for (let count = 0; count < 18; count++) addSparkleMote(fx, place, tint);
}

export function addHealing(fx, place) {
  for (let count = 0; count < 30; count++) addHealingMote(fx, place);
}

// Under running feet.
export function addFootDust(fx, place) {
  for (let count = 0; count < 2; count++) addDustPuff(fx, place);
}

// Someone leaving or arriving by magic.
export function addTravelMist(fx, place) {
  for (let count = 0; count < 25; count++) addMistPuff(fx, place);
}

function addSpark(fx, { x, y, z }) {
  fx.add.spawn(
    x,
    y,
    z,
    randomBetween(-3, 3),
    randomBetween(0, 3),
    randomBetween(-3, 3),
    randomBetween(0.15, 0.35),
    0.12,
    0.02,
    [1, 0.9, 0.6, 1],
    [1, 0.4, 0.1, 0],
    8,
  );
}

function addBloodDrop(fx, { x, y, z }) {
  fx.norm.spawn(
    x,
    y,
    z,
    randomBetween(-1.5, 1.5),
    randomBetween(0.5, 2.5),
    randomBetween(-1.5, 1.5),
    randomBetween(0.4, 0.8),
    randomBetween(0.12, 0.2),
    0.05,
    [0.45, 0.02, 0.02, 0.95],
    [0.25, 0, 0, 0],
    9,
    0.5,
  );
}

function addSparkleMote(fx, { x, z }, tint) {
  fx.add.spawn(
    x,
    0.3,
    z,
    randomBetween(-1, 1),
    randomBetween(1, 3),
    randomBetween(-1, 1),
    randomBetween(0.4, 0.8),
    0.15,
    0.03,
    toParticleColor(tint, 1),
    toParticleColor(tint, 0),
    3,
  );
}

function addHealingMote(fx, { x, y, z }) {
  const angle = Math.random() * FULL_TURN;
  const distance = randomBetween(0.2, 0.6);
  fx.add.spawn(
    x + Math.cos(angle) * distance,
    y + randomBetween(0, 0.4),
    z + Math.sin(angle) * distance,
    0,
    randomBetween(0.8, 1.8),
    0,
    randomBetween(0.6, 1.1),
    0.18,
    0.04,
    [0.4, 1, 0.5, 0.9],
    [0.2, 0.8, 0.3, 0],
  );
}

function addDustPuff(fx, { x, z }) {
  fx.norm.spawn(
    x + randomBetween(-0.15, 0.15),
    0.05,
    z + randomBetween(-0.15, 0.15),
    randomBetween(-0.3, 0.3),
    randomBetween(0.2, 0.5),
    randomBetween(-0.3, 0.3),
    randomBetween(0.5, 0.9),
    0.15,
    0.5,
    [0.55, 0.5, 0.42, 0.25],
    [0.55, 0.5, 0.42, 0],
    0,
    2,
  );
}

function addMistPuff(fx, { x, z }) {
  fx.norm.spawn(
    x + randomBetween(-0.4, 0.4),
    randomBetween(0.1, 1.6),
    z + randomBetween(-0.4, 0.4),
    randomBetween(-0.3, 0.3),
    randomBetween(0.1, 0.4),
    randomBetween(-0.3, 0.3),
    randomBetween(0.5, 1),
    0.3,
    0.9,
    [0.9, 0.85, 0.7, 0.3],
    [0.9, 0.85, 0.7, 0],
    0,
    1,
  );
}
