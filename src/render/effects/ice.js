// Ice breaking: spikes out of the ground, Ice Shot's splinters, and an ice golem chipped and shattered.
import * as THREE from 'three';
import { randomBetween } from '../random.js';

const FULL_TURN = 6.28; // radians
const SPIKE_TIME = 1.4; // seconds
const SPIKE_OPACITY = 0.85;
const SINK_START = 0.7; // the part of its time after which a spike sinks back

// A ring of spikes bursting from the ground (Frost Nova, a sprung Frost Trap).
export function addIceSpikes(fx, center, radius, count = 14) {
  for (let index = 0; index < count; index++) {
    const angle = (index / count) * FULL_TURN + randomBetween(-0.15, 0.15);
    const distance = radius * randomBetween(0.55, 1);
    const x = center.x + Math.cos(angle) * distance;
    const z = center.z + Math.sin(angle) * distance;
    addIceSpike(fx, x, z);
  }
}

function addIceSpike(fx, x, z) {
  const height = randomBetween(0.6, 1.2);
  const material = new THREE.MeshStandardMaterial({
    color: 0xc8dce6,
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: SPIKE_OPACITY,
    flatShading: true,
  });
  const spike = new THREE.Mesh(new THREE.ConeGeometry(randomBetween(0.12, 0.2), height, 5), material);
  spike.position.set(x, 0, z);
  spike.rotation.set(randomBetween(-0.3, 0.3), 0, randomBetween(-0.3, 0.3));
  fx.scene.add(spike);
  fx.transients.push({
    obj: spike,
    t: 0,
    dur: SPIKE_TIME,
    onUpdate: progress => {
      const growth = Math.min(1, progress * 8);
      const sinking = Math.max(0, progress - SINK_START);
      spike.scale.set(1, growth, 1);
      spike.position.y = (height / 2) * growth - sinking * 2 * height;
      material.opacity = SPIKE_OPACITY * (1 - sinking / 0.3);
    },
  });
}

// Splinters flying on from `at`, away from `from`. `spread`: half the cone's angle, in radians; π for all round.
export function addIceSplinters(fx, from, at, { reach = 6, spread = 0.5 } = {}) {
  const ahead = at.clone().sub(from).setY(0).normalize();
  const splinters = spread > 1 ? 60 : 30;
  for (let count = 0; count < splinters; count++) {
    const angle = randomBetween(-spread, spread);
    const directionX = ahead.x * Math.cos(angle) - ahead.z * Math.sin(angle);
    const directionZ = ahead.x * Math.sin(angle) + ahead.z * Math.cos(angle);
    addSplinter(fx, at, { directionX, directionZ, reach });
  }
  for (let count = 0; count < 6; count++) addSplinterGlint(fx, at);
}

function addSplinter(fx, { x, y, z }, { directionX, directionZ, reach }) {
  const speed = randomBetween(6, 14);
  fx.norm.spawn(
    x,
    y,
    z,
    directionX * speed,
    randomBetween(0, 1.5),
    directionZ * speed,
    reach / speed,
    randomBetween(0.08, 0.14),
    0.03,
    [0.86, 0.92, 0.95, 0.95],
    [0.7, 0.8, 0.86, 0],
    2,
    0.5,
  );
}

function addSplinterGlint(fx, { x, y, z }) {
  fx.add.spawn(
    x,
    y,
    z,
    randomBetween(-1, 1),
    randomBetween(0, 1),
    randomBetween(-1, 1),
    randomBetween(0.15, 0.3),
    0.2,
    0.02,
    [0.9, 0.95, 1, 0.7],
    [0.6, 0.75, 0.9, 0],
  );
}

// An ice golem hit: chips instead of blood.
export function addIceChips(fx, { x, y, z }, chips = 10) {
  for (let count = 0; count < chips; count++) {
    fx.norm.spawn(
      x,
      y,
      z,
      randomBetween(-2, 2),
      randomBetween(0.8, 3),
      randomBetween(-2, 2),
      randomBetween(0.35, 0.7),
      randomBetween(0.06, 0.12),
      0.03,
      [0.82, 0.94, 1, 1],
      [0.6, 0.85, 1, 0],
      9,
      0.3,
    );
  }
}

// An ice golem's end. `size`: its scale.
export function shatterIce(fx, place, size = 1) {
  for (let count = 0; count < 46 * size; count++) addShard(fx, place, size);
  for (let count = 0; count < 16 * size; count++) addShardGlint(fx, place, size);
  for (let count = 0; count < 10 * size; count++) addFrostPuff(fx, place, size);
}

function addShard(fx, { x, z }, size) {
  const angle = Math.random() * FULL_TURN;
  const speed = randomBetween(1.5, 5) * Math.sqrt(size);
  fx.norm.spawn(
    x + randomBetween(-0.3, 0.3) * size,
    randomBetween(0.3, 1.8) * size,
    z + randomBetween(-0.3, 0.3) * size,
    Math.cos(angle) * speed,
    randomBetween(1, 4.5),
    Math.sin(angle) * speed,
    randomBetween(0.6, 1.2),
    randomBetween(0.1, 0.22) * Math.sqrt(size),
    0.04,
    [0.78, 0.92, 1, 1],
    [0.55, 0.8, 1, 0],
    10,
    0.4,
  );
}

function addShardGlint(fx, { x, z }, size) {
  fx.add.spawn(
    x + randomBetween(-0.5, 0.5) * size,
    randomBetween(0.4, 2) * size,
    z + randomBetween(-0.5, 0.5) * size,
    randomBetween(-1.5, 1.5),
    randomBetween(0.5, 2),
    randomBetween(-1.5, 1.5),
    randomBetween(0.3, 0.6),
    randomBetween(0.08, 0.16),
    0.02,
    [0.7, 0.9, 1, 1],
    [0.3, 0.6, 1, 0],
    2,
  );
}

function addFrostPuff(fx, { x, z }, size) {
  fx.norm.spawn(
    x + randomBetween(-0.6, 0.6) * size,
    randomBetween(0.2, 1) * size,
    z + randomBetween(-0.6, 0.6) * size,
    randomBetween(-0.6, 0.6),
    randomBetween(0.1, 0.5),
    randomBetween(-0.6, 0.6),
    randomBetween(1.2, 2),
    randomBetween(0.5, 0.9) * size,
    randomBetween(1.4, 2.2) * size,
    [0.88, 0.95, 1, 0.3],
    [0.88, 0.95, 1, 0],
    0,
    0.6,
  );
}
