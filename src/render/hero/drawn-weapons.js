// Weapons and a shield drawn in code, shown until their models have loaded.
import * as THREE from 'three';
import { addPiece, createBox, createCone, createCylinder, createDome, createRing, createSphere } from './shapes.js';

const QUARTER_TURN = Math.PI / 2;
const SIDES = [-1, 1];

const SWORD = { bladeLength: 0.74, bladeWidth: 0.045, hiltLength: 0.12, guardWidth: 0.19, guardEnd: 0.095 };
const GREATSWORD = { bladeLength: 1.05, bladeWidth: 0.06, hiltLength: 0.24, guardWidth: 0.3, guardEnd: 0.15 };

const WEAPONS = {
  sword1: (holder, materials) => addSword(holder, materials, SWORD),
  sword2: (holder, materials) => addSword(holder, materials, GREATSWORD),
  hammer: addHammer,
  bow: addBow,
  crossbow: addCrossbow,
};

// Returns how far up the weapon its streak starts and ends, for the weapons that leave one.
export function drawWeapon(kind, holder, materials) {
  return WEAPONS[kind]?.(holder, materials) ?? null;
}

function addSword(holder, { grip, trim, blade, iron }, size) {
  const { bladeLength, bladeWidth, hiltLength, guardWidth, guardEnd } = size;
  const guardHeight = hiltLength - 0.05;
  const bladeStart = hiltLength - 0.04;
  addPiece(holder, createCylinder(0.017, 0.019, hiltLength, 8), grip, { at: [0, hiltLength / 2 - 0.06, 0] });
  addPiece(holder, createSphere(0.026, 8, 6), trim, { at: [0, -0.07, 0] }); // pommel
  addPiece(holder, createBox(guardWidth, 0.024, 0.036), trim, { at: [0, guardHeight, 0] });
  for (const side of SIDES) {
    addPiece(holder, createSphere(0.017, 6, 5), trim, { at: [side * guardEnd, guardHeight, 0] });
  }
  addPiece(holder, createBlade(bladeLength, bladeWidth), blade, { at: [0, bladeStart, 0] });
  const groove = createBox(0.008, bladeLength * 0.7, 0.014);
  addPiece(holder, groove, iron, { at: [0, bladeStart + bladeLength * 0.38, 0] });
  return { base: hiltLength + 0.1, tip: hiltLength + bladeLength - 0.06 };
}

function createBlade(length, width) {
  const outline = new THREE.Shape();
  outline.moveTo(-width / 2, 0);
  outline.lineTo(width / 2, 0);
  outline.lineTo(width * 0.42, length * 0.86);
  outline.lineTo(0, length);
  outline.lineTo(-width * 0.42, length * 0.86);
  outline.closePath();
  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth: 0.006,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  geometry.translate(0, 0, -0.003);
  return geometry;
}

function addHammer(holder, { wood, grip, iron, trim }) {
  addPiece(holder, createCylinder(0.022, 0.026, 1.12, 8), wood, { at: [0, 0.34, 0] });
  for (let index = 0; index < 3; index++) {
    addPiece(holder, createCylinder(0.028, 0.028, 0.05, 8), grip, { at: [0, -0.05 + index * 0.08, 0] });
  }
  addPiece(holder, createBox(0.28, 0.15, 0.15), iron, { at: [0, 0.9, 0] });
  for (const side of SIDES) {
    const face = { at: [side * 0.16, 0.9, 0], turn: [0, 0, QUARTER_TURN] };
    addPiece(holder, createCylinder(0.09, 0.075, 0.05, 8), iron, face);
  }
  addPiece(holder, createCone(0.035, 0.14, 6), iron, { at: [0, 1.03, 0] });
  addPiece(holder, createBox(0.3, 0.025, 0.16), trim, { at: [0, 0.83, 0] });
  return { base: 0.75, tip: 1 };
}

function addBow(holder, { wood, grip, bowstring }) {
  const outline = [
    [0.06, 0.66],
    [-0.02, 0.5],
    [-0.09, 0.24],
    [-0.1, 0],
    [-0.09, -0.24],
    [-0.02, -0.5],
    [0.06, -0.66],
  ];
  const curve = new THREE.CatmullRomCurve3(outline.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  addPiece(holder, new THREE.TubeGeometry(curve, 24, 0.013, 6), wood);
  addPiece(holder, createCylinder(0.02, 0.02, 0.12, 8), grip, { at: [-0.1, 0, 0] });
  addPiece(holder, createCylinder(0.0025, 0.0025, 1.32, 3), bowstring, { at: [0.06, 0, 0] });
}

function addCrossbow(holder, { wood, iron }) {
  addPiece(holder, createBox(0.05, 0.66, 0.07), wood, { at: [0, 0.16, 0] });
  addPiece(holder, createBox(0.03, 0.4, 0.02), iron, { at: [0, 0.3, 0.04] });
  const bow = new THREE.TorusGeometry(0.32, 0.016, 6, 16, Math.PI * 0.78);
  bow.rotateZ(Math.PI * 0.11);
  addPiece(holder, bow, iron, { at: [0, 0.3, 0], turn: [QUARTER_TURN, 0, 0] });
  const stirrup = createRing(0.05, 0.008, 4, 10);
  addPiece(holder, stirrup, iron, { at: [0, 0.52, 0], turn: [0, QUARTER_TURN, 0] });
}

// Broad at the top and pointed at the bottom, with a cross and a boss.
export function drawShield(holder, { shield, trim, steel }) {
  const outline = new THREE.Shape();
  outline.moveTo(-0.24, 0.26);
  outline.lineTo(0.24, 0.26);
  outline.quadraticCurveTo(0.25, -0.1, 0, -0.34);
  outline.quadraticCurveTo(-0.25, -0.1, -0.24, 0.26);
  const board = new THREE.ExtrudeGeometry(outline, {
    depth: 0.035,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.014,
    bevelSegments: 2,
    curveSegments: 10,
  });
  addPiece(holder, board, shield, { at: [0, 0, -0.02] });
  addPiece(holder, createBox(0.06, 0.5, 0.012), trim, { at: [0, -0.02, 0.03] });
  addPiece(holder, createBox(0.4, 0.06, 0.012), trim, { at: [0, 0.1, 0.03] });
  addPiece(holder, createDome(0.05, 10, 6, 0.5), steel, { at: [0, 0.06, 0.03], turn: [QUARTER_TURN, 0, 0] });
}
