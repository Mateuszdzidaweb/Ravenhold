// A person made of simple shapes on joints, for the themes other than Dark fantasy.
import * as THREE from 'three';
import { makeArmour } from '../armour.js';
import { freeShapes } from '../free-figure.js';
import { LOOKS } from '../looks.js';
import { buildBody } from './body.js';
import { addHalberd, addPistol, addQuiver, addSabre } from './carried.js';
import { createGear } from './gear.js';
import { createMaterials } from './materials.js';
import { createMotion } from './motion.js';

export function createClassicFigure(lookId) {
  const look = LOOKS[lookId] || LOOKS.hero0;
  const materials = createMaterials(look);
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(look.scale || 1);
  root.add(body);
  const joints = buildBody(body, look, materials);

  const sabre = look.sword ? addSabre(joints, materials, { isShort: lookId === 'bandit' }) : null;
  if (look.halberd) addHalberd(joints, materials);
  const { pistol, muzzle } = addPistol(joints, materials, { hasHolster: lookId.startsWith('hero') });
  const gear = createGear(joints.arms, materials, sabre);
  if (look.quiver) addQuiver(joints.torso, materials);
  const armour = makeArmour({ ...joints, allMats: materials.all });

  const motion = createMotion({ root, body, ...joints, pistol, muzzle, allMats: materials.all });
  return Object.assign(motion, {
    setGear(weapon, hasShield) {
      gear.hold(weapon, Boolean(hasShield));
      motion.weapon = weapon;
    },
    setArmour: pieces => armour.set(pieces),
    dispose: () => freeShapes(root),
  });
}
