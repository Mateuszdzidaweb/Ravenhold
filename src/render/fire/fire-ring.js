// Fire spreading out from a point: a shockwave rolling over the ground, and a ring of flames bursting up.
import * as THREE from 'three';
import { randomBetween } from '../random.js';

const RING = new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2);
const OPACITY = 0.6;

export function rollFireWave(fire, { x, z }, radius, seconds) {
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xff6a1a).multiplyScalar(1.1),
    transparent: true,
    opacity: OPACITY,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ring = new THREE.Mesh(RING, material);
  ring.position.set(x, 0.07, z);
  ring.renderOrder = 3;
  const step = progress => {
    ring.scale.setScalar(0.3 + (1 - (1 - progress) ** 2) * radius);
    material.opacity = OPACITY * (1 - progress) ** 1.5;
  };
  fire._run(ring, seconds, step, [material]);
}

// `size`: 1 for flames of about a metre. `life`: seconds. `outward`: metres a second.
export function burstFlameRing(fire, { x, z }, { radius, count, size, life, outward }) {
  for (let index = 0; index < count; index++) {
    const angle = (index / count) * Math.PI * 2 + randomBetween(-0.1, 0.1);
    const distance = radius * randomBetween(0.85, 1.05);
    fire.flame(
      x + Math.cos(angle) * distance,
      0.02,
      z + Math.sin(angle) * distance,
      randomBetween(0.45, 0.7) * size,
      randomBetween(0.9, 1.4) * size,
      life * randomBetween(0.8, 1.2),
      Math.cos(angle) * outward * randomBetween(0.6, 1),
      randomBetween(0.2, 0.8),
      Math.sin(angle) * outward * randomBetween(0.6, 1),
      0.2,
    );
  }
}
