// The orb of ice hurled into the sky that opens a Blizzard: it rises on an arc, trailing frost, and bursts where the
// cloud forms.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { flashCold, GLINT_END } from './cold-light.js';
import { createIceMaterial } from './ice.js';
import { throwSplinters } from './splinters.js';

const BALL = new THREE.IcosahedronGeometry(1, 0);
const TRAIL = [0.8, 0.92, 1, 0.9];

// `onBurst` is called when it gets there.
export function hurlOrb(frost, from, to, seconds, onBurst) {
  const material = createIceMaterial(0.95);
  const orb = new THREE.Mesh(BALL, material);
  const glow = createGlow();
  orb.add(glow);
  orb.position.copy(from);
  orb.scale.setScalar(0.22);
  const step = (progress, dt) => {
    orb.position.lerpVectors(from, to, progress);
    orb.position.y += Math.sin(progress * Math.PI) * 1.2;
    orb.rotation.x += dt * 9;
    orb.rotation.y += dt * 6;
    orb.scale.setScalar(0.22 + progress * 0.2);
    shedFrost(frost.fx, orb.position);
    shedFrost(frost.fx, orb.position);
    flashCold(frost.fx, orb.position, 10);
  };
  frost._run(orb, seconds, step, [material, glow.material]);
  setTimeout(() => {
    throwSplinters(frost, to, [{ count: 16, reach: 2.5 }]);
    flashCold(frost.fx, to, 30);
    onBurst?.();
  }, seconds * 1000);
}

function createGlow() {
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x9fd0ff).multiplyScalar(2.2),
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glow = new THREE.Mesh(BALL, material);
  glow.scale.setScalar(1.6);
  return glow;
}

function shedFrost(fx, { x, y, z }) {
  fx.add.spawn(
    x,
    y,
    z,
    randomBetween(-0.4, 0.4),
    randomBetween(-0.8, 0.2),
    randomBetween(-0.4, 0.4),
    randomBetween(0.3, 0.6),
    randomBetween(0.1, 0.2),
    0.03,
    TRAIL,
    GLINT_END,
  );
}
