// How the figures on joints move: the classic ones and High fantasy's (fantasy-characters.js).
import { HIP_HEIGHT } from './body.js';
import { doMove, fallDead, firePistol, hasMove, swingWeapon } from './moves.js';
import { sit, stand, walk } from './poses.js';

const LEAST_WALK = 0.3; // metres a second
const RUN = 5;
const FALL_SPEED = 2.2; // falls a second
const SWING_TIME = 0.42; // seconds
const SHOT_TIME = 0.7;
const FLINCH_TIME = 0.18;

// `rig`: { root, body, hips, torso, head, pistol, muzzle, legs: [{ hip, knee }], arms: [{ sh: shoulder, el: elbow }],
// allMats: those that flash red, extra: [run every frame with (seconds, speed, phase)] }. Legs and arms: the off hand's
// side first.
export function createMotion(rig) {
  const { root, muzzle, extra = [] } = rig;
  const state = {
    phase: 0, // of the walk or the breath, in radians
    speed: 0, // metres a second, smoothed
    isSitting: false,
    isDead: false,
    height: 0, // metres off the ground, in a leap
    isTwoHanded: false,
  };
  // What is under way, or null. The swing and the shot go from 0 to 1.
  let swing = null;
  let shot = null;
  let move = null; // { name, seconds, time: seconds so far }
  let fall = 0;
  let flinchLeft = 0; // seconds

  function update(dt, speed) {
    state.speed += (speed - state.speed) * Math.min(1, dt * 10);
    const isWalking = state.speed > LEAST_WALK;
    state.phase += dt * (isWalking ? 2.2 + state.speed * 1.45 : 1.6);
    straighten(rig);
    if (state.isSitting) sit(rig, state.phase);
    else if (isWalking) walk(rig, state.phase, Math.min(1, state.speed / RUN));
    else stand(rig, state.phase);
    updateMove(dt);
    rig.body.position.y += state.height;
    updateSwing(dt);
    updateShot(dt);
    updateFlinch(dt);
    for (const run of extra) run(dt, state.speed, state.phase);
    if (state.isDead) updateFall(dt);
  }

  function updateMove(dt) {
    if (!move) return;
    move.time += dt;
    const progress = Math.min(1, move.time / move.seconds);
    doMove(rig, move.name, progress);
    if (progress >= 1) move = null;
  }

  function updateSwing(dt) {
    if (swing === null) return;
    swing += dt / SWING_TIME;
    if (swing >= 1) swing = null;
    else swingWeapon(rig, swing, state.isTwoHanded);
  }

  function updateShot(dt) {
    if (shot === null) return;
    shot += dt / SHOT_TIME;
    rig.pistol.visible = shot < 1;
    if (shot >= 1) shot = null;
    else firePistol(rig, shot);
  }

  function updateFlinch(dt) {
    if (flinchLeft <= 0) return;
    flinchLeft -= dt;
    rig.torso.rotation.x -= flinchLeft * 1.5;
    const red = flinchLeft > 0 ? flinchLeft * 4 : 0;
    for (const { emissive } of rig.allMats) emissive.setRGB(red, 0, 0);
  }

  function updateFall(dt) {
    fall = Math.min(1, fall + dt * FALL_SPEED);
    fallDead(rig, 1 - (1 - fall) ** 3);
  }

  return {
    root,
    muzzle,
    state,
    update,
    swing() {
      swing = 0;
    },
    shoot() {
      shot = 0;
    },
    // A name these figures have no move for only ends the last one.
    play(name, seconds) {
      move = hasMove(name) ? { name, seconds, time: 0 } : null;
    },
    hurt() {
      flinchLeft = FLINCH_TIME;
    },
    // 'melee2' for a two-handed weapon.
    setStyle(style) {
      state.isTwoHanded = style === 'melee2';
    },
    setLift(height) {
      state.height = height;
    },
    setDead(isDead) {
      if (isDead && !state.isDead) fall = 0;
      state.isDead = isDead;
    },
    setSit(isSitting) {
      state.isSitting = isSitting;
    },
  };
}

function straighten({ body, hips, torso, head }) {
  for (const joint of [body, hips, torso, head]) joint.rotation.set(0, 0, 0);
  hips.position.y = HIP_HEIGHT;
  body.position.y = 0;
}
