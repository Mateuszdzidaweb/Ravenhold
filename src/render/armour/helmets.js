// The helmets, by tier. The middle of the head is at 0, and the face looks along z.
import * as THREE from 'three';
import { createBox, createCylinder, createDome, createRing, createSphere } from '../hero/shapes.js';

const FLAT = Math.PI / 2; // a ring lying down
const HELMETS = [addLeatherCap, addMailCoif, addNasalHelm, addBarbute, addGreatHelm];

// `wear(joint, geometry, material, { at, turn, scale })` puts a piece on the figure.
export function addHelmet(tier, wear, { head }, materials) {
  HELMETS[tier](wear, head, materials);
}

function addLeatherCap(wear, head, { leather, trim }) {
  wear(head, createDome(0.118, 14, 8, 0.47), leather, { at: [0, 0.012, -0.008], turn: [-0.12, 0, 0] });
  wear(head, createRing(0.112, 0.01, 4, 20), trim, { at: [0, 0.022, -0.004], turn: [FLAT - 0.12, 0, 0] });
}

function addMailCoif(wear, head, { mail, trim }) {
  wear(head, createDome(0.124, 16, 10, 0.64), mail, {
    at: [0, 0, -0.016],
    turn: [-0.32, 0, 0],
    scale: [1, 1.04, 1.08],
  });
  wear(head.parent, createCylinder(0.14, 0.2, 0.13, 14), mail, { at: [0, -0.01, -0.01] });
  const brow = new THREE.TorusGeometry(0.105, 0.009, 4, 18, Math.PI);
  wear(head, brow, trim, { at: [0, -0.005, 0.02], turn: [0.2, 0, 0] });
}

function addNasalHelm(wear, head, { steel, mail, trim }) {
  const turn = [-0.08, 0, 0];
  wear(head, createDome(0.124, 16, 10, 0.5), steel, { at: [0, 0.02, -0.005], turn, scale: [1, 1.3, 1.05] });
  wear(head, createCylinder(0.126, 0.126, 0.03, 18), trim, { at: [0, 0.025, -0.004], turn });
  wear(head, createBox(0.02, 0.1, 0.012), steel, { at: [0, -0.02, 0.122], turn }); // over the nose
  wear(head.parent, createCylinder(0.13, 0.18, 0.1, 14), mail, { at: [0, 0, -0.01] });
}

// Down to the jaw, with a T-shaped opening.
function addBarbute(wear, head, { steel, slit, trim }) {
  wear(head, createDome(0.13, 18, 12, 0.76), steel, { at: [0, 0.008, -0.004], scale: [0.98, 1.08, 1.04] });
  wear(head, createBox(0.12, 0.022, 0.03), slit, { at: [0, 0.018, 0.124] });
  wear(head, createBox(0.034, 0.1, 0.03), slit, { at: [0, -0.04, 0.128] });
  wear(head, createBox(0.016, 0.06, 0.24), trim, { at: [0, 0.13, -0.01], turn: [0.15, 0, 0] }); // its crest
  wear(head, createRing(0.128, 0.008, 4, 22), trim, { at: [0, -0.085, 0], turn: [FLAT, 0, 0] });
}

// A flat-topped bucket with eye slits, a cross and air holes on one side.
function addGreatHelm(wear, head, { steel, slit, trim }) {
  wear(head, createCylinder(0.128, 0.138, 0.27, 18), steel);
  wear(head, createCylinder(0.11, 0.128, 0.04, 18), steel, { at: [0, 0.152, 0] });
  for (const side of [-1, 1]) {
    wear(head, createBox(0.075, 0.016, 0.03), slit, { at: [side * 0.048, 0.02, 0.126], turn: [0, side * -0.25, 0] });
  }
  wear(head, createBox(0.022, 0.24, 0.02), trim, { at: [0, -0.01, 0.136] });
  wear(head, createBox(0.2, 0.02, 0.02), trim, { at: [0, 0.045, 0.127] });
  for (const y of [-0.05, -0.072]) {
    for (const x of [0.028, 0.05, 0.072]) wear(head, createSphere(0.007, 4, 3), slit, { at: [x, y, 0.135] });
  }
  wear(head, createRing(0.137, 0.009, 4, 22), trim, { at: [0, -0.13, 0], turn: [FLAT, 0, 0] });
}
