// A High fantasy skeleton's bones, for the joints of body.js, and the rags or the old plate it still wears.
import * as THREE from 'three';
import {
  addPiece,
  createBox,
  createCapsule,
  createCone,
  createCylinder,
  createRing,
  createSphere,
  createTube,
} from '../hero/shapes.js';
import { isPlated } from './looks.js';

const QUARTER_TURN = Math.PI / 2;
const RIB_COUNT = 5;

export const SKELETON = { addLeg, addTorso, addHead, addArm };

function addLeg({ hip, knee }, look, { bone, metal }) {
  addPiece(hip, createCylinder(0.022, 0.026, 0.42, 6), bone, { at: [0, -0.22, 0] });
  addPiece(knee, createSphere(0.035, 8, 6), bone);
  addPiece(knee, createCylinder(0.018, 0.022, 0.4, 6), bone, { at: [0.012, -0.2, 0] });
  addPiece(knee, createCylinder(0.012, 0.014, 0.38, 5), bone, { at: [-0.02, -0.2, 0] });
  addPiece(knee, createBox(0.07, 0.04, 0.18), bone, { at: [0, -0.42, 0.04] });
  if (!isPlated(look)) return;
  addPiece(hip, createCapsule(0.07, 0.22), metal, { at: [0, -0.2, 0.01] });
  addPiece(knee, createCylinder(0.06, 0.05, 0.3, 8), metal, { at: [0, -0.2, 0] });
}

function addArm({ shoulder, elbow, hand }, look, { bone }) {
  addPiece(shoulder, createSphere(0.035, 8, 6), bone);
  addPiece(shoulder, createCylinder(0.018, 0.02, 0.3, 6), bone, { at: [0, -0.15, 0] });
  addPiece(elbow, createCylinder(0.014, 0.016, 0.26, 5), bone, { at: [0.01, -0.13, 0] });
  addPiece(elbow, createCylinder(0.01, 0.012, 0.26, 5), bone, { at: [-0.012, -0.13, 0] });
  addPiece(hand, createBox(0.05, 0.07, 0.03), bone);
}

function addTorso(torso, look, materials) {
  const { bone } = materials;
  const pelvis = createRing(0.1, 0.03, 6, 12);
  addPiece(torso, pelvis, bone, { at: [0, 0.02, 0], turn: [QUARTER_TURN, 0, 0], scale: [1.2, 0.8, 1] });
  addPiece(torso, createCylinder(0.022, 0.026, 0.6, 6), bone, { at: [0, 0.32, -0.04] }); // the spine
  for (let index = 0; index < RIB_COUNT; index++) addRib(torso, index, bone);
  const collarbones = createCylinder(0.014, 0.014, 0.36, 5);
  addPiece(torso, collarbones, bone, { at: [0, 0.56, 0], turn: [0, 0, QUARTER_TURN] });
  if (look.outfit === 'rags') addRags(torso, materials);
  if (isPlated(look)) addOldPlate(torso, materials);
}

// From the lowest up, each smaller than the last. Open at the back.
function addRib(torso, index, bone) {
  const isTop = index === RIB_COUNT - 1;
  const radius = 0.13 - index * 0.006 - (isTop ? 0.02 : 0);
  const rib = new THREE.TorusGeometry(radius, 0.013, 4, 14, Math.PI * 1.5);
  addPiece(torso, rib, bone, {
    at: [0, 0.26 + index * 0.065, 0],
    turn: [QUARTER_TURN, 0, Math.PI * 1.25],
    scale: [1, 0.78, 1],
  });
}

function addRags(torso, { cloth }) {
  addPiece(torso, createTube(0.13, 0.2, 0.32, 8), cloth, { at: [0, -0.1, 0], scale: [1, 1, 0.75] });
  addPiece(torso, createBox(0.05, 0.62, 0.015), cloth, { at: [0.03, 0.3, 0.1], turn: [0, 0, 0.5] });
}

function addOldPlate(torso, { metal, cloth, rust }) {
  addPiece(torso, createCylinder(0.17, 0.14, 0.42, 12), metal, { at: [0, 0.36, 0], scale: [1, 1, 0.72] });
  addPiece(torso, createTube(0.16, 0.26, 0.4, 12), cloth, { at: [0, -0.12, 0], scale: [1, 1, 0.76] });
  addPiece(torso, createBox(0.2, 0.08, 0.05), rust, { at: [0, 0.08, 0.1] });
}

function addHead({ neck, head }, look, { bone, dark, glow }) {
  addPiece(neck, createCylinder(0.02, 0.02, 0.1, 6), bone, { at: [0, 0.03, -0.01] });
  addPiece(head, createSphere(0.1, 14, 10), bone, { at: [0, 0.01, 0], scale: [0.9, 1, 1.05] });
  addPiece(head, createBox(0.11, 0.05, 0.09), bone, { at: [0, -0.085, 0.03] }); // the jaw
  for (const side of [-1, 1]) {
    addPiece(head, createSphere(0.028, 8, 6), dark, { at: [side * 0.035, 0, 0.075] });
    addPiece(head, createSphere(0.012, 6, 4), glow, { at: [side * 0.035, 0, 0.09] });
  }
  addPiece(head, createCone(0.015, 0.03, 3), dark, { at: [0, -0.035, 0.095], turn: [Math.PI, 0, 0] }); // the nose
}
