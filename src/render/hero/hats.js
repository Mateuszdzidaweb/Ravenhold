// The figures' hats.
import { addPiece, createBox, createCone, createCylinder, createDome, createRing, createSphere } from './shapes.js';

const QUARTER_TURN = Math.PI / 2;

const HATS = {
  tricorne: addTricorne,
  wide: addWideHat,
  bandana: addBandana,
  cap: addCap,
  hood: addHood,
  coif: addCoif,
  morion: addMorion,
};

export function addHat(joints, look, materials) {
  HATS[look.hat]?.(joints, materials, look);
}

function addTricorne({ head }, { hat, trim }) {
  const corner = Math.PI / 6;
  addPiece(head, createCylinder(0.2, 0.21, 0.035, 3), hat, { at: [0, 0.09, 0], turn: [0, corner + Math.PI, 0] });
  addPiece(head, createCylinder(0.095, 0.11, 0.1, 12), hat, { at: [0, 0.125, -0.005] });
  addPiece(head, createRing(0.17, 0.012, 4, 3), trim, { at: [0, 0.105, 0], turn: [QUARTER_TURN, 0, corner] });
}

function addWideHat({ head }, { hat, trim, create }, { feather }) {
  addPiece(head, createCylinder(0.25, 0.25, 0.02, 18), hat, { at: [0, 0.085, 0], turn: [-0.12, 0, 0] });
  addPiece(head, createCylinder(0.1, 0.115, 0.14, 12), hat, { at: [0, 0.145, 0] });
  addPiece(head, createCylinder(0.117, 0.117, 0.03, 12), trim, { at: [0, 0.105, 0] });
  if (!feather) return;
  const place = { at: [0.1, 0.18, -0.06], turn: [0.4, 0, 0.6], scale: [0.6, 2.8, 0.3] };
  addPiece(head, createSphere(0.05, 6, 6), create({ color: feather, roughness: 1 }), place);
}

function addBandana({ head }, { hat }) {
  addPiece(head, createDome(0.114, 12, 8, 0.5), hat, { at: [0, 0.015, 0] });
  addPiece(head, createCone(0.04, 0.12, 4), hat, { at: [0, 0, -0.13], turn: [-1.2, 0, 0] }); // the knot
}

function addCap({ head }, { hat }) {
  const place = { at: [0, 0.025, -0.01], turn: [-0.2, 0, 0], scale: [1, 1.15, 1] };
  addPiece(head, createDome(0.114, 12, 8, 0.45), hat, place);
}

// Marked, because a helmet hides it (armour.js).
function addHood({ head, neck }, { hat }) {
  const cowl = { at: [0, 0.004, -0.024], turn: [-0.38, 0, 0], scale: [1, 1.06, 1.12] };
  const pieces = [
    addPiece(head, createDome(0.134, 16, 12, 0.64), hat, cowl),
    addPiece(head, createCone(0.05, 0.1, 6), hat, { at: [0, 0.03, -0.15], turn: [-1.9, 0, 0] }),
    addPiece(neck, createCylinder(0.15, 0.24, 0.16, 16), hat, { at: [0, -0.02, -0.012], scale: [1, 1, 0.8] }),
  ];
  for (const piece of pieces) {
    piece.userData.hood = true;
  }
}

function addCoif({ head }, { hat }) {
  addPiece(head, createDome(0.12, 12, 8, 0.6), hat, { at: [0, 0, -0.015], turn: [-0.3, 0, 0] });
}

// A guard's steel helmet: a brim swept up to points, and a comb.
function addMorion({ head }, { hat }) {
  const brim = { at: [0, 0.045, 0], turn: [QUARTER_TURN, 0, 0], scale: [1, 1.5, 1] };
  addPiece(head, createDome(0.122, 14, 8, 0.5), hat, { at: [0, 0.035, 0] });
  addPiece(head, createRing(0.16, 0.025, 4, 18), hat, brim);
  addPiece(head, createBox(0.015, 0.08, 0.2), hat, { at: [0, 0.145, 0] });
}
