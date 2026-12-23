// The Dark fantasy people drawn in code: heroes until their models have loaded, townsfolk and other players.
// What the figure is made of, how it moves and what it holds are in hero/.
import * as THREE from 'three';
import { makeArmour } from './armour.js';
import { freeShapes } from './free-figure.js';
import { createAnimator } from './hero/animator.js';
import { addQuiver, buildBody } from './hero/body.js';
import { createCape } from './hero/cape.js';
import { createGear } from './hero/gear.js';
import { createMaterials } from './hero/materials.js';
import { getMove, getSkillMove, getSwing } from './hero/moves.js';
import { addRim } from './hero/rim-light.js';
import { setItemMaterialHook } from './item-models.js';
import { LOOKS } from './looks.js';

export { addRim };

const PISTOL_TIME = 700; // milliseconds the pistol stays in the hand

setItemMaterialHook(addRim);

export function makeHero(lookId) {
  const look = LOOKS[lookId] || LOOKS.hero0;
  const isHero = /^(warrior|archer|hero)/.test(lookId);
  const materials = createMaterials(look, isHero);
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(look.scale || 1);
  root.add(body);

  const joints = buildBody(body, look, isHero, materials);
  const [offArm, weaponArm] = joints.arms;
  const cape = isHero || look.cape ? createCape(joints.torso, look, materials) : null;
  if (look.quiver) addQuiver(joints.torso, materials);
  const gear = createGear({ weapon: weaponArm.hand, off: offArm.hand }, materials);
  const armour = createArmour(joints, materials);
  const animator = createAnimator({ root, body, joints, gear, materials, cape });
  const { state } = animator;
  let isSecondSwing = false;

  // Returns whether the figure has this move.
  function start(move) {
    if (!move) return false;
    animator.start(move);
    return true;
  }

  return {
    root,
    state,
    muzzle: joints.muzzle,
    get weapon() {
      return gear.weapon;
    },
    get modelled() {
      return gear.isModelled;
    },

    swing() {
      if (!gear.isRanged()) isSecondSwing = !isSecondSwing;
      start(getSwing(gear, isSecondSwing));
    },
    play: (name, seconds) => start(getMove(name, seconds)),
    skill: name => start(getSkillMove(name, gear)),
    shoot() {
      start(getMove('shot'));
      joints.pistol.visible = true;
      setTimeout(() => {
        joints.pistol.visible = false;
      }, PISTOL_TIME);
    },
    hurt: () => animator.flinch(),
    setDead: isDead => animator.setDead(isDead),
    setSit(isSitting) {
      state.isSitting = isSitting;
    },
    setLift(height) {
      state.height = height;
    },
    setGear(weapon, hasShield, weaponCode = 0, shieldCode = 0) {
      gear.hold(weapon, !!hasShield, weaponCode | 0, shieldCode | 0);
    },
    setArmour: pieces => armour.set(pieces),
    update: (dt, speed) => animator.update(dt, speed),

    // Once it has left.
    dispose() {
      gear.dispose();
      armour.dispose();
      animator.dispose();
      freeShapes(root);
    },
  };
}

// armour.js has its own short names for the joints: `n` is the off side, `p` the weapon's.
function createArmour({ head, torso, arms, legs, skirts }, materials) {
  const [offArm, weaponArm] = arms;
  const [offLeg, weaponLeg] = legs;
  const armour = makeArmour({
    head,
    torso,
    legs,
    arms: arms.map(({ shoulder, elbow, hand }) => ({ sh: shoulder, el: elbow, hand })),
    allMats: materials.all,
    joints: {
      head,
      torso,
      sh_n: offArm.shoulder,
      sh_p: weaponArm.shoulder,
      el_n: offArm.elbow,
      el_p: weaponArm.elbow,
      hand_n: offArm.hand,
      hand_p: weaponArm.hand,
      knee_n: offLeg.knee,
      knee_p: weaponLeg.knee,
      ankle_n: offLeg.ankle,
      ankle_p: weaponLeg.ankle,
      skirt_f: skirts.find(({ isBack }) => !isBack)?.panel,
      skirt_b: skirts.find(({ isBack }) => isBack)?.panel,
    },
  });
  materials.all.forEach(addRim); // the armour's own
  return armour;
}
