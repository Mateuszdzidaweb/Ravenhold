// Cuts and blows with a one-handed weapon.
const SLASH_DOWN_END = {
  hipsHeight: -0.06,
  hipsYaw: -0.25,
  torsoPitch: 0.15,
  torsoYaw: -0.55,
  weaponShoulderPitch: -1,
  weaponShoulderRoll: -0.55,
  weaponElbow: -0.15,
  weaponWristPitch: 0.2,
  offShoulderPitch: -0.3,
  offShoulderRoll: -0.2,
  offElbow: -1,
  weaponHip: -0.45,
  weaponKnee: 0.35,
  offHip: 0.25,
};

const SLASH_UP_END = {
  hipsHeight: -0.05,
  hipsYaw: 0.2,
  torsoPitch: 0.12,
  torsoYaw: 0.5,
  weaponShoulderPitch: -1.5,
  weaponShoulderRoll: 1.1,
  weaponElbow: -0.15,
  weaponWristPitch: -0.2,
  weaponHip: 0.2,
  offHip: -0.35,
  offKnee: 0.3,
};

const HEAVY_END = {
  hipsHeight: -0.18,
  torsoPitch: 0.5,
  torsoYaw: -0.25,
  weaponShoulderPitch: -0.5,
  weaponShoulderRoll: -0.1,
  weaponElbow: -0.05,
  weaponWristPitch: 0.5,
  offShoulderPitch: 0.3,
  offShoulderRoll: -0.5,
  offElbow: -0.6,
  weaponHip: -0.7,
  weaponKnee: 0.6,
  offHip: 0.35,
  offKnee: 0.3,
};

const CLEAVE_END = {
  hipsHeight: -0.1,
  hipsYaw: -0.35,
  torsoPitch: 0.15,
  torsoYaw: -0.95,
  weaponShoulderPitch: -1.35,
  weaponShoulderRoll: -1,
  weaponElbow: -0.1,
  weaponWristPitch: -0.1,
  weaponHip: 0.25,
  offHip: -0.4,
  offKnee: 0.35,
};

export const oneHandedClips = {
  // From over the shoulder, down across the body.
  slashDown: {
    seconds: 0.42,
    trail: [0.3, 0.66],
    keys: [
      {
        at: 0.3,
        pose: {
          hipsYaw: 0.15,
          torsoPitch: -0.05,
          torsoYaw: 0.55,
          weaponShoulderPitch: -2.5,
          weaponShoulderRoll: 0.75,
          weaponElbow: -1.5,
          weaponWristPitch: -0.4,
          offShoulderPitch: -0.4,
          offShoulderRoll: -0.3,
          offElbow: -1.2,
        },
      },
      { at: 0.46, pose: SLASH_DOWN_END, ease: 'in' },
      {
        at: 0.64,
        pose: {
          ...SLASH_DOWN_END,
          hipsHeight: -0.07,
          hipsYaw: -0.3,
          torsoPitch: 0.18,
          torsoYaw: -0.7,
          weaponShoulderPitch: -0.5,
          weaponShoulderRoll: -0.8,
          weaponElbow: -0.3,
          weaponWristPitch: 0.5,
        },
      },
    ],
  },

  // Back again, from the off side outwards.
  slashUp: {
    seconds: 0.42,
    trail: [0.28, 0.66],
    keys: [
      {
        at: 0.28,
        pose: {
          hipsYaw: -0.2,
          torsoPitch: 0.05,
          torsoYaw: -0.6,
          weaponShoulderPitch: -1.3,
          weaponShoulderRoll: -0.9,
          weaponElbow: -1.7,
          weaponWristPitch: -0.6,
          weaponWristYaw: 0.5,
          offShoulderPitch: -0.3,
          offElbow: -1,
        },
      },
      { at: 0.46, pose: SLASH_UP_END, ease: 'in' },
      {
        at: 0.64,
        pose: {
          ...SLASH_UP_END,
          hipsYaw: 0.25,
          torsoYaw: 0.65,
          weaponShoulderPitch: -1.2,
          weaponShoulderRoll: 1.4,
          weaponElbow: -0.3,
          weaponWristPitch: 0.2,
        },
      },
    ],
  },

  // Raised high and brought straight down.
  heavy: {
    seconds: 0.6,
    trail: [0.38, 0.72],
    keys: [
      {
        at: 0.38,
        pose: {
          hipsHeight: 0.02,
          torsoPitch: -0.3,
          torsoYaw: 0.3,
          weaponShoulderPitch: -3,
          weaponShoulderRoll: 0.2,
          weaponElbow: -1.5,
          weaponWristPitch: -0.7,
          offShoulderPitch: -0.6,
          offShoulderRoll: -0.6,
          offElbow: -0.8,
          offHip: -0.2,
        },
      },
      { at: 0.52, pose: HEAVY_END, ease: 'in' },
      { at: 0.72, pose: { ...HEAVY_END, weaponShoulderPitch: -0.4, weaponElbow: -0.1, weaponWristPitch: 0.6 } },
    ],
  },

  // A wide cut from side to side.
  cleave: {
    seconds: 0.55,
    trail: [0.3, 0.72],
    keys: [
      {
        at: 0.3,
        pose: {
          hipsHeight: -0.04,
          hipsYaw: 0.3,
          torsoPitch: 0.05,
          torsoYaw: 1,
          weaponShoulderPitch: -1.3,
          weaponShoulderRoll: 1.45,
          weaponElbow: -0.5,
          weaponWristPitch: -0.3,
          offShoulderPitch: -0.5,
          offShoulderRoll: -0.6,
          offElbow: -1,
        },
      },
      { at: 0.5, pose: CLEAVE_END, ease: 'in' },
      {
        at: 0.7,
        pose: {
          ...CLEAVE_END,
          hipsYaw: -0.4,
          torsoPitch: 0.18,
          torsoYaw: -1.1,
          weaponShoulderPitch: -1.2,
          weaponShoulderRoll: -1.25,
          weaponElbow: -0.2,
          weaponWristPitch: 0,
        },
      },
    ],
  },
};
