// Body armour, by tier. The middle of the chest is at y 0.3 on the torso, the shoulders at y 0.52.
import * as THREE from 'three';
import { createBox, createCylinder, createDome, createRing, createSphere, createTube } from '../hero/shapes.js';

const FLAT = Math.PI / 2; // a ring lying down
const DEPTH = 0.76; // of the chest, to its width
const BODY_ARMOUR = [addPaddedJack, addLeatherJerkin, addHauberk, addBrigandine, addCuirass];

// `wear(joint, geometry, material, { at, turn, scale })` puts a piece on the figure.
export function addBodyArmour(tier, wear, rig, materials) {
  BODY_ARMOUR[tier](wear, rig, materials);
}

const flattened = depth => [1, 1, depth];

// Quilted cloth.
function addPaddedJack(wear, { torso, arms }, materials) {
  const { cloth, clothDark } = materials;
  wear(torso, createCylinder(0.184, 0.164, 0.52, 14), cloth, { at: [0, 0.3, 0], scale: flattened(DEPTH) });
  for (let seam = 0; seam < 5; seam++) {
    const radius = 0.186 - seam * 0.003;
    const at = [0, 0.12 + seam * 0.1, 0];
    wear(torso, createTube(radius, radius, 0.012, 14), clothDark, { at, scale: flattened(DEPTH + 0.01) });
  }
  wear(torso, createTube(0.168, 0.21, 0.16, 14), cloth, { at: [0, -0.03, 0], scale: flattened(DEPTH) });
  for (const { sh: shoulder } of arms) wear(shoulder, createSphere(0.075, 10, 8), cloth, { at: [0, -0.01, 0] });
  addBelt(wear, torso, materials, 0.07);
}

// With straps crossed over the chest.
function addLeatherJerkin(wear, { torso, arms }, materials) {
  const { leather, leatherDark, trim } = materials;
  wear(torso, createCylinder(0.184, 0.166, 0.5, 14), leather, { at: [0, 0.31, 0], scale: flattened(DEPTH) });
  wear(torso, createTube(0.168, 0.205, 0.14, 14), leather, { at: [0, -0.02, 0], scale: flattened(DEPTH) });
  for (const side of [-1, 1]) {
    wear(torso, createBox(0.035, 0.56, 0.01), leatherDark, { at: [0, 0.32, 0.135], turn: [0, 0, side * 0.5] });
  }
  wear(torso, createSphere(0.02, 6, 4), trim, { at: [0, 0.32, 0.142] });
  for (const { sh: shoulder } of arms) wear(shoulder, createDome(0.08, 10, 8, 0.55), leather);
  addBelt(wear, torso, materials, 0.06);
}

// A mail shirt to the middle of the thighs, with short sleeves.
function addHauberk(wear, { torso, arms }, materials) {
  const { mail } = materials;
  wear(torso, createCylinder(0.186, 0.17, 0.56, 16), mail, { at: [0, 0.29, 0], scale: flattened(DEPTH) });
  wear(torso, createTube(0.172, 0.25, 0.34, 16), mail, { at: [0, -0.14, 0], scale: flattened(DEPTH + 0.02) });
  for (const { sh: shoulder } of arms) {
    wear(shoulder, createSphere(0.08, 10, 8), mail);
    wear(shoulder, createTube(0.075, 0.068, 0.16, 10), mail, { at: [0, -0.09, 0] });
  }
  addBelt(wear, torso, materials, 0.05);
}

// A riveted leather coat with steel shoulders and a mail skirt.
function addBrigandine(wear, { torso, arms }, materials) {
  const { leatherDark, mail, steel, trim } = materials;
  wear(torso, createCylinder(0.19, 0.17, 0.5, 16), leatherDark, { at: [0, 0.32, 0], scale: flattened(DEPTH) });
  addRivets(wear, torso, trim);
  wear(torso, createTube(0.172, 0.24, 0.26, 16), mail, { at: [0, -0.1, 0], scale: flattened(DEPTH + 0.02) });
  for (const { sh: shoulder } of arms) {
    const side = sideOf(shoulder);
    wear(shoulder, createDome(0.088, 12, 8, 0.5), steel, { at: [side * 0.01, 0, 0], turn: [0, 0, side * -0.35] });
  }
  addBelt(wear, torso, materials, 0.06);
}

// Round the front of the coat, which widens upwards.
function addRivets(wear, torso, trim) {
  for (let row = 0; row < 4; row++) {
    const y = 0.16 + row * 0.11;
    const radius = 0.182 + (y - 0.07) * 0.04;
    for (let column = 0; column < 7; column++) {
      const angle = -0.9 + column * 0.3;
      const at = [Math.sin(angle) * radius, y, Math.cos(angle) * radius * DEPTH];
      wear(torso, createSphere(0.008, 4, 3), trim, { at });
    }
  }
}

// Plate: a breastplate with a ridge, bands over the hips, a collar, layered shoulders and elbow guards.
function addCuirass(wear, { torso, arms }, { steel, trim }) {
  const depth = DEPTH + 0.06;
  wear(torso, createCylinder(0.196, 0.172, 0.42, 18), steel, { at: [0, 0.36, 0], scale: flattened(depth) });
  wear(torso, createBox(0.018, 0.38, 0.03), steel, { at: [0, 0.36, 0.142], turn: [-0.04, 0, 0] });
  wear(torso, createRing(0.19, 0.01, 4, 24), trim, { at: [0, 0.565, 0], turn: [FLAT, 0, 0], scale: [1, depth, 1] });
  for (let band = 0; band < 3; band++) {
    const shape = createTube(0.176 + band * 0.014, 0.19 + band * 0.016, 0.075, 18);
    const at = [0, 0.12 - band * 0.07, 0];
    wear(torso, shape, band === 0 ? trim : steel, { at, scale: flattened(DEPTH + 0.04) });
  }
  wear(torso, createCylinder(0.1, 0.15, 0.08, 14), steel, { at: [0, 0.6, 0], scale: flattened(0.85) });
  for (const { sh: shoulder } of arms) addPlateShoulder(wear, shoulder, { steel, trim });
  for (const { el: elbow } of arms) wear(elbow, createCylinder(0.06, 0.058, 0.12, 10), steel);
}

function addPlateShoulder(wear, shoulder, { steel, trim }) {
  const side = sideOf(shoulder);
  const at = [side * 0.01, 0, 0];
  const lowerBand = new THREE.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, Math.PI * 0.25, Math.PI * 0.2);
  wear(shoulder, createDome(0.105, 12, 8, 0.5), steel, { at, turn: [0, 0, side * -0.35] });
  wear(shoulder, lowerBand, steel, { at: [side * 0.02, -0.05, 0], turn: [0, 0, side * -0.4] });
  wear(shoulder, createRing(0.103, 0.009, 4, 18), trim, { at, turn: [FLAT, 0, side * -0.35] });
}

const sideOf = shoulder => Math.sign(shoulder.position.x);

function addBelt(wear, torso, { leatherDark, trim }, y) {
  wear(torso, createCylinder(0.172, 0.172, 0.05, 14), leatherDark, { at: [0, y, 0], scale: flattened(DEPTH + 0.02) });
  wear(torso, createBox(0.06, 0.052, 0.02), trim, { at: [0, y, 0.135] });
}
