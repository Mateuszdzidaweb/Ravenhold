// Rings of light running over the ground: a shockwave going out, light alone, and a pull closing in.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { setFlash } from './flash.js';

const FULL_TURN = 6.28; // radians
const SHOCK_TIME = 0.45; // seconds
const THIN_RING = new THREE.RingGeometry(0.86, 1, 56).rotateX(-Math.PI / 2);

export function addShockRing(fx, { x, z }, { radius, color }) {
  const ring = addRing(fx, { x, z, color, opacity: 0.9 });
  fx.transients.push({
    obj: ring,
    t: 0,
    dur: SHOCK_TIME,
    onUpdate: progress => {
      ring.scale.setScalar(0.3 + progress * radius);
      ring.material.opacity = 0.9 * (1 - progress);
    },
  });
  for (let count = 0; count < 40; count++) addDust(fx, x, z);
  setFlash(fx, { x, y: 1, z }, color, 25);
}

// A thin ring racing out, without a shockwave's dust and flash.
export function addLightRing(fx, { x, z }, { radius, color, duration }) {
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(1.3),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(THIN_RING, material);
  ring.userData.sharedGeo = true;
  ring.position.set(x, 0.06, z);
  fx.scene.add(ring);
  fx.transients.push({
    obj: ring,
    t: 0,
    dur: duration,
    onUpdate: progress => {
      ring.scale.setScalar(0.3 + progress * radius);
      material.opacity = 0.85 * (1 - progress);
    },
  });
}

// From `radius` in to the centre (a Vortex gem's pull).
export function addClosingRing(fx, { x, z }, { radius, color, duration }) {
  const ring = addRing(fx, { x, z, color, opacity: 0.2 });
  fx.transients.push({
    obj: ring,
    t: 0,
    dur: duration,
    onUpdate: progress => {
      const closed = 1 - (1 - progress) ** 2;
      ring.scale.setScalar(Math.max(0.05, radius * (1 - closed) + 0.3));
      ring.material.opacity = 0.2 + 0.7 * progress;
    },
  });
}

function addRing(fx, { x, z, color, opacity }) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(1.5),
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  ring.position.set(x, 0.06, z);
  fx.scene.add(ring);
  return ring;
}

function addDust(fx, x, z) {
  const angle = Math.random() * FULL_TURN;
  const speed = randomBetween(3, 7);
  fx.norm.spawn(
    x,
    0.15,
    z,
    Math.cos(angle) * speed,
    randomBetween(0.5, 2),
    Math.sin(angle) * speed,
    randomBetween(0.6, 1.1),
    0.4,
    1.4,
    [0.55, 0.5, 0.42, 0.5],
    [0.55, 0.5, 0.42, 0],
    3,
    3,
  );
}
