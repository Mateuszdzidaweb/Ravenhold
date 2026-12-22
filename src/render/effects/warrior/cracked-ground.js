// The ground cracking under a blow (Ground Slam, Leap Slam's landing): cracks that spread and fade, stone chips and
// dust flung out, a ring and a flash.
import * as THREE from 'three';
import { randomBetween } from '../../random.js';
import { setFlash } from '../flash.js';
import { addLightRing } from '../shock-rings.js';
import { getCrackTexture } from './crack-texture.js';

const SQUARE = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const FULL_TURN = 6.28; // radians
const SPREAD_TIME = 0.14; // seconds
const FADE_START = 0.5; // the part of its time after which it fades

// `duration` in seconds
export function crackGround(fx, place, { radius, color, duration }) {
  addCracks(fx, place, radius, duration);
  addLightRing(fx, place, { radius, color, duration: 0.5 });
  setFlash(fx, { x: place.x, y: 1, z: place.z }, color, 25);
  for (let count = 0; count < 18; count++) addLowDust(fx, place);
  for (let count = 0; count < 22; count++) addStoneChip(fx, place);
}

function addCracks(fx, { x, z }, radius, duration) {
  const material = new THREE.MeshBasicMaterial({
    map: getCrackTexture(),
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const cracks = new THREE.Mesh(SQUARE, material);
  cracks.userData.sharedGeo = true;
  cracks.position.set(x, 0.045, z);
  cracks.rotation.y = Math.random() * FULL_TURN;
  cracks.scale.setScalar(radius * 0.2);
  fx.scene.add(cracks);
  const stopSkippingShade = skipContactShade(fx.scene, cracks);
  fx.transients.push({
    obj: cracks,
    t: 0,
    dur: duration,
    onUpdate: progress => {
      const spread = Math.min(1, (progress * duration) / SPREAD_TIME);
      const reach = 1 - (1 - spread) ** 2;
      cracks.scale.setScalar(radius * 0.5 * (0.3 + 0.7 * reach));
      material.opacity = 0.9 * (1 - Math.max(0, (progress - FADE_START) / (1 - FADE_START)));
    },
    onEnd: stopSkippingShade,
  });
}

// Flat on the ground, it would be darkened by the shade where things meet. Returns what undoes it.
function skipContactShade(scene, mesh) {
  scene.userData.noAO ||= [];
  const skipped = scene.userData.noAO;
  skipped.push(mesh);
  return () => {
    const index = skipped.indexOf(mesh);
    if (index >= 0) skipped.splice(index, 1);
  };
}

// thin enough to see the cracks through
function addLowDust(fx, { x, z }) {
  const angle = Math.random() * FULL_TURN;
  const speed = randomBetween(1.5, 4);
  fx.norm.spawn(
    x + Math.cos(angle) * 0.4,
    0.1,
    z + Math.sin(angle) * 0.4,
    Math.cos(angle) * speed,
    randomBetween(0.3, 1.2),
    Math.sin(angle) * speed,
    randomBetween(0.6, 1),
    randomBetween(0.3, 0.5),
    randomBetween(0.8, 1.3),
    [0.36, 0.3, 0.24, 0.5],
    [0.3, 0.26, 0.2, 0],
    1.5,
    2.5,
  );
}

function addStoneChip(fx, { x, z }) {
  const angle = Math.random() * FULL_TURN;
  const speed = randomBetween(2, 5.5);
  fx.norm.spawn(
    x + Math.cos(angle) * 0.3,
    0.15,
    z + Math.sin(angle) * 0.3,
    Math.cos(angle) * speed,
    randomBetween(2.5, 6),
    Math.sin(angle) * speed,
    randomBetween(0.5, 0.9),
    randomBetween(0.05, 0.1),
    randomBetween(0.04, 0.08),
    [0.42, 0.4, 0.37, 1],
    [0.35, 0.33, 0.3, 0.8],
    14,
    0.5,
  );
}
