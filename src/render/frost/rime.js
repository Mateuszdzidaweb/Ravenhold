// Rime on the ground: it spreads quickly, holds, and melts away.
import * as THREE from 'three';
import { easeOut } from '../easing.js';
import { getRimePicture } from './pictures.js';

const COLOUR = 0xe4f2fa;
const OPACITY = 0.85;
const SPREAD_TIME = 0.35; // seconds
const MELTING = 0.35; // the last part of its time in which it melts

// `opacity`: see-through at first by default, as spreadRime brings it up. For lying flat on the ground.
export function createRime(radius, opacity = 0) {
  const geometry = new THREE.PlaneGeometry(2 * radius, 2 * radius).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    map: getRimePicture(),
    color: COLOUR,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  return new THREE.Mesh(geometry, material);
}

export function spreadRime(frost, { x, z }, radius, seconds) {
  const rime = createRime(radius);
  const { geometry, material } = rime;
  // each at its own height, so that two that overlap don't flicker
  rime.position.set(x, 0.03 + Math.random() * 0.006, z);
  rime.rotation.y = Math.random() * Math.PI * 2;
  rime.renderOrder = 2;
  const step = progress => {
    const spread = Math.min(1, (progress * seconds) / SPREAD_TIME);
    rime.scale.setScalar(0.4 + 0.6 * easeOut(spread));
    material.opacity = OPACITY * Math.min(spread, (1 - progress) / MELTING);
  };
  frost._run(rime, seconds, step, [geometry, material]);
}
