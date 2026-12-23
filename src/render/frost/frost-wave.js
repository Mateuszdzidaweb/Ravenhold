// A shockwave of frost rolling out over the ground, with mist.
import * as THREE from 'three';
import { flashAt } from '../effects/flash.js';
import { randomBetween } from '../random.js';
import { COLD } from './cold-light.js';

const OPACITY = 0.8;
const PUFFS = 40;
const MIST = [0.85, 0.91, 0.95, 0.45];
const MIST_END = [0.82, 0.88, 0.92, 0];

export function rollFrostWave(frost, { x, z }, radius, seconds = 0.45) {
  const geometry = new THREE.RingGeometry(0.82, 1, 64).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    color: 0xcfe8f6,
    transparent: true,
    opacity: OPACITY,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ring = new THREE.Mesh(geometry, material);
  ring.position.set(x, 0.06, z);
  ring.renderOrder = 3;
  const step = progress => {
    ring.scale.setScalar(0.3 + (1 - (1 - progress) ** 2) * radius);
    material.opacity = OPACITY * (1 - progress);
  };
  frost._run(ring, seconds, step, [geometry, material]);
  rollMist(frost.fx, x, z, radius / seconds);
  flashAt(frost.fx, { x, y: 1, z }, COLD, 22);
}

function rollMist(fx, x, z, waveSpeed) {
  for (let index = 0; index < PUFFS; index++) {
    const angle = (index / PUFFS) * Math.PI * 2;
    const speed = waveSpeed * randomBetween(0.7, 1);
    fx.norm.spawn(
      x + Math.cos(angle) * 0.3,
      randomBetween(0.1, 0.4),
      z + Math.sin(angle) * 0.3,
      Math.cos(angle) * speed,
      randomBetween(0, 0.3),
      Math.sin(angle) * speed,
      randomBetween(0.6, 1),
      randomBetween(0.35, 0.55),
      randomBetween(0.9, 1.4),
      MIST,
      MIST_END,
      0,
      3.5,
    );
  }
}
