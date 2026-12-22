// Reaching a level: a pillar of golden light, a ring sweeping out over the ground, embers spiralling up round the hero,
// and a burst of sparks from the top of the pillar a moment later.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { setFlash } from './flash.js';
import { raisePillar } from './light-pillar.js';

const PILLAR = {
  color: new THREE.Color(1, 0.66, 0.24),
  width: 1.7, // metres
  height: 7, // metres
  duration: 1.9, // seconds
  opacity: 0.95,
  riseTime: 0.18,
  fadeStart: 0.3,
  thinning: 0.5,
};
const RING_COLOR = new THREE.Color(1, 0.62, 0.2);
const RING_TIME = 1.3; // seconds
const FLASH_COLOR = new THREE.Color(1, 0.8, 0.45);
const EMBERS = 70;
const EMBER_TURNS = 3; // round the hero
const SPARKS = 50;
const SPARK_WAIT = 0.5; // seconds, of which the sparks come after SPARK_START
const SPARK_START = 0.6;

export function celebrateLevel(fx, place) {
  raisePillar(fx, place, PILLAR);
  sweepRing(fx, place);
  for (let index = 0; index < EMBERS; index++) addEmber(fx, place, index);
  burstLater(fx, place);
  setFlash(fx, { x: place.x, y: place.y + 1.2, z: place.z }, FLASH_COLOR, 32);
}

function sweepRing(fx, { x, y, z }) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1, 72),
    new THREE.MeshBasicMaterial({
      color: RING_COLOR,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, y + 0.06, z);
  fx.scene.add(ring);
  fx.transients.push({
    obj: ring,
    t: 0,
    dur: RING_TIME,
    onUpdate: progress => {
      const reach = 1 - (1 - progress) ** 3;
      ring.scale.setScalar(0.6 + reach * 3.4);
      ring.material.opacity = 0.85 * (1 - progress) * (1 - progress);
    },
  });
}

function burstLater(fx, place) {
  const timer = new THREE.Object3D(); // nothing to see: it only runs the wait
  let hasBurst = false;
  fx.scene.add(timer);
  fx.transients.push({
    obj: timer,
    t: 0,
    dur: SPARK_WAIT,
    onUpdate: progress => {
      if (hasBurst || progress < SPARK_START) return;
      hasBurst = true;
      for (let count = 0; count < SPARKS; count++) addSpark(fx, place);
    },
  });
}

function addEmber(fx, { x, y, z }, index) {
  const angle = (index / EMBERS) * EMBER_TURNS * 2 * Math.PI + randomBetween(-0.2, 0.2);
  const distance = randomBetween(0.45, 0.75);
  const swirl = randomBetween(1, 1.6);
  fx.add.spawn(
    x + Math.cos(angle) * distance,
    y + randomBetween(0, 0.5),
    z + Math.sin(angle) * distance,
    -Math.sin(angle) * swirl,
    randomBetween(2.2, 4.4),
    Math.cos(angle) * swirl,
    randomBetween(0.9, 1.6),
    randomBetween(0.16, 0.26),
    0.03,
    [1, 0.88, 0.5, 1],
    [1, 0.42, 0.08, 0],
  );
}

function addSpark(fx, { x, y, z }) {
  const angle = randomBetween(0, Math.PI * 2);
  const speed = randomBetween(1.5, 3.8);
  fx.add.spawn(
    x,
    y + 3.2,
    z,
    Math.cos(angle) * speed,
    randomBetween(-0.5, 2.5),
    Math.sin(angle) * speed,
    randomBetween(0.6, 1.2),
    randomBetween(0.12, 0.2),
    0.02,
    [1, 0.95, 0.7, 1],
    [1, 0.5, 0.15, 0],
    4,
  );
}
