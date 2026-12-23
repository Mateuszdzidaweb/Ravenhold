// A pose: the angle of every joint, in radians, with 0 standing straight. `weapon` is the side that holds the weapon,
// `off` the other. Heights are in metres.
import { HIP_HEIGHT } from './body.js';
import { lerp } from '../easing.js';

const ROLL_HEIGHT = 0.36; // metres: a rolling body turns round its middle, a falling one round its feet

const JOINTS = [
  'bodyPitch',
  'bodyYaw',
  'bodyRoll',
  'bodyHeight',
  'hipsHeight',
  'hipsYaw',
  'hipsRoll',
  'torsoPitch',
  'torsoYaw',
  'headPitch',
  'headYaw',
  'weaponShoulderPitch',
  'weaponShoulderRoll',
  'weaponElbow',
  'weaponWristPitch',
  'weaponWristYaw',
  'offShoulderPitch',
  'offShoulderRoll',
  'offElbow',
  'offWristRoll',
  'weaponHip',
  'weaponKnee',
  'weaponAnkle',
  'weaponLegSplay',
  'offHip',
  'offKnee',
  'offAnkle',
  'offLegSplay',
];

export const createPose = () => Object.fromEntries(JOINTS.map(joint => [joint, 0]));

export function resetPose(pose) {
  for (const joint of JOINTS) {
    pose[joint] = 0;
  }
}

// Moves the pose towards another, which may name only some joints.
export function blendPose(pose, target, share) {
  for (const joint in target) {
    pose[joint] = lerp(pose[joint], target[joint], share);
  }
}

export function addToPose(pose, target, share) {
  for (const joint in target) {
    pose[joint] += target[joint] * share;
  }
}

export function applyPose(pose, { body, hips, torso, head, legs, arms }, isDead) {
  hips.position.y = HIP_HEIGHT + pose.hipsHeight;
  hips.rotation.set(0, pose.hipsYaw, pose.hipsRoll);
  torso.rotation.set(pose.torsoPitch, pose.torsoYaw, 0);
  head.rotation.set(pose.headPitch, pose.headYaw, 0);

  const [offArm, weaponArm] = arms;
  weaponArm.shoulder.rotation.set(pose.weaponShoulderPitch, 0, pose.weaponShoulderRoll);
  weaponArm.elbow.rotation.set(pose.weaponElbow, 0, 0);
  weaponArm.hand.rotation.set(pose.weaponWristPitch, pose.weaponWristYaw, 0);
  offArm.shoulder.rotation.set(pose.offShoulderPitch, 0, pose.offShoulderRoll);
  offArm.elbow.rotation.set(pose.offElbow, 0, 0);
  offArm.hand.rotation.set(0, 0, pose.offWristRoll);

  const [offLeg, weaponLeg] = legs;
  weaponLeg.hip.rotation.set(pose.weaponHip, 0, pose.weaponLegSplay);
  weaponLeg.knee.rotation.x = pose.weaponKnee;
  weaponLeg.ankle.rotation.x = pose.weaponAnkle;
  offLeg.hip.rotation.set(pose.offHip, 0, pose.offLegSplay);
  offLeg.knee.rotation.x = pose.offKnee;
  offLeg.ankle.rotation.x = pose.offAnkle;

  const pivot = isDead ? 0 : ROLL_HEIGHT;
  const { bodyPitch, bodyHeight } = pose;
  body.rotation.set(bodyPitch, pose.bodyYaw, pose.bodyRoll);
  body.position.set(0, bodyHeight + pivot - pivot * Math.cos(bodyPitch), -pivot * Math.sin(bodyPitch));
}
