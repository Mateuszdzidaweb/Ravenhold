// A classic figure's body: legs, coat, head and arms on the joints that move them.
import * as THREE from 'three';
import {
  addPiece,
  createBox,
  createCapsule,
  createCone,
  createCylinder,
  createDome,
  createJoint,
  createSphere,
} from '../hero/shapes.js';
import { addHat } from './hats.js';

export const HIP_HEIGHT = 0.94; // metres

const SIDES = [-1, 1]; // the off hand's, then the weapon hand's

// Legs and arms are in the order of SIDES. armour.js and motion.js have the arm's joints under short names: `sh`
// shoulder, `el` elbow.
export function buildBody(body, look, materials) {
  const hips = createJoint(body, 0, HIP_HEIGHT);
  const torso = createJoint(hips);
  const legs = SIDES.map(side => buildLeg(hips, side, materials));
  buildTorso(torso, look, materials);
  const head = buildHead(torso, look, materials);
  const arms = SIDES.map(side => buildArm(torso, side, materials));
  return { hips, torso, head, legs, arms };
}

function buildLeg(hips, side, { pants, boot }) {
  const hip = createJoint(hips, side * 0.1);
  addPiece(hip, createCapsule(0.075, 0.3), pants, { at: [0, -0.21, 0] });
  const knee = createJoint(hip, 0, -0.44);
  addPiece(knee, createCapsule(0.062, 0.22), boot, { at: [0, -0.2, 0] });
  addPiece(knee, createCylinder(0.085, 0.07, 0.14, 10), boot, { at: [0, -0.06, 0] }); // its cuff
  addPiece(knee, createBox(0.11, 0.07, 0.24), boot, { at: [0, -0.44, 0.04] });
  return { hip, knee };
}

function buildArm(torso, side, { coat, trim, skin }) {
  const shoulder = createJoint(torso, side * 0.2, 0.52);
  addPiece(shoulder, createSphere(0.07, 10, 8), coat);
  addPiece(shoulder, createCapsule(0.055, 0.2), coat, { at: [0, -0.15, 0] });
  const elbow = createJoint(shoulder, 0, -0.3);
  addPiece(elbow, createCapsule(0.048, 0.18), coat, { at: [0, -0.12, 0] });
  addPiece(elbow, createCylinder(0.065, 0.055, 0.07, 10), trim, { at: [0, -0.2, 0] });
  const hand = createJoint(elbow, 0, -0.27);
  addPiece(hand, createSphere(0.045, 8, 6), skin, { scale: [1, 1.2, 0.9] });
  return { sh: shoulder, el: elbow, hand };
}

function buildTorso(torso, look, { coat, shirt, leather, trim }) {
  addPiece(torso, createCylinder(0.17, 0.15, 0.56, 12), coat, { at: [0, 0.3, 0], scale: [1, 1, 0.72] });
  addPiece(torso, createCylinder(0.06, 0.11, 0.5, 8), shirt, { at: [0, 0.32, 0.075], scale: [1, 1, 0.3] });
  addPiece(torso, createCylinder(0.16, 0.16, 0.06, 12), leather, { at: [0, 0.06, 0], scale: [1, 1, 0.75] });
  addPiece(torso, createBox(0.06, 0.05, 0.02), trim, { at: [0, 0.06, 0.12] });
  addCoatTails(torso, look, coat);
  if (look.apron) addPiece(torso, createBox(0.26, 0.6, 0.02), shirt, { at: [0, -0.1, 0.13] });
  if (!look.dress) {
    for (const side of SIDES) addPiece(torso, createBox(0.025, 0.5, 0.02), trim, { at: [side * 0.05, 0.3, 0.12] });
  }
  if (look.sword) addPiece(torso, createBox(0.05, 0.62, 0.02), leather, { at: [0, 0.3, 0.115], turn: [0, 0, 0.6] });
}

function addCoatTails(torso, { dress: hasDress, short: isShort }, coat) {
  const createOpen = (top, bottom, height, sides) => new THREE.CylinderGeometry(top, bottom, height, sides, 1, true);
  if (hasDress) {
    addPiece(torso, createOpen(0.17, 0.32, 0.9, 14), coat, { at: [0, -0.42, 0], scale: [1, 1, 0.8] });
  } else if (isShort) {
    addPiece(torso, createOpen(0.165, 0.2, 0.2, 12), coat, { at: [0, -0.05, 0], scale: [1, 1, 0.74] });
  } else {
    addPiece(torso, createOpen(0.165, 0.25, 0.5, 12), coat, { at: [0, -0.2, -0.01], scale: [1, 1, 0.74] });
  }
}

function buildHead(torso, look, materials) {
  const { skin, hair, eyes } = materials;
  const neck = createJoint(torso, 0, 0.6);
  addPiece(neck, createCylinder(0.045, 0.05, 0.08, 8), skin, { at: [0, 0.02, 0] });
  const head = createJoint(neck, 0, 0.15);
  addPiece(head, createSphere(0.105, 16, 12), skin, { scale: [0.92, 1.05, 1] });
  addPiece(head, createDome(0.108, 14, 10, 0.55), hair, { at: [0, 0.012, -0.012], turn: [-0.25, 0, 0] });
  for (const side of SIDES) addPiece(head, createSphere(0.015, 6, 4), eyes, { at: [side * 0.035, 0.015, 0.093] });
  addPiece(head, createCone(0.018, 0.05, 5), skin, { at: [0, -0.01, 0.105], turn: [Math.PI / 2, 0, 0] });
  if (look.beard) addBeard(head, hair);
  const hasPigtail = !look.short && !look.dress && look.hat !== 'morion';
  if (hasPigtail) addPiece(head, createCapsule(0.03, 0.08), hair, { at: [0, -0.1, -0.08], turn: [0.4, 0, 0] });
  addHat(head, neck, look, materials);
  return head;
}

function addBeard(head, hair) {
  const shape = new THREE.SphereGeometry(0.075, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55);
  const beard = addPiece(head, shape, hair, { at: [0, -0.035, 0.03], scale: [1, 1.1, 1] });
  beard.userData.beard = true; // some helmets hide it (armour.js)
}
