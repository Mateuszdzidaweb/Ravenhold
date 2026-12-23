// The set Frost Trap: an iron ring with ice crystals pointing out of it, and a frost rune glowing in the ground.
import * as THREE from 'three';
import { easeOut } from '../easing.js';
import { randomBetween } from '../random.js';
import { leanOut } from './crystals.js';
import { CRYSTAL, createIceMaterial } from './ice.js';
import { getRunePicture } from './pictures.js';
import { createRime } from './rime.js';

const RING_RADIUS = 0.55; // metres
const CRYSTALS = 7;
const RISE_TIME = 0.32; // seconds
const RUNE_SIZE = 2.4; // metres
const RIME_RADIUS = 1.3; // metres

// Returns a group. Its userData: `tick(time, dt)` each frame, `arm(isArmed)`: a sprung mine's rune dims and its
// crystals are gone until it is armed again, and `dispose()`.
export function createTrap(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const ring = createIronRing(24);
  ring.position.y = 0.05;
  ring.castShadow = true;
  const ice = createIceMaterial(0.9);
  const crystals = createCrystals(ice);
  const rune = createRune();
  const rime = createRime(RIME_RADIUS, 0.5);
  rime.position.y = 0.03;
  rime.renderOrder = 1;
  group.add(ring, ...crystals, rune, rime);
  let isArmed = true;
  let age = 0; // seconds since it was armed
  group.userData.tick = (time, dt) => {
    if (!isArmed || !group.visible) return;
    age += dt;
    const risen = easeOut(Math.min(1, age / RISE_TIME));
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    rune.scale.setScalar(0.35 + 0.65 * risen);
    rune.material.opacity = 0.55 + 0.33 * pulse;
    ice.emissiveIntensity = 1.1 + pulse;
    for (const crystal of crystals) {
      crystal.scale.y = crystal.scale.x * 2 * risen;
    }
  };
  group.userData.arm = value => {
    isArmed = Boolean(value);
    age = 0;
    rune.material.opacity = isArmed ? 0.8 : 0.07;
    for (const crystal of crystals) {
      crystal.visible = isArmed;
    }
  };
  // the crystals' shape is shared
  group.userData.dispose = () => {
    ice.dispose();
    for (const { geometry, material } of [ring, rune, rime]) {
      geometry.dispose();
      material.dispose();
    }
  };
  return group;
}

export function createIronRing(segments) {
  return new THREE.Mesh(
    new THREE.TorusGeometry(RING_RADIUS, 0.06, 6, segments).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x5a6670, roughness: 0.45, metalness: 0.8 }),
  );
}

function createCrystals(ice) {
  return Array.from({ length: CRYSTALS }, (_, index) => {
    const angle = (index / CRYSTALS) * Math.PI * 2;
    const height = randomBetween(0.28, 0.45);
    const crystal = new THREE.Mesh(CRYSTAL, ice);
    crystal.position.set(Math.cos(angle) * RING_RADIUS, height * 0.3, Math.sin(angle) * RING_RADIUS);
    crystal.scale.set(height * 0.5, height, height * 0.5);
    crystal.quaternion.copy(leanOut(angle, 0.6));
    crystal.castShadow = true;
    return crystal;
  });
}

function createRune() {
  const material = new THREE.MeshBasicMaterial({
    map: getRunePicture(),
    color: 0x9fd6ff,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(RUNE_SIZE, RUNE_SIZE).rotateX(-Math.PI / 2), material);
  rune.position.y = 0.035;
  rune.renderOrder = 2;
  return rune;
}
