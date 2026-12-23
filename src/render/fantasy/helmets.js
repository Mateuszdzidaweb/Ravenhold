// What High fantasy's figures wear on their heads.
import { addPiece, createBox, createCone, createCylinder, createDome, createRing } from '../hero/shapes.js';

const HELMETS = { great: addGreatHelm, horned: addHornedHelmet, hood: addHood, circlet: addCirclet };

export function addHelmet({ head, neck }, look, materials) {
  HELMETS[look.helm]?.(head, materials, neck);
}

function addGreatHelm(head, { metal, dark, trim }) {
  addPiece(head, createCylinder(0.125, 0.12, 0.26, 14), metal, { at: [0, 0.02, 0] });
  addPiece(head, createDome(0.125, 14, 6, 0.5), metal, { at: [0, 0.15, 0], scale: [1, 0.5, 1] });
  addPiece(head, createBox(0.17, 0.018, 0.02), dark, { at: [0, 0.03, 0.12] }); // the slit for the eyes
  addPiece(head, createBox(0.018, 0.12, 0.02), dark, { at: [0, -0.03, 0.123] });
  addPiece(head, createBox(0.02, 0.1, 0.24), trim, { at: [0, 0.17, 0] });
}

function addHornedHelmet(head, { metal, bone }) {
  addPiece(head, createDome(0.13, 14, 8, 0.62), metal, { at: [0, 0.02, 0] });
  for (const side of [-1, 1]) {
    addPiece(head, createCone(0.03, 0.26, 8), bone, { at: [side * 0.14, 0.12, 0], turn: [0, 0, -side * 0.9] });
  }
  addPiece(head, createBox(0.02, 0.12, 0.03), metal, { at: [0, 0, 0.12] });
}

function addHood(head, { cloth }, neck) {
  addPiece(head, createDome(0.135, 14, 10, 0.64), cloth, {
    at: [0, 0, -0.025],
    turn: [-0.4, 0, 0],
    scale: [1, 1.08, 1.15],
  });
  addPiece(head, createCone(0.06, 0.16, 8), cloth, { at: [0, 0.06, -0.14], turn: [-1, 0, 0] });
  addPiece(neck, createCylinder(0.15, 0.24, 0.16, 12), cloth, { at: [0, -0.03, -0.01] });
}

function addCirclet(head, { trim }) {
  addPiece(head, createRing(0.105, 0.012, 6, 20), trim, { at: [0, 0.06, 0], turn: [Math.PI / 2 - 0.15, 0, 0] });
}
