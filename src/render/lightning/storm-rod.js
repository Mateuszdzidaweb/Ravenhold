// Storm Rod standing in the ground: an iron rod with copper coils, vanes and a crystal at the top, sparking, and its
// reach marked round it.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { skipSoftShadowsUntilRemoved } from '../scene.js';
import { GROUND, placeRound } from './places.js';
import { STRIKE_SPARK, throwSparks } from './sparks.js';
import { CRYSTAL, CRYSTAL_GLOW, IRON, SHAFT } from './storm-rod-parts.js';

const TAU = Math.PI * 2;
const COIL_HEIGHTS = [0.98, 1.08, 1.18]; // metres
const VANES = 3;
const VANE_HEIGHT = 1.27; // metres
const HEAD_HEIGHT = 1.5; // metres
const ARC_HEIGHT = 1.38; // metres, where arcs leave the crystal
const LEAN = 0.08; // radians

const COIL = new THREE.TorusGeometry(0.055, 0.012, 5, 14).rotateX(Math.PI / 2);
const VANE = new THREE.PlaneGeometry(0.06, 0.2);
const REACH_RING = new THREE.RingGeometry(0.985, 1, 120);

const COPPER = new THREE.MeshStandardMaterial({
  color: 0xb4683c,
  metalness: 0.9,
  roughness: 0.32,
  emissive: 0x2a3c80,
  emissiveIntensity: 0.6,
});
const VANE_METAL = new THREE.MeshStandardMaterial({
  color: 0x8a96b8,
  roughness: 0.6,
  side: THREE.DoubleSide,
  emissive: 0x1a2860,
  emissiveIntensity: 0.8,
});

export const STORM_ROD_MATERIALS = [IRON, COPPER, CRYSTAL_GLOW, VANE_METAL];

const OFF_CRYSTAL = { w: 0.016, life: 0.05, br: 0, rough: 0.3, every: 1 };
const INTO_GROUND = { w: 0.02, life: 0.09, br: 0, rough: 0.25, every: 1 };
const ROD_SPARK = { sideways: 1, rise: [0, 1.5], life: [0.15, 0.3], size: 0.08, drag: 4, color: STRIKE_SPARK };

const RING_VERTEX_SHADER = `
varying vec2 vPlace;
void main() {
  vPlace = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const RING_FRAGMENT_SHADER = `
uniform float uTime;
varying vec2 vPlace;
void main() {
  float turn = atan(vPlace.y, vPlace.x) / 6.2831853;
  float dash = step(0.45, fract(turn * 36.0 - uTime * 0.6));
  float opacity = (0.08 + 0.28 * dash) * (0.75 + 0.25 * sin(uTime * 4.0));
  gl_FragColor = vec4(vec3(0.42, 0.56, 1.0) * 1.2, opacity);
}`;

const start = new THREE.Vector3();
const end = new THREE.Vector3();

// Every rod's ring shares it. `time`: a uniform, in seconds.
export function createReachMaterial(time) {
  return new THREE.ShaderMaterial({
    vertexShader: RING_VERTEX_SHADER,
    fragmentShader: RING_FRAGMENT_SHADER,
    uniforms: { uTime: time },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

// `radius`: its reach, in metres. Its `userData.tick(age)` is called each frame; unseen, it does nothing yet.
export function createStormRod(light, { x, z, radius }) {
  const leaning = createLeaningRod();
  const head = addPart(leaning, CRYSTAL, CRYSTAL_GLOW, HEAD_HEIGHT);
  const ring = createReachRing(light.reachMaterial, radius);
  const rod = new THREE.Group();
  rod.position.set(x, 0, z);
  rod.add(leaning, ring);
  skipSoftShadowsUntilRemoved(light.scene, ring, rod);
  let nextArc = 0;
  rod.userData.tick = age => {
    if (!rod.visible) return;
    pulseHead(head, age);
    if (age <= nextArc) return;
    nextArc = age + randomBetween(0.08, 0.22);
    crackle(light, rod.position);
  };
  rod.userData.dispose = () => {}; // its shapes and materials are shared
  return rod;
}

function createLeaningRod() {
  const rod = new THREE.Group();
  rod.rotation.set(randomBetween(-LEAN, LEAN), randomBetween(0, TAU), randomBetween(-LEAN, LEAN));
  addPart(rod, SHAFT, IRON, -0.12).castShadow = true;
  for (const height of COIL_HEIGHTS) {
    addPart(rod, COIL, COPPER, height);
  }
  for (let index = 0; index < VANES; index++) {
    const angle = (index * TAU) / VANES;
    const vane = addPart(rod, VANE, VANE_METAL, VANE_HEIGHT);
    placeRound(vane.position, rod.position, angle, 0.05, VANE_HEIGHT);
    vane.rotation.y = -angle;
  }
  return rod;
}

function addPart(rod, shape, material, height) {
  const part = new THREE.Mesh(shape, material);
  part.position.y = height;
  rod.add(part);
  return part;
}

// Flat on the ground, though the rod leans.
function createReachRing(material, radius) {
  const ring = new THREE.Mesh(REACH_RING, material);
  ring.rotation.x = -Math.PI / 2;
  ring.scale.setScalar(radius);
  ring.position.y = 0.045;
  ring.renderOrder = 3;
  return ring;
}

function pulseHead(head, age) {
  const jump = Math.random() < 0.1 ? 0.25 : 0;
  head.scale.setScalar(1 + 0.18 * Math.sin(age * 17) + jump);
  head.rotation.y = age * 2;
}

// An arc off the crystal, or from the shaft into the ground.
function crackle(light, place) {
  const { x, z } = place;
  const isOffCrystal = Math.random() < 0.55;
  const angle = randomBetween(0, TAU);
  if (isOffCrystal) {
    placeRound(end, place, angle, randomBetween(0.3, 0.7), randomBetween(0.9, 1.9));
    light.bolt(start.set(x, ARC_HEIGHT, z), end, OFF_CRYSTAL);
  } else {
    placeRound(end, place, angle, randomBetween(0.5, 1.3), GROUND);
    light.bolt(start.set(x, randomBetween(0.2, 1.1), z), end, INTO_GROUND);
  }
  if (Math.random() < 0.4) throwSparks(light.fx, { x, y: HEAD_HEIGHT, z }, 1, ROD_SPARK);
}
