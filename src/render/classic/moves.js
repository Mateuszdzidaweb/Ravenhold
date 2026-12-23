// What the figures on joints do in a fight, over the pose they stand or walk in (poses.js).
// `progress` goes from 0 to 1.
import { HIP_HEIGHT } from './body.js';

const HALF_TURN = Math.PI;
const QUARTER_TURN = Math.PI / 2;
const BODY_THICKNESS = 0.12; // metres it lies off the ground

const MOVES = {
  bow: shootBow,
  xbow: shootCrossbow,
  roll,
  spin,
  slam,
  cry,
};

// How far from `start` to `end`, from 0 to 1.
const between = (progress, start, end) => Math.max(0, Math.min(1, (progress - start) / (end - start)));

export const hasMove = name => Object.hasOwn(MOVES, name);

export function doMove(rig, name, progress) {
  MOVES[name](rig, progress);
}

function shootBow({ torso, arms }, progress) {
  const [offArm, weaponArm] = arms;
  const pull = between(progress, 0, 0.45) * (1 - between(progress, 0.55, 1));
  offArm.sh.rotation.set(-QUARTER_TURN, 0, 0.15);
  offArm.el.rotation.set(0, 0, 0);
  weaponArm.sh.rotation.set(0.1 - QUARTER_TURN, 0, -0.5 * pull);
  weaponArm.el.rotation.set(-1.6 * pull, 0, 0);
  torso.rotation.y = 0.5;
}

function shootCrossbow({ arms }, progress) {
  const [offArm, weaponArm] = arms;
  const kick = progress > 0.3 && progress < 0.45 ? 0.3 : 0;
  const raise = -QUARTER_TURN * between(progress, 0, 0.2) - kick;
  offArm.sh.rotation.set(raise, 0, -0.2);
  weaponArm.sh.rotation.set(raise, 0, 0.1);
  weaponArm.el.rotation.set(-0.2, 0, 0);
  offArm.el.rotation.set(-0.5, 0, 0);
}

function roll({ body, hips, legs, arms }, progress) {
  const [offArm, weaponArm] = arms;
  const tuck = Math.sin(progress * Math.PI);
  body.rotation.x = progress * Math.PI * 2;
  body.position.y = tuck * 0.35;
  hips.position.y = HIP_HEIGHT - 0.35 * tuck;
  for (const { hip, knee } of legs) {
    hip.rotation.x = -1.4 * tuck;
    knee.rotation.x = 2 * tuck;
  }
  offArm.sh.rotation.set(-1.2, 0, 0.3);
  weaponArm.sh.rotation.set(-1.2, 0, -0.3);
}

function spin({ body, arms }, progress) {
  const [offArm, weaponArm] = arms;
  const turns = 3;
  body.rotation.y = progress * turns * 2 * Math.PI;
  weaponArm.sh.rotation.set(-QUARTER_TURN, 0, -1.2);
  offArm.sh.rotation.set(-0.4, 0, 1);
}

function slam({ hips, torso, arms }, progress) {
  const up = between(progress, 0, 0.45);
  const down = between(progress, 0.45, 0.65);
  for (const { sh: shoulder, el: elbow } of arms) {
    shoulder.rotation.set(-HALF_TURN * 0.95 * up + 2.4 * down, 0, 0);
    elbow.rotation.set(-0.3, 0, 0);
  }
  torso.rotation.x = -0.2 * up + 0.5 * down;
  hips.position.y = HIP_HEIGHT - 0.15 * down;
}

function cry({ torso, head, arms }) {
  const [offArm, weaponArm] = arms;
  offArm.sh.rotation.set(-0.6, 0, 1.2);
  weaponArm.sh.rotation.set(-0.6, 0, -1.2);
  torso.rotation.x = -0.25;
  head.rotation.x = -0.4;
}

export function swingWeapon({ hips, torso, arms }, progress, isTwoHanded) {
  const [offArm, weaponArm] = arms;
  const windUp = between(progress, 0, 0.35);
  const strike = between(progress, 0.35, 0.65);
  const recovery = between(progress, 0.7, 1);
  const angle = -2.6 * windUp + 3.4 * strike + 0.6 * recovery;
  const aside = -0.5 * windUp * (1 - strike) - 0.1;
  weaponArm.sh.rotation.set(angle * (1 - recovery) - 0.35 * recovery, 0, aside);
  weaponArm.el.rotation.set(-0.3 + 0.2 * strike, 0, 0);
  if (isTwoHanded) {
    offArm.sh.rotation.copy(weaponArm.sh.rotation);
    offArm.sh.rotation.z = 0.3;
    offArm.el.rotation.set(-0.6, 0, 0);
  }
  torso.rotation.y = 0.5 * windUp - 0.9 * strike * (1 - recovery);
  hips.rotation.y = -0.2 * strike;
}

export function firePistol({ torso, arms }, progress) {
  const [offArm] = arms;
  const raise = between(progress, 0, 0.2);
  const kick = Math.sin(between(progress, 0.25, 0.4) * Math.PI);
  offArm.sh.rotation.set(-QUARTER_TURN * raise - kick * 0.4, 0, 0);
  offArm.el.rotation.set(0, 0, 0);
  torso.rotation.y = 0.35 * raise;
}

// Onto its back, over whatever it was doing.
export function fallDead({ body, hips, legs, arms }, progress) {
  const [offArm, weaponArm] = arms;
  body.rotation.x = -QUARTER_TURN * progress;
  body.position.y = BODY_THICKNESS * progress;
  hips.position.y = HIP_HEIGHT;
  for (const { hip, knee } of legs) {
    hip.rotation.x = 0.1;
    knee.rotation.x = 0.2;
  }
  offArm.sh.rotation.set(-2.6 * progress, 0, 0.4);
  weaponArm.sh.rotation.set(-2.8 * progress, 0, -0.5);
}
