// The hats of the classic figures, by the name in looks.js.
import {
  addPiece,
  createBox,
  createCone,
  createCylinder,
  createDome,
  createRing,
  createSphere,
} from '../hero/shapes.js';

const FLAT = Math.PI / 2; // a ring lying down

const HATS = {
  tricorne: addTricorne,
  wide: addWideHat,
  bandana: addBandana,
  cap: addCap,
  hood: addHood,
  coif: addCoif,
  morion: addMorion,
};

export function addHat(head, neck, look, materials) {
  HATS[look.hat]?.(head, materials, look, neck);
}

function addTricorne(head, { hat, trim }) {
  const corner = Math.PI / 6;
  addPiece(head, createCylinder(0.2, 0.21, 0.035, 3), hat, { at: [0, 0.085, 0], turn: [0, corner + Math.PI, 0] });
  addPiece(head, createCylinder(0.095, 0.11, 0.1, 12), hat, { at: [0, 0.12, -0.005] });
  addPiece(head, createRing(0.17, 0.012, 4, 3), trim, { at: [0, 0.1, 0], turn: [FLAT, 0, corner] });
}

function addWideHat(head, { hat, trim, feather }, look) {
  addPiece(head, createCylinder(0.25, 0.25, 0.02, 18), hat, { at: [0, 0.08, 0], turn: [-0.12, 0, 0] });
  addPiece(head, createCylinder(0.1, 0.115, 0.14, 12), hat, { at: [0, 0.14, 0] });
  addPiece(head, createCylinder(0.117, 0.117, 0.03, 12), trim, { at: [0, 0.1, 0] });
  if (!look.feather) return;
  addPiece(head, createSphere(0.05, 6, 6), feather, {
    at: [0.1, 0.18, -0.06],
    turn: [0.4, 0, 0.6],
    scale: [0.6, 2.8, 0.3],
  });
}

function addBandana(head, { hat }) {
  addPiece(head, createDome(0.113, 12, 8, 0.5), hat, { at: [0, 0.01, 0] });
  addPiece(head, createCone(0.04, 0.12, 4), hat, { at: [0, 0, -0.13], turn: [-1.2, 0, 0] });
}

function addCap(head, { hat }) {
  addPiece(head, createDome(0.112, 12, 8, 0.45), hat, {
    at: [0, 0.02, -0.01],
    turn: [-0.2, 0, 0],
    scale: [1, 1.15, 1],
  });
}

function addHood(head, { hat }, look, neck) {
  const hood = addPiece(head, createDome(0.13, 14, 10, 0.62), hat, {
    at: [0, 0, -0.02],
    turn: [-0.35, 0, 0],
    scale: [1, 1.05, 1.1],
  });
  const collar = addPiece(neck, createCylinder(0.16, 0.22, 0.14, 12), hat, { at: [0, -0.02, -0.01] });
  for (const piece of [hood, collar]) {
    piece.userData.hood = true; // a helmet hides it (armour.js)
  }
}

function addCoif(head, { hat }) {
  addPiece(head, createDome(0.118, 12, 8, 0.6), hat, { at: [0, 0, -0.015], turn: [-0.3, 0, 0] });
}

function addMorion(head, { hat }) {
  addPiece(head, createDome(0.12, 14, 8, 0.5), hat, { at: [0, 0.03, 0] });
  addPiece(head, createRing(0.16, 0.025, 4, 18), hat, { at: [0, 0.04, 0], turn: [FLAT, 0, 0], scale: [1, 1.5, 1] });
  addPiece(head, createBox(0.015, 0.08, 0.2), hat, { at: [0, 0.14, 0] });
}
