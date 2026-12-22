// What a gem adds where its arrow hits: a Pierce gem's ring and a Rot gem's burst of spores.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { toParticleColor } from './particles.js';

const RING_SHAPE = new THREE.RingGeometry(0.7, 1, 32);
const RING_SPARKS = 8;

// The arrow punching through: a ring bursts out round the shaft, facing the flight. Also where a Return gem's arrow
// turns, and round a warrior's blow.
export function addPierceRing(fx, place, { direction, color, radius = 0.9, duration = 0.28 }) {
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(1.8),
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(RING_SHAPE, material);
  ring.userData.sharedGeo = true;
  ring.position.copy(place);
  ring.lookAt(place.x + direction.x, place.y + direction.y, place.z + direction.z);
  fx.scene.add(ring);
  fx.transients.push({
    obj: ring,
    t: 0,
    dur: duration,
    onUpdate: progress => {
      const growth = 1 - (1 - progress) ** 2;
      ring.scale.setScalar(0.2 + growth * radius);
      material.opacity = 0.9 * (1 - progress);
    },
  });
  addRingSparks(fx, place, new THREE.Color(color));
}

function addRingSparks(fx, { x, y, z }, color) {
  for (let count = 0; count < RING_SPARKS; count++) {
    fx.add.spawn(
      x,
      y,
      z,
      randomBetween(-1.5, 1.5),
      randomBetween(-0.5, 1.5),
      randomBetween(-1.5, 1.5),
      randomBetween(0.15, 0.3),
      0.1,
      0.02,
      toParticleColor(color, 1),
      toParticleColor(color, 0),
      4,
    );
  }
}

// `stacks`: of poison on the enemy; the more, the bigger.
export function addRotBurst(fx, place, stacks = 1) {
  for (let count = 0; count < 8 + 5 * stacks; count++) addSpore(fx, place);
  for (let count = 0; count < 3 + 2 * stacks; count++) addSickGlint(fx, place);
  const { x, y, z } = place;
  const size = 0.35 + 0.08 * stacks;
  fx.norm.spawn(x, y - 0.2, z, 0, 0.25, 0, 0.8, size, 1.1, [0.4, 0.46, 0.16, 0.4], [0.35, 0.4, 0.14, 0], 0, 1);
}

function addSpore(fx, { x, y, z }) {
  fx.norm.spawn(
    x + randomBetween(-0.2, 0.2),
    y + randomBetween(-0.3, 0.3),
    z + randomBetween(-0.2, 0.2),
    randomBetween(-1.6, 1.6),
    randomBetween(0.2, 1.8),
    randomBetween(-1.6, 1.6),
    randomBetween(0.5, 0.9),
    randomBetween(0.1, 0.18),
    0.03,
    [0.42, 0.5, 0.14, 0.95],
    [0.25, 0.3, 0.08, 0],
    5,
    1.5,
  );
}

function addSickGlint(fx, { x, y, z }) {
  fx.add.spawn(
    x,
    y,
    z,
    randomBetween(-1, 1),
    randomBetween(0.5, 2),
    randomBetween(-1, 1),
    randomBetween(0.3, 0.5),
    0.1,
    0.02,
    [0.6, 0.95, 0.3, 1],
    [0.3, 0.6, 0.1, 0],
    3,
  );
}
