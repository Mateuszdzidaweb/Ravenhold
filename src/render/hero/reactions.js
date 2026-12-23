// What happens to the figure: in the air, hit, killed.
import { clamp01, easeIn, smooth } from '../easing.js';
import { addToPose, blendPose } from './pose.js';

export const FLINCH_TIME = 0.28; // seconds

const AIRBORNE = {
  hipsHeight: 0.02,
  torsoPitch: 0.25,
  weaponShoulderPitch: -2.9,
  weaponElbow: -1.2,
  weaponWristPitch: -0.4,
  offShoulderPitch: -2.4,
  offElbow: -0.8,
  weaponHip: -1,
  weaponKnee: 1.5,
  weaponAnkle: 0.3,
  offHip: -0.5,
  offKnee: 1.2,
  offAnkle: 0.3,
};

const FLINCH = {
  hipsHeight: -0.03,
  torsoPitch: -0.3,
  torsoYaw: 0.15,
  headPitch: -0.35,
  weaponShoulderPitch: 0.25,
  offShoulderPitch: 0.25,
};

// Legs tucked, weapon raised. `height` is in metres.
export function hangInAir(pose, height) {
  blendPose(pose, AIRBORNE, clamp01(height * 2.5));
}

// `left`: seconds of the flinch still to go.
export function flinch(pose, left) {
  addToPose(pose, FLINCH, Math.sin(clamp01(left / FLINCH_TIME) * Math.PI));
}

// A stagger, the knees give way, then a fall backwards. `progress` is 0 to 1.
export function fallDead(pose, progress) {
  const stagger = smooth(clamp01(progress / 0.25));
  const buckle = smooth(clamp01((progress - 0.15) / 0.35));
  const fall = easeIn(clamp01((progress - 0.35) / 0.55));
  const bounce = Math.sin(clamp01((progress - 0.9) / 0.1) * Math.PI) * 0.05;
  Object.assign(pose, {
    bodyPitch: -1.45 * fall + bounce,
    bodyHeight: 0.1 * fall,
    hipsHeight: -0.45 * buckle * (1 - fall) - 0.1 * fall,
    torsoPitch: -0.3 * stagger + 0.4 * buckle - 0.5 * fall,
    torsoYaw: 0.2 * stagger,
    headPitch: -0.4 * stagger + 0.3 * buckle,
    weaponShoulderPitch: -0.6 * stagger - 2.2 * fall,
    weaponShoulderRoll: 0.6 * fall,
    weaponElbow: -0.3,
    offShoulderPitch: -0.4 * stagger - 2.4 * fall,
    offShoulderRoll: -0.7 * fall,
    offElbow: -0.4,
    weaponHip: -0.6 * buckle * (1 - fall),
    weaponKnee: 1.4 * buckle * (1 - fall * 0.7),
    offHip: -0.4 * buckle * (1 - fall),
    offKnee: 1.6 * buckle * (1 - fall * 0.7),
  });
}
