// Moves that are not attacks.
import { smooth } from '../../easing.js';

const FULL_TURN = Math.PI * 2;

const KNEELING = {
  hipsHeight: -0.32,
  torsoPitch: 0.75,
  headPitch: 0.3,
  weaponShoulderPitch: -0.4,
  weaponElbow: -0.6,
  offShoulderPitch: -1.2,
  offShoulderRoll: -0.2,
  offElbow: -0.15,
  weaponHip: -0.95,
  weaponKnee: 1.3,
  weaponAnkle: 0.3,
  offHip: 0.55,
  offKnee: 1,
  offAnkle: 0.1,
};

export const moveClips = {
  roll: {
    seconds: 0.42,
    keys: [
      { at: 0.0001, pose: {} },
    ],
    addMotion: (time, pose) => {
      const tuck = Math.sin(time * Math.PI);
      Object.assign(pose, {
        bodyPitch: smooth(time) * FULL_TURN,
        hipsHeight: -0.4 * tuck,
        torsoPitch: 1.15 * tuck,
        headPitch: 0.7 * tuck,
        weaponShoulderPitch: -1.2 * tuck,
        weaponShoulderRoll: 0.2 * tuck,
        weaponElbow: -1.6 * tuck,
        offShoulderPitch: -1.2 * tuck,
        offShoulderRoll: -0.2 * tuck,
        offElbow: -1.6 * tuck,
        weaponHip: -2.1 * tuck,
        weaponKnee: 2.4 * tuck,
        weaponAnkle: 0.5 * tuck,
        offHip: -2.1 * tuck,
        offKnee: 2.4 * tuck,
        offAnkle: 0.5 * tuck,
      });
    },
  },

  // Kneeling to pick something up: the free hand reaches down.
  pickup: {
    seconds: 0.75,
    keys: [
      { at: 0.3, pose: KNEELING, ease: 'in' },
      { at: 0.62, pose: { ...KNEELING, headPitch: 0.2, offShoulderPitch: -1, offElbow: -1.2 } },
      {
        at: 0.95,
        pose: {
          hipsHeight: -0.04,
          torsoPitch: 0.1,
          weaponShoulderPitch: -0.2,
          weaponElbow: -0.3,
          offShoulderPitch: -0.6,
          offElbow: -1.4,
          weaponHip: -0.1,
          weaponKnee: 0.15,
          offHip: 0.05,
          offKnee: 0.1,
        },
      },
    ],
  },
};
