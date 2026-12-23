// Plays one move at a time (clips/) on top of how the figure stands or walks.
//
// A clip: `seconds` it takes, `keys` (the poses it goes through, each `at` a share of its time, eased into by `ease`),
// `trail` (the shares of its time between which the weapon leaves a streak) and `addMotion`, for what keys can't say.
// It fades in before its first key and out after its last.
import { clamp01, easeIn, easeOut, lerp, smooth } from '../easing.js';
import { blendPose } from './pose.js';

const EASES = { in: easeIn, out: easeOut };

export function createClipPlayer() {
  const sampled = {}; // the clip's own pose, reused every frame
  let clip = null;
  let seconds = 1;
  let progress = 0; // 0 to 1

  return {
    start(nextClip, nextSeconds) {
      clip = nextClip;
      seconds = nextSeconds || nextClip.seconds;
      progress = 0;
    },

    // Returns whether the weapon leaves a streak this frame.
    update(pose, dt, isTwoHanded) {
      if (!clip) return false;
      progress += dt / seconds;
      const time = Math.min(1, progress);
      const { trail, addMotion } = clip;
      const share = sampleClip(clip.keys, time, sampled);
      if (isTwoHanded) followWithOffHand(sampled);
      blendPose(pose, sampled, share);
      addMotion?.(time, pose);
      if (progress >= 1) clip = null;
      return !!trail && time >= trail[0] && time <= trail[1];
    },
  };
}

// Fills `out` with the clip's pose at this time, and returns how much of it shows.
function sampleClip(keys, time, out) {
  for (const joint in out) {
    delete out[joint];
  }
  const first = keys[0];
  const last = keys[keys.length - 1];
  if (time <= first.at) {
    Object.assign(out, first.pose);
    return smooth(clamp01(time / first.at));
  }
  if (time >= last.at) {
    Object.assign(out, last.pose);
    return 1 - smooth(clamp01((time - last.at) / Math.max(0.0001, 1 - last.at)));
  }
  const nextIndex = keys.findIndex(key => key.at >= time);
  blendKeys(keys[nextIndex - 1], keys[nextIndex], time, out);
  return 1;
}

function blendKeys(from, to, time, out) {
  const share = (EASES[to.ease] ?? smooth)((time - from.at) / (to.at - from.at));
  Object.assign(out, from.pose);
  for (const joint in to.pose) {
    out[joint] = lerp(from.pose[joint] ?? 0, to.pose[joint], share);
  }
}

// Both hands hold the weapon: where the clip doesn't place the off arm, it goes with the weapon arm.
function followWithOffHand(pose) {
  if ('weaponShoulderPitch' in pose) pose.offShoulderPitch ??= pose.weaponShoulderPitch * 0.95;
  if ('weaponElbow' in pose) pose.offElbow ??= pose.weaponElbow - 0.25;
  if ('weaponShoulderRoll' in pose) pose.offShoulderRoll ??= pose.weaponShoulderRoll + 0.45;
}
