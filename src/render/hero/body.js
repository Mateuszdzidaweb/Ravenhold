// The figure's body: its joints from the hips out, with legs, chest, skirts and arms. The older figures have the same
// joints, so armour (armour.js) fits both.
import * as THREE from 'three';
import { addHead } from './head.js';
import {
  addPiece,
  createBox,
  createCapsule,
  createCone,
  createCylinder,
  createJoint,
  createRing,
  createSphere,
  createTurned,
  mergePieces,
} from './shapes.js';

export const HIP_HEIGHT = 0.94; // metres

const QUARTER_TURN = Math.PI / 2;
const SIDES = [-1, 1]; // the off hand's side, then the weapon's

export function buildBody(parent, look, isHero, materials) {
  const hips = createJoint(parent, 0, HIP_HEIGHT, 0);
  const torso = createJoint(hips);
  addPelvis(hips, materials);
  const legs = SIDES.map(side => addLeg(hips, side, materials));
  addChest(torso, look, materials);
  if (look.sword && !isHero) addScabbard(hips, materials);
  const skirts = look.dress ? addDress(hips, materials) : addSkirts(hips, getSkirtLength(look, isHero), materials);
  const arms = SIDES.map(side => addArm(torso, side, materials));
  const { neck, head } = addHead(torso, look, materials);
  if (look.halberd) addHalberd(arms[1].hand, materials);
  const { pistol, muzzle } = addPistol(arms[0].hand, materials);
  const joints = [hips, torso, neck, head, ...skirts.map(({ panel }) => panel)];
  for (const limb of [...legs, ...arms]) {
    joints.push(...Object.values(limb));
  }
  joints.forEach(mergePieces);
  return { hips, torso, neck, head, legs, arms, skirts, pistol, muzzle };
}

function addPelvis(hips, { pants }) {
  const pelvis = createTurned(
    [
      [0.15, 0.08],
      [0.155, 0.02],
      [0.148, -0.05],
      [0.12, -0.11],
      [0.05, -0.14],
    ],
    16,
  );
  addPiece(hips, pelvis, pants, { scale: [1, 1, 0.74] });
}

function addLeg(hips, side, { pants, boot, dark }) {
  const hip = createJoint(hips, side * 0.093, -0.04, 0);
  const thigh = createTurned(
    [
      [0.086, 0.05],
      [0.09, -0.05],
      [0.083, -0.18],
      [0.068, -0.33],
      [0.056, -0.44],
    ],
    12,
  );
  addPiece(hip, thigh, pants, { scale: [1, 1, 0.92] });

  const knee = createJoint(hip, 0, -0.44, 0);
  addPiece(knee, createSphere(0.058, 10, 8), pants, { at: [0, 0, 0.006] });
  const shin = createTurned(
    [
      [0.057, 0.02],
      [0.063, -0.07],
      [0.058, -0.16],
      [0.045, -0.3],
      [0.04, -0.4],
    ],
    12,
  );
  addPiece(knee, shin, pants);
  const bootLeg = createTurned(
    [
      [0.07, -0.07],
      [0.069, -0.14],
      [0.062, -0.24],
      [0.053, -0.34],
      [0.05, -0.41],
    ],
    12,
    { isClosed: false },
  );
  addPiece(knee, bootLeg, boot);
  addPiece(knee, createRing(0.07, 0.012, 5, 16), boot, { at: [0, -0.07, 0], turn: [QUARTER_TURN, 0, 0] });

  const ankle = createJoint(knee, 0, -0.4, 0);
  const foot = createCapsule(0.048, 0.1, 4, 8);
  addPiece(ankle, foot, boot, { at: [0, -0.03, 0.045], turn: [QUARTER_TURN, 0, 0], scale: [1, 0.75, 1] });
  addPiece(ankle, createSphere(0.052, 10, 8), boot, { at: [0, -0.03, -0.005], scale: [1, 0.8, 1] });
  addPiece(ankle, createBox(0.1, 0.016, 0.24), dark, { at: [0, -0.064, 0.04] }); // the sole
  return { hip, knee, ankle };
}

function addChest(torso, look, { coat, trim, leather, shirt }) {
  const chest = createTurned(
    [
      [0.152, 0],
      [0.156, 0.07],
      [0.146, 0.16],
      [0.164, 0.29],
      [0.176, 0.39],
      [0.175, 0.47],
      [0.152, 0.54],
      [0.09, 0.59],
      [0.05, 0.61],
    ],
    18,
  );
  addPiece(torso, chest, coat, { at: [0, 0, 0.005], scale: [1, 1, 0.66] });
  const shoulders = createCylinder(0.06, 0.168, 0.1, 14);
  addPiece(torso, shoulders, coat, { at: [0, 0.555, -0.008], scale: [1, 1, 0.55] });
  for (const side of SIDES) {
    addPiece(torso, createSphere(0.068, 10, 8), coat, { at: [side * 0.068, 0.405, 0.062], scale: [1, 0.78, 0.5] });
  }
  addPiece(torso, createBox(0.03, 0.46, 0.012), trim, { at: [0, 0.3, 0.108], turn: [-0.05, 0, 0] }); // buttons
  // the belt, its buckle and a pouch
  addPiece(torso, createCylinder(0.159, 0.159, 0.05, 18), leather, { at: [0, 0.065, 0.004], scale: [1, 1, 0.7] });
  addPiece(torso, createBox(0.05, 0.045, 0.014), trim, { at: [0, 0.065, 0.116] });
  addPiece(torso, createBox(0.06, 0.07, 0.04), leather, { at: [-0.12, 0.03, 0.06], turn: [0, 0.5, 0] });
  const collar = createRing(0.066, 0.016, 6, 16);
  addPiece(torso, collar, shirt, { at: [0, 0.6, 0], turn: [QUARTER_TURN, 0, 0], scale: [1, 0.8, 1] });
  if (look.apron) addPiece(torso, createBox(0.26, 0.66, 0.016), shirt, { at: [0, 0.12, 0.118] });
}

