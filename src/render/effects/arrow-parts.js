// What arrows are built from, shared by all of them. Freeing the last material of a kind frees its shader too, and the
// next arrow would compile it again: a small hitch at every shot.
import * as THREE from 'three';
import { markShared } from './transients.js';

export const ARROW_PARTS = {
  shaft: createShaft(0.7),
  heavyShaft: createShaft(0.9),
  tip: new THREE.ConeGeometry(0.03, 0.1, 4).rotateX(Math.PI / 2),
  shaftMaterial: new THREE.MeshBasicMaterial({ color: 0x3a2a1a }),
  tipMaterial: new THREE.MeshBasicMaterial({ color: 0x999999 }),
  // a Pierce gem's tail of light, wide at the head and to a point behind
  lance: new THREE.CylinderGeometry(0.04, 0, 1.35, 6).rotateX(Math.PI / 2),
  lanceHaze: new THREE.CylinderGeometry(0.13, 0, 1.15, 8).rotateX(Math.PI / 2),
};

const GLOW_BALL = new THREE.SphereGeometry(0.06, 8, 6);
const BIG_GLOW_BALL = new THREE.SphereGeometry(0.09, 8, 6);
const glowMaterials = new Map(); // by colour
const hazeMaterials = new Map(); // by colour

export function glowMaterial(color) {
  return sharedMaterial(glowMaterials, color, { brightness: 2.4, opacity: 0.9 });
}

// a faint, wide glow
export function hazeMaterial(color) {
  return sharedMaterial(hazeMaterials, color, { brightness: 1.6, opacity: 0.2 });
}

// a small glowing ball
export function createGlowBall(color, isBig = false) {
  return markShared(new THREE.Mesh(isBig ? BIG_GLOW_BALL : GLOW_BALL, glowMaterial(color)));
}

function createShaft(length) {
  return new THREE.CylinderGeometry(0.012, 0.012, length, 4).rotateX(Math.PI / 2);
}

function sharedMaterial(materials, color, { brightness, opacity }) {
  if (!materials.has(color)) {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(brightness),
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    materials.set(color, material);
  }
  return materials.get(color);
}
