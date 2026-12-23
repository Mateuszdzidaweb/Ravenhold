// Walking and running. The stride matches the speed, so the feet don't slide.
import { clamp01, lerp, smooth } from '../easing.js';
import { blendPose } from './pose.js';

const FULL_TURN = Math.PI * 2;
const WALK_STRIDE = 1.3; // metres for both steps
const RUN_STRIDE = 2.3;
const AIM_ARM_SWING = 0.25; // a weapon held in both hands keeps the arms still
const BLADE_ARM_SWING = 0.7;

// Speeds are in metres per second. Both return 0 to 1.
export const getWalkShare = speed => smooth(clamp01((speed - 0.15) / 0.9));
export const getRunShare = speed => smooth(clamp01((speed - 2.2) / 2));

// How far the legs turn through their cycle in this time, in radians.
export function getStrideTurn(speed, dt) {
  return ((speed * dt) / lerp(WALK_STRIDE, RUN_STRIDE, getRunShare(speed))) * FULL_TURN;
}

// `phase`: where the legs are in their cycle, in radians. `readiness`: 0 at ease, 1 ready to fight.
export function walk(pose, { phase, speed, readiness }, gear) {
  const share = getWalkShare(speed);
  if (share <= 0.001) return;
  const stride = { sway: Math.sin(phase), reach: Math.cos(phase), run: getRunShare(speed), readiness };
  const arms = getArms(pose, stride, gear);
  blendPose(pose, getLegs(stride), share);
  blendPose(pose, getBody(pose, stride), share);
  blendPose(pose, arms, share);
}

function getLegs({ sway, reach, run }) {
  const weapon = getLeg(sway, reach, run);
  const off = getLeg(-sway, -reach, run);
  return {
    weaponHip: weapon.hip,
    weaponKnee: weapon.knee,
    weaponAnkle: weapon.getAnkle(1),
    weaponLegSplay: 0.02,
    offHip: off.hip,
    offKnee: off.knee,
    offAnkle: off.getAnkle(-1),
    offLegSplay: -0.02,
  };
}

function getLeg(sway, reach, run) {
  const hip = -sway * lerp(0.42, 0.72, run);
  const lifted = Math.max(0, reach) * lerp(0.95, 1.75, run);
  const planted = lerp(0.12, 0.35, run) * (1 - Math.abs(sway)) * 0.5;
  const knee = lifted + planted + run * 0.25;
  const getAnkle = side => -(hip + knee) * 0.65 + Math.max(0, -reach) * sway * 0.3 * side;
  return { hip, knee, getAnkle };
}

function getBody(pose, { sway, reach, run, readiness }) {
  const bob = lerp(0.028, 0.05, run);
  const rise = run > 0.5 ? Math.abs(sway) : 1 - Math.abs(sway); // a run is highest in mid-stride, a walk between steps
  return {
    hipsHeight: -0.02 - run * 0.05 + (rise * bob - bob * 0.5),
    hipsYaw: sway * lerp(0.12, 0.18, run),
    hipsRoll: reach * 0.035 * (1 - run),
    torsoPitch: 0.05 + run * 0.24 + readiness * 0.05,
    torsoYaw: -sway * lerp(0.14, 0.2, run) + (readiness ? pose.torsoYaw : 0),
    headPitch: -run * 0.12,
    headYaw: sway * 0.1,
  };
}

// The arms swing against the legs. In a fight they also keep some of the pose they had.
function getArms(pose, { sway, run, readiness }, gear) {
  const swing = lerp(0.45, 0.8, run);
  const elbow = lerp(-0.3, -1.4, run);
  const isTwoHanded = gear.isTwoHanded();
  const offSwing = gear.hasShield && readiness > 0.5 ? 0.3 : 1;
  const keep = (joint, share) => (readiness ? pose[joint] * share : 0);
  const weaponShoulder = sway * swing * getWeaponSwing(gear) + (isTwoHanded ? -0.3 : 0);
  const weaponElbow = elbow - Math.max(0, sway) * 0.4 + (isTwoHanded ? -0.6 : 0);
  return {
    weaponShoulderPitch: weaponShoulder + keep('weaponShoulderPitch', 0.6),
    weaponElbow: weaponElbow + keep('weaponElbow', 0.4),
    offShoulderPitch: -sway * swing * offSwing + keep('offShoulderPitch', 0.6),
    offElbow: elbow - Math.max(0, -sway) * 0.4 + keep('offElbow', 0.4),
  };
}

function getWeaponSwing(gear) {
  if (gear.isTwoHanded() || gear.weapon === 'crossbow') return AIM_ARM_SWING;
  return gear.weapon === 'bow' ? 1 : BLADE_ARM_SWING;
}
