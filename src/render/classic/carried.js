// What a classic figure carries by its look: a sabre and its scabbard, a halberd, a pistol, a quiver.
import * as THREE from 'three';
import { addPiece, createBox, createCone, createCylinder, createJoint } from '../hero/shapes.js';

const ARROWS = 5;

// Returns the sabre: it is put away for another weapon (gear.js).
export function addSabre({ hips, arms }, { leather, trim, steel }, { isShort }) {
  const [, weaponArm] = arms;
  const sabre = createJoint(weaponArm.hand);
  sabre.rotation.x = Math.PI / 2 - 0.2;
  const guard = new THREE.TorusGeometry(0.055, 0.009, 4, 10, Math.PI);
  addPiece(sabre, createCylinder(0.018, 0.02, 0.12, 6), leather);
  addPiece(sabre, guard, trim, { at: [0, 0.06, 0.02], turn: [0, Math.PI / 2, 0] });
  addPiece(sabre, createBox(0.12, 0.015, 0.03), trim, { at: [0, 0.07, 0] });
  addPiece(sabre, createBox(0.028, isShort ? 0.62 : 0.78, 0.006), steel, { at: [0, isShort ? 0.38 : 0.46, 0] });
  const scabbard = createCylinder(0.02, 0.012, 0.75, 6);
  addPiece(hips, scabbard, leather, { at: [-0.2, -0.25, -0.06], turn: [0.45, 0, -0.15] });
  return sabre;
}

export function addHalberd({ arms }, { leather, steel }) {
  const [, weaponArm] = arms;
  const halberd = createJoint(weaponArm.hand);
  halberd.rotation.x = 0.1 - Math.PI / 2;
  addPiece(halberd, createCylinder(0.018, 0.018, 2.2, 6), leather, { at: [0, 0.55, 0] });
  addPiece(halberd, createBox(0.02, 0.24, 0.18), steel, { at: [0, 1.55, 0.05] });
  addPiece(halberd, createCone(0.025, 0.3, 4), steel, { at: [0, 1.78, 0] });
}

// In the off hand, and seen only while it fires (motion.js). `muzzle`: where its shots come from.
export function addPistol({ hips, arms }, { leather, steel }, { hasHolster }) {
  const [offArm] = arms;
  const pistol = createJoint(offArm.hand);
  pistol.visible = false;
  pistol.rotation.x = Math.PI / 2;
  addPiece(pistol, createBox(0.03, 0.11, 0.05), leather, { at: [0, -0.01, 0] });
  addPiece(pistol, createCylinder(0.012, 0.014, 0.28, 8), steel, { at: [0, 0.12, 0.02] });
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.27, 0.02);
  pistol.add(muzzle);
  if (hasHolster) addPiece(hips, createBox(0.04, 0.18, 0.05), leather, { at: [0.17, 0, 0.1], turn: [0.3, 0, 0] });
  return { pistol, muzzle };
}

export function addQuiver(torso, { leather, wood }) {
  const quiver = createJoint(torso, 0.08, 0.32, -0.16);
  quiver.rotation.set(0.35, 0, -0.35);
  addPiece(quiver, createCylinder(0.06, 0.05, 0.5, 8), leather);
  for (let index = 0; index < ARROWS; index++) {
    const at = [-0.03 + index * 0.015, 0.1, 0.02 * (index % 2)];
    addPiece(quiver, createCylinder(0.006, 0.006, 0.6, 3), wood, { at });
  }
}
