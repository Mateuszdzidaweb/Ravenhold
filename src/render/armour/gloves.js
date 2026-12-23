// The gloves, by tier: a fist, with a cuff up the forearm.
import { createBox, createCylinder, createRing, createSphere, createTube } from '../hero/shapes.js';

const FLAT = Math.PI / 2; // a ring lying down
const FIST = [1, 1.2, 0.92];
const GLOVES = [addWraps, addLeatherGloves, addStuddedGloves, addMailGloves, addGauntlets];

// `wear(joint, geometry, material, { at, turn, scale })` puts a piece on the figure.
export function addGloves(tier, wear, { arms }, materials) {
  for (const { hand } of arms) GLOVES[tier](wear, hand, materials);
}

function addWraps(wear, hand, { cloth, clothDark }) {
  wear(hand, createSphere(0.05, 8, 6), cloth, { scale: FIST });
  wear(hand, createCylinder(0.052, 0.05, 0.03, 8), clothDark, { at: [0, 0.04, 0] });
}

function addLeatherGloves(wear, hand, { leather }) {
  wear(hand, createSphere(0.05, 8, 6), leather, { scale: FIST });
  wear(hand, createCylinder(0.064, 0.054, 0.08, 10), leather, { at: [0, 0.065, 0] });
}

function addStuddedGloves(wear, hand, { leatherDark, trim }) {
  wear(hand, createSphere(0.051, 8, 6), leatherDark, { scale: FIST });
  wear(hand, createCylinder(0.068, 0.055, 0.09, 10), leatherDark, { at: [0, 0.07, 0] });
  for (const x of [-0.022, 0, 0.022]) wear(hand, createSphere(0.009, 4, 3), trim, { at: [x, -0.01, 0.042] });
}

function addMailGloves(wear, hand, { mail, steel, trim }) {
  wear(hand, createSphere(0.053, 8, 6), mail, { scale: [1, 1.2, 0.95] });
  wear(hand, createCylinder(0.07, 0.056, 0.1, 10), mail, { at: [0, 0.07, 0] });
  wear(hand, createBox(0.075, 0.022, 0.03), steel, { at: [0, -0.025, 0.035] });
  wear(hand, createRing(0.068, 0.007, 4, 14), trim, { at: [0, 0.115, 0], turn: [FLAT, 0, 0] });
}

function addGauntlets(wear, hand, { steel, steelDark, trim }) {
  wear(hand, createSphere(0.055, 10, 6), steel, { scale: [1, 1.22, 0.95] });
  wear(hand, createTube(0.085, 0.058, 0.12, 12), steel, { at: [0, 0.08, 0] });
  wear(hand, createRing(0.084, 0.008, 4, 16), trim, { at: [0, 0.14, 0], turn: [FLAT, 0, 0] });
  for (const y of [-0.02, -0.038, -0.056]) wear(hand, createBox(0.08, 0.014, 0.024), steelDark, { at: [0, y, 0.038] });
}