function addScabbard(hips, { leather }) {
  const scabbard = createCylinder(0.02, 0.012, 0.75, 6);
  addPiece(hips, scabbard, leather, { at: [-0.2, -0.25, -0.06], turn: [0.45, 0, -0.15] });
}

// One piece, which doesn't swing: it has no panels to move.
function addDress(hips, { coatInside }) {
  const dress = createTurned(
    [
      [0.16, 0.06],
      [0.2, -0.2],
      [0.27, -0.5],
      [0.33, -0.84],
    ],
    18,
    { isClosed: false },
  );
  addPiece(hips, dress, coatInside);
  return [];
}

function getSkirtLength(look, isHero) {
  if (look.short) return 0.2;
  return isHero ? 0.34 : 0.5;
}

// The coat's skirts, a front and a back panel that swing with the legs.
function addSkirts(hips, length, { coatInside }) {
  const halfWidth = 1.22; // radians
  return [false, true].map(isBack => {
    const panel = createJoint(hips, 0, 0.02, 0);
    const cloth = createTurned(
      [
        [0.158, 0.04],
        [0.172, -0.06],
        [0.2, -0.2],
        [0.226, -length],
      ],
      10,
      { isClosed: false, start: isBack ? Math.PI - halfWidth : -halfWidth, sweep: halfWidth * 2 },
    );
    addPiece(panel, cloth, coatInside, { scale: [1, 1, 0.82] });
    return { panel, isBack };
  });
}

function addArm(torso, side, { coat, leather, trim, skin }) {
  const shoulder = createJoint(torso, side * 0.205, 0.515, 0);
  addPiece(shoulder, createSphere(0.068, 12, 10), coat, { at: [0, -0.012, 0], scale: [1, 0.88, 1] });
  const upperArm = createTurned(
    [
      [0.064, 0],
      [0.062, -0.1],
      [0.054, -0.2],
      [0.047, -0.3],
    ],
    12,
  );
  addPiece(shoulder, upperArm, coat);

  const elbow = createJoint(shoulder, 0, -0.3, 0);
  addPiece(elbow, createSphere(0.047, 10, 8), coat);
  const forearm = createTurned(
    [
      [0.047, 0],
      [0.05, -0.06],
      [0.043, -0.15],
      [0.036, -0.25],
    ],
    12,
  );
  addPiece(elbow, forearm, coat);
  const bracer = createTurned(
    [
      [0.053, -0.09],
      [0.05, -0.16],
      [0.043, -0.245],
    ],
    12,
    { isClosed: false },
  );
  addPiece(elbow, bracer, leather);
  addPiece(elbow, createRing(0.052, 0.007, 4, 14), trim, { at: [0, -0.09, 0], turn: [QUARTER_TURN, 0, 0] });

  const hand = createJoint(elbow, 0, -0.27, 0);
  addPiece(hand, createSphere(0.034, 10, 8), skin, { at: [0, 0, 0.004], scale: [1, 1.22, 0.7] });
  addPiece(hand, createCapsule(0.017, 0.044, 3, 8), skin, { at: [0, -0.03, 0.018], turn: [0, 0, QUARTER_TURN] });
  const thumb = createCapsule(0.012, 0.026, 3, 6);
  addPiece(hand, thumb, skin, { at: [-side * 0.026, -0.002, 0.024], turn: [0.3, 0, -side * 0.5] });
  return { shoulder, elbow, hand };
}

function addHalberd(hand, { leather, steel }) {
  const pole = createJoint(hand);
  pole.rotation.x = 0.1 - QUARTER_TURN;
  addPiece(pole, createCylinder(0.018, 0.018, 2.2, 6), leather, { at: [0, 0.55, 0] });
  addPiece(pole, createBox(0.02, 0.24, 0.18), steel, { at: [0, 1.55, 0.05] });
  addPiece(pole, createCone(0.025, 0.3, 4), steel, { at: [0, 1.78, 0] });
}

// Hidden until it is fired.
function addPistol(hand, { leather, steel }) {
  const pistol = createJoint(hand);
  pistol.visible = false;
  pistol.rotation.x = QUARTER_TURN;
  addPiece(pistol, createBox(0.03, 0.11, 0.05), leather, { at: [0, -0.01, 0] });
  addPiece(pistol, createCylinder(0.012, 0.014, 0.28, 8), steel, { at: [0, 0.12, 0.02] });
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.27, 0.02);
  pistol.add(muzzle);
  return { pistol, muzzle };
}

export function addQuiver(torso, { leather, trim, wood, shirt }) {
  const quiver = createJoint(torso, 0.09, 0.3, -0.17);
  quiver.rotation.set(0.35, 0, -0.35);
  addPiece(quiver, createCylinder(0.055, 0.048, 0.5, 10), leather);
  addPiece(quiver, createRing(0.056, 0.008, 4, 12), trim, { at: [0, 0.24, 0], turn: [QUARTER_TURN, 0, 0] });
  for (let index = 0; index < 6; index++) {
    const x = -0.025 + (index % 3) * 0.025;
    const z = -0.015 + ((index >> 1) & 1) * 0.03;
    addPiece(quiver, createCylinder(0.005, 0.005, 0.6, 3), wood, { at: [x, 0.1, z] });
    addPiece(quiver, createCone(0.014, 0.05, 3), shirt, { at: [x, 0.42, z] }); // its feathers
  }
}
