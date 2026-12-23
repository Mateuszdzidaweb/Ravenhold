// Moves the figure every frame: how it stands or walks, then its current move, then what happens to it.
import { createClipPlayer } from './clip-player.js';
import { clamp01, lerp, smooth } from '../easing.js';
import { skipSoftShadowsUntilRemoved } from '../scene.js';
import { createGroundShadow } from './ground-shadow.js';
import { applyPose, createPose, resetPose } from './pose.js';
import { FLINCH_TIME, fallDead, flinch, hangInAir } from './reactions.js';
import { sit, stand } from './standing.js';
import { getRunShare, getStrideTurn, walk } from './walking.js';
import { createWeaponStreak } from './weapon-streak.js';

const LONGEST_FRAME = 0.05; // seconds
const SHORTEST_FRAME = 1e-4; // the turning speed is divided by it
const READY_TIME = 4; // seconds the figure stays ready after a move or a hit
const FALL_SPEED = 1.6; // falls per second
const AIRBORNE_HEIGHT = 0.02; // metres

// `figure`: { root, body, joints, gear, materials, cape }
export function createAnimator({ root, body, joints, gear, materials, cape }) {
  const rig = { ...joints, body };
  const pose = createPose();
  const clips = createClipPlayer();
  const shadow = createGroundShadow();
  const streak = createWeaponStreak();
  root.add(shadow.patch);

  // `phase`: where the legs are in their cycle, in radians.
  const state = { phase: 0, height: 0, isSitting: false, isDead: false };
  let time = Math.random() * 10; // seconds, so that figures don't all breathe together
  let speed = 0; // metres per second
  let readyLeft = 0; // seconds
  let flinchLeft = 0;
  let fallen = 0; // 0 to 1
  let lastYaw = null;
  let turning = 0; // -1 to 1
  let scene = null;

  function measureTurning(dt) {
    const yaw = root.rotation.y;
    const change = yaw - (lastYaw ?? yaw);
    const turn = Math.atan2(Math.sin(change), Math.cos(change));
    lastYaw = yaw;
    turning = lerp(turning, clamp01(Math.abs(turn) / dt / 8) * Math.sign(turn), Math.min(1, dt * 6));
  }

  function setStance() {
    resetPose(pose);
    if (state.isSitting) {
      sit(pose, time);
      return;
    }
    const readiness = smooth(clamp01(readyLeft));
    stand(pose, time, readiness, gear);
    walk(pose, { phase: state.phase, speed, readiness }, gear);
    pose.bodyRoll = -turning * 0.12 * clamp01(speed / 3); // leans into a turn
  }

  function addReactions(dt) {
    if (state.height > AIRBORNE_HEIGHT) hangInAir(pose, state.height);
    if (flinchLeft > 0) {
      flinchLeft -= dt;
      flinch(pose, flinchLeft);
      flashRed(Math.max(0, flinchLeft));
    }
    if (state.isDead) {
      fallen = Math.min(1, fallen + dt * FALL_SPEED);
      fallDead(pose, fallen);
    }
    pose.bodyHeight += state.height;
  }

  function flashRed(strength) {
    for (const material of materials.all) {
      material.emissive?.setRGB(strength * 3, strength * 0.3, 0);
    }
  }

  // The panels follow the legs, so the legs never come through them.
  function moveSkirts() {
    const front = Math.min(0, pose.weaponHip, pose.offHip) * 0.8 - 0.02 - getRunShare(speed) * 0.1;
    const back = Math.max(0, pose.weaponHip, pose.offHip) * 0.75 + 0.03;
    for (const { panel, isBack } of joints.skirts) {
      panel.rotation.x = isBack ? back : front;
    }
  }

  function moveCape(dt) {
    cape?.update(dt, {
      time,
      speed,
      lean: pose.torsoPitch + (state.isDead ? pose.bodyPitch : 0),
      legBack: Math.max(0, pose.weaponHip, pose.offHip),
      isAirborne: state.height > AIRBORNE_HEIGHT,
    });
  }

  // The streak lies in the scene, not on the figure. Neither it nor the shadow at the feet takes part in the soft
  // shadows of corners (post.js).
  function joinScene() {
    let top = root;
    while (top.parent) {
      top = top.parent;
    }
    if (!top.isScene) return;
    scene = top;
    scene.add(streak.ribbon);
    skipSoftShadowsUntilRemoved(scene, streak.ribbon);
    skipSoftShadowsUntilRemoved(scene, shadow.patch, root);
  }

  return {
    state,

    // `move`: { clip, seconds } from moves.js.
    start({ clip, seconds }) {
      clips.start(clip, seconds);
      readyLeft = READY_TIME;
    },

    flinch() {
      flinchLeft = FLINCH_TIME;
      readyLeft = READY_TIME;
    },

    setDead(isDead) {
      if (isDead && !state.isDead) fallen = 0;
      state.isDead = isDead;
    },

    update(frameTime, targetSpeed) {
      const dt = Math.max(SHORTEST_FRAME, Math.min(frameTime || 0, LONGEST_FRAME));
      speed += (targetSpeed - speed) * Math.min(1, dt * 8);
      state.phase += getStrideTurn(speed, dt);
      time += dt;
      readyLeft = Math.max(0, readyLeft - dt);
      measureTurning(dt);

      setStance();
      const hasStreak = clips.update(pose, dt, gear.isTwoHanded());
      addReactions(dt);
      applyPose(pose, rig, state.isDead);
      moveSkirts();
      moveCape(dt);
      shadow.update(state.height + Math.max(0, pose.bodyHeight) * 0.5, state.isDead ? fallen : 0);
      if (!scene) joinScene();
      streak.update(dt, gear.streak, hasStreak);
      if (!root.visible) streak.ribbon.visible = false;
    },

    dispose() {
      streak.ribbon.removeFromParent();
      streak.ribbon.geometry.dispose();
    },
  };
}
