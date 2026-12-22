// A status taking hold of a body: a short burst in its colour.
import * as THREE from 'three';
import { THEME } from '../../theme.js';
import { randomBetween } from '../random.js';

const IS_DARK = THEME.id === 'dark';
const FULL_TURN = 6.283; // radians
const QUARRY_MOTES = 14;

// By the names the server gives them.
const BURSTS = {
  mark: IS_DARK ? burstDarkMark : burstMark,
  ign: burstIntoFlame,
  chill: burstChill,
  frz: burstFreeze,
  unchill: shakeOffChill,
  hunt: closeQuarryRing,
};

export function burstStatus(fx, place, status) {
  BURSTS[status]?.(fx, place);
}

function burstDarkMark(fx, place) {
  fx.light.markBurst(place, null);
  fx.earth.vfx.rally({ x: place.x, z: place.z }, 'mark');
}

function burstMark(fx, { x, z }) {
  fx.shock(new THREE.Vector3(x, 0, z), 1.6, 0x8aa4ff);
  for (let count = 0; count < 14; count++) addMarkSpark(fx, x, z);
}

function burstIntoFlame(fx, place) {
  for (let count = 0; count < 16; count++) addFlame(fx, place);
}

function burstChill(fx, place) {
  for (let count = 0; count < 14; count++) addColdPuff(fx, place);
}

function burstFreeze(fx, place) {
  for (let count = 0; count < 26; count++) addIceSplinter(fx, place);
  for (let count = 0; count < 6; count++) addIceGlint(fx, place);
}

// The Bitter Remedy's.
function shakeOffChill(fx, place) {
  for (let count = 0; count < 12; count++) addGreenMote(fx, place);
}

// Power Shot marks the party's quarry (shared/sim/party.js): a red-gold ring closing in over its head.
function closeQuarryRing(fx, place) {
  const height = (place.y || 1) + 1.1;
  for (let index = 0; index < QUARRY_MOTES; index++) {
    const angle = (index / QUARRY_MOTES) * FULL_TURN;
    addQuarryMote(fx, { x: place.x, y: height, z: place.z, angle });
  }
}

function addMarkSpark(fx, x, z) {
  fx.add.spawn(
    x,
    2.2,
    z,
    randomBetween(-1, 1),
    randomBetween(0, 1),
    randomBetween(-1, 1),
    randomBetween(0.2, 0.4),
    0.1,
    0.02,
    [0.85, 0.9, 1, 1],
    [0.5, 0.6, 1, 0],
  );
}

function addFlame(fx, { x, y, z }) {
  fx.add.spawn(
    x + randomBetween(-0.2, 0.2),
    y + randomBetween(-0.3, 0.3),
    z + randomBetween(-0.2, 0.2),
    randomBetween(-0.6, 0.6),
    randomBetween(0.8, 2.2),
    randomBetween(-0.6, 0.6),
    randomBetween(0.3, 0.6),
    randomBetween(0.2, 0.35),
    0.04,
    [1, 0.62, 0.22, 0.9],
    [0.9, 0.15, 0.02, 0],
  );
}

function addColdPuff(fx, { x, y, z }) {
  fx.norm.spawn(
    x + randomBetween(-0.3, 0.3),
    y + randomBetween(-0.4, 0.4),
    z + randomBetween(-0.3, 0.3),
    randomBetween(-0.4, 0.4),
    randomBetween(-0.2, 0.4),
    randomBetween(-0.4, 0.4),
    randomBetween(0.5, 0.9),
    0.12,
    0.3,
    [0.82, 0.88, 0.9, 0.7],
    [0.75, 0.84, 0.88, 0],
  );
}

function addIceSplinter(fx, { x, y, z }) {
  fx.norm.spawn(
    x,
    y,
    z,
    randomBetween(-2, 2),
    randomBetween(0, 2.5),
    randomBetween(-2, 2),
    randomBetween(0.4, 0.8),
    randomBetween(0.08, 0.16),
    0.02,
    [0.86, 0.92, 0.95, 0.95],
    [0.7, 0.8, 0.86, 0],
    7,
  );
}

function addIceGlint(fx, { x, y, z }) {
  fx.add.spawn(
    x + randomBetween(-0.3, 0.3),
    y + randomBetween(-0.4, 0.6),
    z + randomBetween(-0.3, 0.3),
    0,
    0,
    0,
    randomBetween(0.15, 0.3),
    0.18,
    0.02,
    [0.9, 0.95, 1, 0.8],
    [0.6, 0.75, 0.9, 0],
  );
}

function addGreenMote(fx, { x, y, z }) {
  fx.add.spawn(
    x + randomBetween(-0.3, 0.3),
    y + randomBetween(-0.3, 0.5),
    z + randomBetween(-0.3, 0.3),
    randomBetween(-0.3, 0.3),
    randomBetween(0.6, 1.4),
    randomBetween(-0.3, 0.3),
    randomBetween(0.4, 0.7),
    randomBetween(0.06, 0.12),
    0.02,
    [0.6, 1, 0.55, 0.85],
    [0.3, 0.8, 0.3, 0],
  );
}

function addQuarryMote(fx, { x, y, z, angle }) {
  fx.add.spawn(
    x + Math.cos(angle) * 0.9,
    y,
    z + Math.sin(angle) * 0.9,
    -Math.cos(angle) * 1.4,
    0,
    -Math.sin(angle) * 1.4,
    0.45,
    0.12,
    0.03,
    [1, 0.55, 0.2, 1],
    [0.9, 0.2, 0.1, 0],
  );
}
