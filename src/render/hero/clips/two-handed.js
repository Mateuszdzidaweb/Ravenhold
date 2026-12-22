// Blows with a two-handed weapon. The off hand follows the weapon arm (followWithOffHand in clip-player.js).
const OVERHEAD_END = {
  hipsHeight: -0.14,
  torsoPitch: 0.45,
  torsoYaw: -0.3,
  weaponShoulderPitch: -0.6,
  weaponShoulderRoll: -0.2,
  weaponElbow: -0.1,
  weaponWristPitch: 0.4,
  weaponHip: -0.6,
  weaponKnee: 0.5,
  offHip: 0.3,
  offKnee: 0.2,
};

const SWEEP_END = {
  hipsHeight: -0.1,
  hipsYaw: -0.3,
  torsoPitch: 0.15,
  torsoYaw: -0.9,
  weaponShoulderPitch: -1.3,
  weaponShoulderRoll: -0.9,
  weaponElbow: -0.2,
  weaponWristPitch: -0.1,
  weaponHip: -0.4,
  weaponKnee: 0.3,
};

export const twoHandedClips = {
  overhead: {
    seconds: 0.52,
    trail: [0.32, 0.68],
    keys: [
      {
        at: 0.34,
        pose: {
          torsoPitch: -0.25,
          torsoYaw: 0.35,
          weaponShoulderPitch: -2.9,
          weaponShoulderRoll: 0.3,
          weaponElbow: -1.3,
          weaponWristPitch: -0.6,
        },
      },
      { at: 0.5, pose: OVERHEAD_END, ease: 'in' },
      {
        at: 0.68,
        pose: {
          ...OVERHEAD_END,
          hipsHeight: -0.15,
          torsoPitch: 0.5,
          torsoYaw: -0.35,
          weaponShoulderPitch: -0.2,
          weaponShoulderRoll: -0.25,
          weaponElbow: -0.2,
          weaponWristPitch: 0.7,
        },
      },
    ],
  },

  sweep: {
    seconds: 0.52,
    trail: [0.3, 0.68],
    keys: [
      {
        at: 0.32,
        pose: {
          hipsYaw: 0.25,
          torsoPitch: 0.05,
          torsoYaw: 0.9,
          weaponShoulderPitch: -1.2,
          weaponShoulderRoll: 1.3,
          weaponElbow: -0.6,
          weaponWristPitch: -0.4,
        },
      },
      { at: 0.5, pose: SWEEP_END, ease: 'in' },
      {
        at: 0.68,
        pose: {
          ...SWEEP_END,
          hipsYaw: -0.35,
          torsoPitch: 0.16,
          torsoYaw: -1.05,
          weaponShoulderPitch: -1.2,
          weaponShoulderRoll: -1.1,
          weaponElbow: -0.25,
          weaponWristPitch: 0.1,
        },
      },
    ],
  },
};
