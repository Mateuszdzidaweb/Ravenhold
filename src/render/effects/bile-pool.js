// A pool that lies on the ground for a while and bubbles now and then (a Rotting Dead's bile).
import * as THREE from 'three';
import { randomBetween } from '../random.js';

const DISC = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
const FULL_TURN = 6.28; // radians
const BUBBLE_INTERVAL = 0.12; // seconds

export function addPool(fx, { x, z, radius, duration, color }) {
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false });
  const pool = new THREE.Mesh(DISC, material);
  pool.userData.sharedGeo = true;
  pool.position.set(x, 0.05, z);
  pool.scale.setScalar(radius);
  pool.renderOrder = 2;
  fx.scene.add(pool);
  const tint = new THREE.Color(color);
  let sinceBubble = 0; // seconds
  fx.transients.push({
    obj: pool,
    t: 0,
    dur: duration,
    onUpdate: (progress, dt) => {
      material.opacity = 0.45 * Math.min(1, progress * 8, (1 - progress) * 5);
      sinceBubble += dt;
      if (sinceBubble <= BUBBLE_INTERVAL) return;
      sinceBubble = 0;
      addBubble(fx, { x, z, radius }, tint);
    },
  });
}

function addBubble(fx, { x, z, radius }, { r, g, b }) {
  const angle = Math.random() * FULL_TURN;
  const distance = Math.sqrt(Math.random()) * radius;
  fx.norm.spawn(
    x + Math.cos(angle) * distance,
    0.1,
    z + Math.sin(angle) * distance,
    0,
    randomBetween(0.3, 0.8),
    0,
    randomBetween(0.6, 1),
    randomBetween(0.15, 0.3),
    randomBetween(0.3, 0.5),
    [r, g, b, 0.7],
    [r * 0.6, g * 0.6, b * 0.4, 0],
    0,
    1,
  );
}
