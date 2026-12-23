// What a living High fantasy figure wears on its body.
import { addPiece, createBox, createCylinder, createDome, createTube } from '../hero/shapes.js';

const OUTFITS = { plate: addPlate, robe: addRobe, leather: addLeather, tunic: addTunic };

export function addOutfit(torso, look, materials) {
  OUTFITS[look.outfit](torso, look, materials);
}

// Plate armour under a tabard, with a holy sign on it for those who have a glow.
function addPlate(torso, look, { metal, cloth, leather, glow }) {
  addPiece(torso, createCylinder(0.18, 0.15, 0.56, 14), metal, { at: [0, 0.3, 0], scale: [1, 1, 0.72] });
  addPiece(torso, createDome(0.15, 12, 8, 0.5), metal, {
    at: [0, 0.42, 0.04],
    turn: [-0.2, 0, 0],
    scale: [1, 0.7, 0.6],
  });
  addPiece(torso, createTube(0.17, 0.25, 0.42, 12), cloth, { at: [0, -0.18, 0], scale: [1, 1, 0.76] });
  addPiece(torso, createBox(0.2, 0.5, 0.02), cloth, { at: [0, 0.32, 0.135] });
  if (look.glow) addPiece(torso, createBox(0.05, 0.16, 0.005), glow, { at: [0, 0.36, 0.148] });
  addPiece(torso, createCylinder(0.165, 0.165, 0.06, 12), leather, { at: [0, 0.06, 0], scale: [1, 1, 0.75] });
}

function addRobe(torso, look, { cloth, trim }) {
  addPiece(torso, createCylinder(0.16, 0.15, 0.56, 12), cloth, { at: [0, 0.3, 0], scale: [1, 1, 0.72] });
  addPiece(torso, createTube(0.16, 0.33, 0.95, 16), cloth, { at: [0, -0.44, 0], scale: [1, 1, 0.82] });
  addPiece(torso, createBox(0.04, 1.3, 0.01), trim, { at: [0, -0.05, 0.13] });
  addPiece(torso, createCylinder(0.155, 0.155, 0.05, 12), trim, { at: [0, 0.06, 0], scale: [1, 1, 0.75] });
}

function addLeather(torso, look, materials) {
  addJerkin(torso, materials.leather, materials);
  for (let strap = 0; strap < 3; strap++) {
    const at = [0, 0.2 + strap * 0.12, 0.12];
    addPiece(torso, createBox(0.3, 0.02, 0.02), materials.dark, { at, turn: [0, 0, 0.1] });
  }
}

function addTunic(torso, { apron: hasApron }, materials) {
  addJerkin(torso, materials.cloth, materials);
  if (hasApron) addPiece(torso, createBox(0.26, 0.6, 0.02), materials.apron, { at: [0, -0.05, 0.13] });
}

function addJerkin(torso, top, { cloth, dark }) {
  addPiece(torso, createCylinder(0.17, 0.15, 0.56, 12), top, { at: [0, 0.3, 0], scale: [1, 1, 0.72] });
  addPiece(torso, createTube(0.165, 0.22, 0.32, 12), cloth, { at: [0, -0.12, 0], scale: [1, 1, 0.74] });
  addPiece(torso, createCylinder(0.162, 0.162, 0.06, 12), dark, { at: [0, 0.06, 0], scale: [1, 1, 0.75] }); // its belt
}
