// The moves of single skills, with any weapon.
import { clamp01, smooth } from '../../easing.js';

const FULL_TURN = Math.PI * 2;
const SPINS = 3;

// The cry's own time, 0 to 1
const ROAR_START = 0.42;
const ROAR_END = 0.82;

const SLAM_END = {
  hipsHeight: -0.3,
  torsoPitch: 0.6,
  weaponShoulderPitch: -0.35,
  weaponShoulderRoll: -0.05,
  weaponElbow: -0.05,
  weaponWristPitch: 0.6,
  weaponHip: -0.9,
  weaponKnee: 1.2,
  weaponAnkle: 0.3,
  offHip: 0.5,
  offKnee: 0.9,
  offAnkle: 0.1,
  bodyHeight: 0,
};

const SPINNING = {
  hipsHeight: -0.12,
  torsoPitch: 0.1,
  weaponShoulderPitch: -1.45,
  weaponShoulderRoll: 1.25,
  weaponElbow: -0.1,
  weaponWristPitch: -0.5,
  offShoulderPitch: -1.2,
  offShoulderRoll: -1.1,
  offElbow: -0.3,
  weaponKnee: 0.35,
  weaponLegSplay: 0.1,
  offKnee: 0.35,
  offLegSplay: -0.1,
};

const ROARING = {
  hipsHeight: 0.02,
  torsoPitch: -0.35,
  headPitch: -0.55,
  weaponShoulderPitch: -0.6,
  weaponShoulderRoll: 1.3,
  weaponElbow: -1,
  offShoulderPitch: -0.6,
  offShoulderRoll: -1.3,
  offElbow: -1,
  weaponLegSplay: 0.12,
  offLegSplay: -0.12,
};

const LANDED = {
  hipsHeight: -0.32,
  torsoPitch: 0.55,
  weaponShoulderPitch: -0.3,
  weaponShoulderRoll: 0,
  weaponElbow: -0.05,
  weaponWristPitch: 0.6,
  weaponHip: -0.9,
  weaponKnee: 1.3,
  weaponAnkle: 0.4,
  offHip: 0.4,
  offKnee: 1,
};

const FOCUSED = {
  hipsHeight: -0.03,
  torsoPitch: 0.15,
  headPitch: 0.35,
  weaponShoulderPitch: -1,
  weaponShoulderRoll: -0.4,
  weaponElbow: -1.6,
  offShoulderPitch: -1,
  offShoulderRoll: -0.3,
  offElbow: -0.9,
};

export const skillClips = {
  // Both feet leave the ground, then the weapon hits it.
  slam: {
    seconds: 0.6,
    trail: [0.34, 0.6],
    keys: [
      {
        at: 0.36,
        pose: {
          hipsHeight: 0.02,
          torsoPitch: -0.3,
          weaponShoulderPitch: -3,
          weaponShoulderRoll: 0.15,
          weaponElbow: -1,
          weaponWristPitch: -0.5,
          weaponHip: -0.2,
          offHip: -0.2,
          bodyHeight: 0.12,
        },
      },
      { at: 0.5, pose: SLAM_END, ease: 'in' },
      { at: 0.76, pose: SLAM_END },
    ],
  },

  spin: {
    seconds: 0.85,
    trail: [0.05, 0.95],
    keys: [
      { at: 0.1, pose: SPINNING },
      { at: 0.9, pose: SPINNING },
    ],
    addMotion: (time, pose) => {
      pose.bodyYaw = smooth(clamp01(time / 0.95)) * FULL_TURN * SPINS;
    },
  },

  // Crouched, then the chest out and the head back.
  cry: {
    seconds: 0.75,
    keys: [
      {
        at: 0.2,
        pose: {
          hipsHeight: -0.1,
          torsoPitch: 0.35,
          headPitch: 0.3,
          weaponShoulderPitch: 0.3,
          weaponShoulderRoll: 0.2,
          weaponElbow: -1.6,
          offShoulderPitch: 0.3,
          offShoulderRoll: -0.2,
          offElbow: -1.6,
          weaponKnee: 0.3,
          offKnee: 0.3,
        },
      },
      { at: 0.42, pose: ROARING, ease: 'in' },
      { at: 0.82, pose: ROARING },
    ],
    // the roar shakes the head
    addMotion: (time, pose) => {
      if (time <= ROAR_START || time >= ROAR_END) return;
      const shake = Math.sin(time * 90) * 0.025;
      pose.torsoPitch += shake;
      pose.headPitch += shake;
    },
  },

  leap: {
    seconds: 0.5,
    keys: [
      {
        at: 0.3,
        pose: {
          hipsHeight: -0.22,
          torsoPitch: 0.45,
          weaponShoulderPitch: 0.7,
          offShoulderPitch: 0.7,
          weaponHip: -0.5,
          weaponKnee: 1.1,
          weaponAnkle: 0.5,
          offHip: -0.5,
          offKnee: 1.1,
          offAnkle: 0.5,
        },
      },
      {
        at: 0.6,
        pose: {
          hipsHeight: 0.05,
          torsoPitch: -0.1,
          weaponShoulderPitch: -2.8,
          weaponElbow: -0.6,
          offShoulderPitch: -2.6,
          offElbow: -0.6,
          weaponHip: 0.1,
          weaponKnee: 0.1,
          offHip: 0.2,
          offKnee: 0.2,
        },
        ease: 'out',
      },
    ],
  },

  land: {
    seconds: 0.5,
    trail: [0, 0.2],
    keys: [
      { at: 0.1, pose: LANDED, ease: 'in' },
      { at: 0.45, pose: { ...LANDED, hipsHeight: -0.3, torsoPitch: 0.5 } },
    ],
  },

  // Hands together, head down.
  focus: {
    seconds: 0.7,
    keys: [
      { at: 0.3, pose: FOCUSED },
      { at: 0.75, pose: FOCUSED },
    ],
  },
};
