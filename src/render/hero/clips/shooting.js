// Shooting: drawing, aiming and letting go.
const BOW_AIM = {
  hipsYaw: 0.2,
  torsoPitch: -0.02,
  torsoYaw: 0.5,
  headYaw: -0.4,
  weaponShoulderPitch: -1.45,
  weaponShoulderRoll: -0.75,
  weaponElbow: -0.6,
  offShoulderPitch: -1.5,
  offShoulderRoll: -0.5,
  offElbow: -0.05,
};

const BOW_AIM_HIGH = {
  hipsYaw: 0.2,
  torsoPitch: -0.3,
  torsoYaw: 0.5,
  headPitch: -0.4,
  headYaw: -0.4,
  weaponShoulderPitch: -2.2,
  weaponShoulderRoll: -0.75,
  weaponElbow: -0.6,
  offShoulderPitch: -2.3,
  offShoulderRoll: -0.5,
  offElbow: -0.05,
};

const CROSSBOW_AIM = {
  torsoPitch: -0.02,
  torsoYaw: 0.1,
  headPitch: 0.1,
  weaponShoulderPitch: -1.45,
  weaponShoulderRoll: -0.25,
  weaponElbow: -0.25,
  offShoulderPitch: -1.5,
  offShoulderRoll: 0.35,
  offElbow: -0.45,
};

const PISTOL_AIM = { torsoYaw: 0.35, offShoulderPitch: -Math.PI / 2, offElbow: 0 };

export const shootingClips = {
  bow: {
    seconds: 0.5,
    keys: [
      { at: 0.2, pose: BOW_AIM },
      {
        at: 0.55,
        pose: {
          ...BOW_AIM,
          weaponShoulderPitch: -1.5,
          weaponShoulderRoll: -0.4,
          weaponElbow: -2.3,
          offShoulderPitch: -1.52,
          offElbow: 0,
        },
      },
      {
        at: 0.62,
        pose: {
          ...BOW_AIM,
          weaponShoulderPitch: -1.3,
          weaponShoulderRoll: 0.5,
          weaponElbow: -1.3,
          offShoulderPitch: -1.52,
          offElbow: 0,
        },
        ease: 'in',
      },
      {
        at: 0.8,
        pose: { ...BOW_AIM, weaponShoulderPitch: -1.3, weaponShoulderRoll: 0.5, weaponElbow: -1.3, offElbow: 0 },
      },
    ],
  },

  // At the sky, for a rain of arrows.
  bowUp: {
    seconds: 0.55,
    keys: [
      { at: 0.2, pose: BOW_AIM_HIGH },
      { at: 0.55, pose: { ...BOW_AIM_HIGH, weaponShoulderRoll: -0.4, weaponElbow: -2.3, offElbow: 0 } },
      {
        at: 0.62,
        pose: { ...BOW_AIM_HIGH, weaponShoulderPitch: -2, weaponShoulderRoll: 0.5, weaponElbow: -1.3, offElbow: 0 },
        ease: 'in',
      },
      {
        at: 0.8,
        pose: { ...BOW_AIM_HIGH, weaponShoulderPitch: -2, weaponShoulderRoll: 0.5, weaponElbow: -1.3, offElbow: 0 },
      },
    ],
  },

  crossbow: {
    seconds: 0.45,
    keys: [
      { at: 0.25, pose: CROSSBOW_AIM },
      {
        at: 0.4,
        pose: {
          ...CROSSBOW_AIM,
          torsoPitch: -0.14,
          torsoYaw: 0.12,
          headPitch: 0,
          weaponShoulderPitch: -1.75,
          offShoulderPitch: -1.8,
        },
        ease: 'in',
      },
      { at: 0.7, pose: CROSSBOW_AIM },
    ],
  },

  pistol: {
    seconds: 0.7,
    keys: [
      { at: 0.2, pose: PISTOL_AIM },
      { at: 0.32, pose: { ...PISTOL_AIM, offShoulderPitch: -Math.PI / 2 - 0.4 }, ease: 'in' },
      { at: 0.6, pose: PISTOL_AIM },
    ],
  },
};
