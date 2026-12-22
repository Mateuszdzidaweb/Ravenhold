// The figure's neck and head: face, hair and beard. Its hat is in hats.js.
import * as THREE from 'three';
import { addHat } from './hats.js';
import {
  addPiece,
  createBox,
  createCapsule,
  createCone,
  createCylinder,
  createDome,
  createJoint,
  createSphere,
} from './shapes.js';

export function addHead(torso, look, materials) {
  const neck = createJoint(torso, 0, 0.6, 0);
  addPiece(neck, createCylinder(0.046, 0.054, 0.11, 10), materials.skin, { at: [0, 0.03, 0] });
  const head = createJoint(neck, 0, 0.15, 0);
  addFace(head, materials);
  if (look.hat !== 'morion') addHair(head, look, materials);
  if (look.beard) addBeard(head, materials);
  addHat({ head, neck }, look, materials);
  return { neck, head };
}

function addFace(head, { skin, eye, lip }) {
  addPiece(head, createSphere(0.1, 20, 16), skin, { at: [0, 0.012, -0.006], scale: [0.9, 1.04, 1] });
  addPiece(head, createSphere(0.08, 16, 12), skin, { at: [0, -0.045, 0.02], scale: [0.86, 0.86, 0.95] }); // jaw
  addPiece(head, createBox(0.112, 0.02, 0.03), skin, { at: [0, 0.026, 0.08], turn: [-0.15, 0, 0] }); // brow
  for (const side of [-1, 1]) {
    addPiece(head, createSphere(0.013, 8, 6), eye, { at: [side * 0.033, 0.008, 0.083] });
    addPiece(head, createSphere(0.022, 8, 6), skin, { at: [side * 0.089, 0, -0.006], scale: [0.4, 1, 0.7] }); // ear
  }
  const nose = { at: [0, -0.014, 0.099], turn: [Math.PI / 2 + 0.35, Math.PI / 4, 0], scale: [0.8, 1, 1] };
  addPiece(head, createCone(0.017, 0.05, 4), skin, nose);
  addPiece(head, createBox(0.036, 0.007, 0.012), lip, { at: [0, -0.06, 0.082] });
}

// Cropped, fuller at the back, with a queue or a bun for long hair.
function addHair(head, look, { hair }) {
  const cap = { at: [0, 0.024, -0.02], turn: [-0.62, 0, 0], scale: [0.93, 1.02, 1.04] };
  addPiece(head, createDome(0.106, 16, 10, 0.5), hair, cap);
  addPiece(head, createSphere(0.086, 12, 8), hair, { at: [0, -0.008, -0.05], scale: [0.98, 0.95, 0.82] });
  if (look.dress) {
    addPiece(head, createSphere(0.06, 10, 8), hair, { at: [0, -0.03, -0.1], scale: [1, 1.4, 0.8] });
  } else if (!look.short) {
    addPiece(head, createCapsule(0.026, 0.08), hair, { at: [0, -0.1, -0.085], turn: [0.4, 0, 0] });
  }
}

// Marked, because a closed helmet hides it (armour.js).
function addBeard(head, { hair }) {
  const { PI } = Math;
  const beard = new THREE.SphereGeometry(0.074, 12, 10, -PI * 0.05, PI * 1.1, PI * 0.58, PI * 0.42);
  const moustache = createBox(0.052, 0.01, 0.014);
  const pieces = [
    addPiece(head, beard, hair, { at: [0, -0.035, 0.018], scale: [0.92, 1.05, 0.98] }),
    addPiece(head, moustache, hair, { at: [0, -0.047, 0.088], turn: [0.1, 0, 0] }),
  ];
  for (const piece of pieces) {
    piece.userData.beard = true;
  }
}
