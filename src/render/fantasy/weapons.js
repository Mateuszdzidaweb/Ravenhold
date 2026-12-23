// What High fantasy's figures carry: swords, a staff, a spear, and the light in the off hand when they cast.
import * as THREE from 'three';
import {
  addPiece,
  createBox,
  createCone,
  createCylinder,
  createJoint,
  createRing,
  createSphere,
} from '../hero/shapes.js';

const QUARTER_TURN = Math.PI / 2;
const ORB_HEIGHT = 1.25; // metres up the staff
const STAFF_RINGS = 4;

// Sizes in metres.
const SWORDS = {
  longsword: { length: 0.9, width: 0.035, grip: 0.14, guard: 0.18, blade: 'steel', canHaveRunes: true },
  shortsword: { length: 0.62, width: 0.035, grip: 0.14, guard: 0.18, blade: 'steel' },
  rustsword: { length: 0.7, width: 0.035, grip: 0.14, guard: 0.18, blade: 'rust' },
  greatsword: { length: 1.25, width: 0.06, grip: 0.26, guard: 0.28, blade: 'rust' },
};

// If the weapon moves by itself, returns what moves it, to run every frame with (seconds, speed, phase).
export function addWeapon([, weaponArm], look, materials) {
  const weapon = createJoint(weaponArm.hand);
  if (look.weapon === 'staff') return addStaff(weapon, materials);
  if (look.weapon === 'spear') addSpear(weapon, materials);
  else if (look.weapon) addSword(weapon, SWORDS[look.weapon], look, materials);
  return null;
}

function addSword(weapon, { length, width, grip, guard, blade, canHaveRunes }, look, materials) {
  const { leather, trim, glow } = materials;
  const metal = materials[blade];
  weapon.rotation.x = QUARTER_TURN - 0.2;
  addPiece(weapon, createCylinder(0.018, 0.02, grip, 6), leather);
  addPiece(weapon, createBox(guard, 0.025, 0.035), trim, { at: [0, 0.08, 0] });
  addPiece(weapon, createSphere(0.03, 8, 6), trim, { at: [0, -0.08, 0] });
  addPiece(weapon, createBox(width, length, 0.008), metal, { at: [0, length / 2 + 0.09, 0] });
  const point = createCone(width / 1.4, 0.08, 4);
  addPiece(weapon, point, metal, { at: [0, length + 0.13, 0], turn: [0, Math.PI / 4, 0], scale: [1, 1, 0.2] });
  if (!look.glow || !canHaveRunes) return;
  addPiece(weapon, createBox(0.008, length * 0.8, 0.01), glow, { at: [0, length * 0.5 + 0.1, 0] });
}

function addStaff(weapon, { wood, trim, glow }) {
  weapon.rotation.x = 0.25 - QUARTER_TURN;
  addPiece(weapon, createCylinder(0.022, 0.028, 1.7, 7), wood, { at: [0, 0.3, 0] });
  for (let index = 0; index < STAFF_RINGS; index++) {
    addPiece(weapon, createRing(0.06, 0.01, 4, 10), trim, {
      at: [0, 1.15 + index * 0.012, 0],
      turn: [QUARTER_TURN + index * 0.4, index, 0],
    });
  }
  const orb = addPiece(weapon, new THREE.OctahedronGeometry(0.07, 0), glow, { at: [0, ORB_HEIGHT, 0] });
  return (dt, speed, phase) => {
    orb.rotation.y += dt * 2;
    orb.position.y = ORB_HEIGHT + Math.sin(phase * 2) * 0.015;
  };
}

function addSpear(weapon, { wood, steel }) {
  weapon.rotation.x = 0.1 - QUARTER_TURN;
  addPiece(weapon, createCylinder(0.018, 0.018, 2.2, 6), wood, { at: [0, 0.55, 0] });
  addPiece(weapon, createCone(0.035, 0.32, 4), steel, { at: [0, 1.8, 0] });
}

// It takes the place of Classic's pistol, whose name ../classic/motion.js uses: seen only while a shot is fired.
// `muzzle`: where the shots come from.
export function addCastingOrb([offArm], { spell }) {
  const pistol = createJoint(offArm.hand);
  pistol.visible = false;
  addPiece(pistol, createSphere(0.06, 12, 8), spell, { at: [0, -0.05, 0.03] });
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, -0.06, 0.05);
  pistol.add(muzzle);
  return { pistol, muzzle };
}
