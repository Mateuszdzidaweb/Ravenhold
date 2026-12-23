// High fantasy's people: armoured knights, robed mages, hooded rangers and risen skeletons. They are on the same joints
// as Classic's figures (../classic/), so they move the same way.
import * as THREE from 'three';
import { createMotion } from '../classic/motion.js';
import { freeShapes } from '../free-figure.js';
import { buildBody } from './body.js';
import { addCape } from './cape.js';
import { addHelmet } from './helmets.js';
import { FANTASY_LOOKS } from './looks.js';
import { createMaterials } from './materials.js';
import { addCastingOrb, addWeapon } from './weapons.js';

export function createFantasyFigure(lookId) {
  const look = FANTASY_LOOKS[lookId] || FANTASY_LOOKS.hero0;
  const materials = createMaterials(look);
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(look.scale || 1);
  root.add(body);
  const { neck, ...joints } = buildBody(body, look, materials);

  const extra = [];
  if (look.cape) extra.push(addCape(joints.torso, materials));
  addHelmet({ head: joints.head, neck }, look, materials);
  const moveWeapon = addWeapon(joints.arms, look, materials);
  if (moveWeapon) extra.push(moveWeapon);
  const { pistol, muzzle } = addCastingOrb(joints.arms, materials);

  const motion = createMotion({ root, body, ...joints, pistol, muzzle, allMats: materials.all, extra });
  return Object.assign(motion, { dispose: () => freeShapes(root) });
}
