// Storm Rod hurled like a javelin on a high arc, crackling; the sky strikes it as it lands.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { crackleInFlight } from './bow.js';
import { GROUND, placeRound } from './places.js';
import { STRIKE_SPARK, throwSparks } from './sparks.js';
import { CRYSTAL, CRYSTAL_GLOW, IRON, SHAFT } from './storm-rod-parts.js';

const SKY_BOLT = { w: 0.08, life: 0.25, br: 3, rough: 0.13, down: 0.5, flash: 30 };
const OVER_GROUND = { w: 0.025, life: 0.18, br: 1, rough: 0.22 };
const LANDING_SPARKS = {
  sideways: 3,
  rise: [1, 4],
  life: [0.2, 0.45],
  size: [0.06, 0.12],
  drag: 9,
  color: STRIKE_SPARK,
};

const start = new THREE.Vector3();
const end = new THREE.Vector3();

export function hurlStormRod(light, from, to, { seconds, onLand }) {
  const rod = createFlyingRod();
  light.scene.add(rod);
  const arcHeight = Math.max(1.2, from.distanceTo(to) * 0.18);
  const before = from.clone();
  const step = progress => {
    rod.position.lerpVectors(from, to, progress);
    rod.position.y += arcHeight * 4 * progress * (1 - progress);
    // its shaft trails back towards where it was
    if (rod.position.distanceToSquared(before) > 1e-6) rod.lookAt(before);
    before.copy(rod.position);
    crackleInFlight(light, rod.position, true);
  };
  light._run(seconds, step, () => {
    light.scene.remove(rod);
    landRod(light, to);
    onLand?.();
  });
}

// Its head leads, at the group's own place.
function createFlyingRod() {
  const rod = new THREE.Group();
  const shaft = new THREE.Mesh(SHAFT, IRON);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = -0.75;
  const head = new THREE.Mesh(CRYSTAL, CRYSTAL_GLOW);
  head.rotation.x = Math.PI / 2;
  head.position.z = -1.45;
  rod.add(shaft, head);
  return rod;
}

function landRod(light, { x, z }) {
  const { fx } = light;
  start.set(x + randomBetween(-1, 1), 11, z + randomBetween(-1, 1));
  light.bolt(start, end.set(x, 1.45, z), SKY_BOLT);
  start.set(x, 0.4, z);
  for (let count = 0; count < 5; count++) {
    placeRound(end, start, randomBetween(0, Math.PI * 2), randomBetween(0.8, 2), GROUND);
    light.bolt(start, end, OVER_GROUND);
  }
  light.glow(x, z, 3, 0.5, 1);
  fx.fire.scorch({ x, z }, 0.9, 7, 0.2);
  fx.groundSkills.showRodAt(x, z);
  throwSparks(fx, { x, y: 0.3, z }, 16, LANDING_SPARKS);
}
