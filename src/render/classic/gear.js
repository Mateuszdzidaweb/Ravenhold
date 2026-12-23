// The weapon and shield a classic figure holds, from what the player wears.
import * as THREE from 'three';
import { freeShapes } from '../free-figure.js';
import { addPiece, createBox, createCylinder, createJoint, createRing, createSphere } from '../hero/shapes.js';

const HELD_AHEAD = Math.PI / 2 - 0.2; // radians

const WEAPONS = {
  sword1: buildSword,
  sword2: buildGreatsword,
  hammer: buildHammer,
  bow: buildBow,
  crossbow: buildCrossbow,
};

// `sabre`: the look's own (carried.js), or null.
export function createGear([offArm, weaponArm], materials, sabre) {
  const hands = { weapon: createJoint(weaponArm.hand), off: createJoint(offArm.hand) };
  let held; // { weapon, hasShield }

  return {
    // `weapon`: its base in shared/items.js, or nothing for the look's own.
    hold(weapon, hasShield) {
      if (held && weapon === held.weapon && hasShield === held.hasShield) return;
      held = { weapon, hasShield };
      for (const hand of Object.values(hands)) {
        freeShapes(hand);
        hand.clear();
      }
      if (sabre) sabre.visible = !weapon;
      WEAPONS[weapon]?.(hands, materials);
      if (hasShield) buildShield(hands.off, materials);
    },
  };
}

function buildSword({ weapon }, { leather, trim, steel }) {
  weapon.rotation.set(HELD_AHEAD, 0, 0);
  addPiece(weapon, createCylinder(0.018, 0.02, 0.13, 6), leather);
  addPiece(weapon, createBox(0.16, 0.025, 0.035), trim, { at: [0, 0.08, 0] });
  addPiece(weapon, createBox(0.032, 0.78, 0.008), steel, { at: [0, 0.48, 0] });
}

function buildGreatsword({ weapon }, { leather, trim, steel }) {
  weapon.rotation.set(HELD_AHEAD, 0, 0);
  addPiece(weapon, createCylinder(0.018, 0.02, 0.26, 6), leather);
  addPiece(weapon, createBox(0.3, 0.025, 0.035), trim, { at: [0, 0.08, 0] });
  addPiece(weapon, createBox(0.05, 1.15, 0.008), steel, { at: [0, 0.665, 0] });
}

function buildHammer({ weapon }, { wood, iron }) {
  weapon.rotation.set(HELD_AHEAD, 0, 0);
  addPiece(weapon, createCylinder(0.022, 0.025, 1.1, 6), wood, { at: [0, 0.35, 0] });
  addPiece(weapon, createBox(0.34, 0.2, 0.2), iron, { at: [0, 0.92, 0] });
  addPiece(weapon, createBox(0.06, 0.24, 0.24), iron, { at: [0.18, 0.92, 0] });
}

function buildBow({ weapon, off }, { wood, bowstring }) {
  weapon.rotation.set(0, 0, 0);
  off.rotation.set(0, Math.PI / 2, 0);
  const limbs = new THREE.TorusGeometry(0.62, 0.016, 5, 20, Math.PI * 0.9);
  addPiece(off, limbs, wood, { at: [-0.45, 0, 0], turn: [0, 0, Math.PI * 0.05] });
  addPiece(off, createCylinder(0.003, 0.003, 1.14, 3), bowstring, { at: [0.09, 0, 0] });
}

function buildCrossbow({ weapon }, { wood, iron }) {
  weapon.rotation.set(Math.PI / 2, 0, 0);
  addPiece(weapon, createBox(0.06, 0.62, 0.08), wood, { at: [0, 0.18, 0] });
  const limbs = new THREE.TorusGeometry(0.32, 0.018, 5, 14, Math.PI * 0.8).rotateZ(Math.PI * 0.1);
  addPiece(weapon, limbs, iron, { at: [0, 0.36, 0], turn: [Math.PI / 2, 0, 0] });
}

function buildShield(off, { shield, steel }) {
  off.rotation.set(0, 0, 0);
  addPiece(off, createCylinder(0.32, 0.32, 0.05, 16), shield, {
    at: [0.02, -0.05, 0.06],
    turn: [0, 0, Math.PI / 2],
  });
  addPiece(off, createRing(0.32, 0.025, 5, 20), steel, { at: [0.05, -0.05, 0.06], turn: [0, Math.PI / 2, 0] });
  addPiece(off, createSphere(0.07, 8, 6), steel, { at: [0.06, -0.05, 0.06] });
}
