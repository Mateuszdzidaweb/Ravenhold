// How the figure sits, stands at ease and stands ready to fight, with each kind of weapon.
import { addToPose } from './pose.js';

const QUARTER_TURN = Math.PI / 2;

const AT_EASE_TWO_HANDED = {
  weaponShoulderPitch: -0.25,
  weaponShoulderRoll: 0.05,
  weaponElbow: -0.9,
  weaponWristPitch: 1.3,
  offShoulderPitch: -0.35,
  offShoulderRoll: 0.45,
  offElbow: -0.9,
};

const AT_EASE_CROSSBOW = {
  weaponShoulderPitch: -0.2,
  weaponElbow: -1.3,
  weaponWristPitch: 0.2,
  offShoulderPitch: -0.35,
  offShoulderRoll: 0.3,
  offElbow: -1.1,
};

// Knees bent, weapon up.
const READY = {
  hipsHeight: -0.06,
  torsoPitch: 0.1,
  torsoYaw: 0.1,
  headPitch: 0.05,
  weaponShoulderPitch: -0.65,
  weaponShoulderRoll: 0.25,
  weaponElbow: -1.2,
  weaponWristPitch: -0.25,
  offShoulderPitch: -0.3,
  offShoulderRoll: -0.25,
  offElbow: -0.8,
  weaponHip: -0.15,
  weaponKnee: 0.3,
  weaponAnkle: 0.15,
  weaponLegSplay: 0.08,
  offHip: 0.12,
  offKnee: 0.3,
  offAnkle: -0.05,
  offLegSplay: -0.08,
};

const READY_WITH_SHIELD = {
  ...READY,
  torsoYaw: -0.2,
  offShoulderPitch: -0.75,
  offShoulderRoll: -0.2,
  offElbow: -1.6,
  offWristRoll: 0.4,
};

const HOLD_TWO_HANDED = {
  torsoYaw: 0.25,
  weaponShoulderPitch: -0.75,
  weaponShoulderRoll: -0.1,
  weaponElbow: -1.1,
  weaponWristPitch: -0.3,
  offShoulderPitch: -0.8,
  offShoulderRoll: 0.35,
  offElbow: -1.15,
};

const HOLD_BOW = {
  torsoYaw: 0.15,
  weaponShoulderPitch: -0.1,
  weaponShoulderRoll: 0.1,
  weaponElbow: -0.7,
  weaponWristPitch: 0,
  offShoulderPitch: -0.35,
  offShoulderRoll: -0.15,
  offElbow: -0.4,
};

const HOLD_CROSSBOW = {
  ...HOLD_BOW,
  weaponShoulderPitch: -0.6,
  weaponElbow: -1.2,
  offShoulderPitch: -0.75,
  offShoulderRoll: 0.35,
  offElbow: -1,
};

export function sit(pose, time) {
  Object.assign(pose, {
    hipsHeight: -0.42,
    torsoPitch: 0.08 + Math.sin(time * 1.1) * 0.02,
    headPitch: Math.sin(time * 0.33) * 0.08,
    headYaw: Math.sin(time * 0.5) * 0.4,
    weaponShoulderPitch: -0.5 + Math.sin(time * 0.8) * 0.15,
    weaponElbow: -1.2,
    offShoulderPitch: -0.7,
    offShoulderRoll: 0.1,
    offElbow: -0.9,
    weaponHip: -QUARTER_TURN,
    weaponKnee: QUARTER_TURN,
    offHip: -QUARTER_TURN,
    offKnee: QUARTER_TURN,
  });
}

// `readiness`: 0 at ease, 1 ready to fight.
export function stand(pose, time, readiness, gear) {
  addToPose(pose, getAtEase(time, gear), 1 - readiness);
  addToPose(pose, getReady(gear), readiness);
}

// Breathing, a slow shift of weight and a look around.
function getAtEase(time, gear) {
  const breath = Math.sin(time * 1.7);
  const shift = Math.sin(time * 0.45);
  const pose = {
    hipsHeight: -0.005 + breath * 0.003,
    hipsRoll: shift * 0.03,
    torsoPitch: 0.02 + breath * 0.012,
    headPitch: Math.sin(time * 0.23) * 0.05,
    headYaw: Math.sin(time * 0.3) * 0.22 + Math.sin(time * 0.71) * 0.06,
    weaponShoulderPitch: 0.05,
    weaponShoulderRoll: 0.1 + breath * 0.01,
    weaponElbow: -0.3,
    weaponWristPitch: gear.isRanged() ? 0 : 1,
    offShoulderPitch: 0.05,
    offShoulderRoll: -0.1 - breath * 0.01,
    offElbow: -0.25,
    weaponKnee: 0.04 + Math.max(0, shift) * 0.08,
    weaponLegSplay: 0.05 + shift * 0.02,
    offKnee: 0.04 + Math.max(0, -shift) * 0.08,
    offLegSplay: -0.05 + shift * 0.02,
  };
  if (gear.isTwoHanded()) Object.assign(pose, AT_EASE_TWO_HANDED);
  if (gear.weapon === 'crossbow') Object.assign(pose, AT_EASE_CROSSBOW);
  return pose;
}

function getReady(gear) {
  const pose = { ...(gear.hasShield ? READY_WITH_SHIELD : READY) };
  if (gear.isTwoHanded()) Object.assign(pose, HOLD_TWO_HANDED);
  if (gear.weapon === 'bow') Object.assign(pose, HOLD_BOW);
  if (gear.weapon === 'crossbow') Object.assign(pose, HOLD_CROSSBOW);
  return pose;
}
