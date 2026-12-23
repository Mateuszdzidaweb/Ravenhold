// Sitting, walking and standing, for the figures on joints. They start from an upright body (motion.js) and set the
// legs and arms anew. `phase` is in radians.
import { HIP_HEIGHT } from './body.js';

const QUARTER_TURN = Math.PI / 2;
const SEAT_HEIGHT = 0.52; // metres

export function sit({ hips, torso, head, legs, arms }, phase) {
  const [offArm, weaponArm] = arms;
  hips.position.y = SEAT_HEIGHT;
  for (const { hip, knee } of legs) {
    hip.rotation.x = -QUARTER_TURN;
    knee.rotation.x = QUARTER_TURN;
  }
  torso.rotation.x = 0.08 + Math.sin(phase * 0.7) * 0.02;
  offArm.sh.rotation.set(-0.7, 0, 0.1);
  offArm.el.rotation.set(-0.9, 0, 0);
  weaponArm.sh.rotation.set(-0.5 + Math.sin(phase * 0.5) * 0.15, 0, -0.1);
  weaponArm.el.rotation.set(-1.2, 0, 0);
  head.rotation.y = Math.sin(phase * 0.3) * 0.4;
  head.rotation.x = Math.sin(phase * 0.21) * 0.08;
}

// `run`: from 0, a slow walk, to 1.
export function walk({ hips, torso, legs, arms }, phase, run) {
  const [offArm, weaponArm] = arms;
  const [offLeg, weaponLeg] = legs;
  const stride = Math.sin(phase);
  const lift = Math.cos(phase);
  const reach = 0.35 + run * 0.45;
  offLeg.hip.rotation.x = stride * reach;
  weaponLeg.hip.rotation.x = -stride * reach;
  offLeg.knee.rotation.x = Math.max(0, -lift) * (0.6 + run * 0.8);
  weaponLeg.knee.rotation.x = Math.max(0, lift) * (0.6 + run * 0.8);
  hips.position.y = HIP_HEIGHT - 0.02 + Math.abs(lift) * 0.05 * (0.5 + run);
  torso.rotation.x = 0.05 + run * 0.12;
  torso.rotation.y = stride * 0.12;
  offArm.sh.rotation.set(-stride * reach * 0.9, 0, 0.1);
  offArm.el.rotation.set(-0.3 - run * 0.6, 0, 0);
  weaponArm.sh.rotation.set(stride * reach * 0.6 - 0.2, 0, -0.1);
  weaponArm.el.rotation.set(-0.5 - run * 0.4, 0, 0);
}

export function stand({ hips, torso, head, legs, arms }, phase) {
  const [offArm, weaponArm] = arms;
  const [offLeg, weaponLeg] = legs;
  const breath = Math.sin(phase * 1.2);
  for (const { hip, knee } of legs) {
    hip.rotation.x = 0;
    knee.rotation.x = 0;
  }
  offLeg.hip.rotation.z = 0.04;
  weaponLeg.hip.rotation.z = -0.04;
  torso.rotation.x = breath * 0.015;
  hips.position.y = HIP_HEIGHT + breath * 0.004;
  offArm.sh.rotation.set(0.05, 0, 0.12 + breath * 0.02);
  offArm.el.rotation.set(-0.15, 0, 0);
  weaponArm.sh.rotation.set(-0.35, 0, -0.15);
  weaponArm.el.rotation.set(-0.6, 0, 0);
  head.rotation.y = Math.sin(phase * 0.25) * 0.25;
}
