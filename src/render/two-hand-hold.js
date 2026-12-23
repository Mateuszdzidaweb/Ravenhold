// Keeps both of the warrior's hands on a two-handed weapon. Each frame the weapon gets a place (from the captured
// hands, or from the poses in two-hand-moves.js), and the arms are then turned so that both fists close on the haft.
// The hands slide along it: apart to wind up, together at the end of a swing.
import * as THREE from 'three';
import { solveArm, turnInWorld } from './arm-ik.js';
import { POSES } from './two-hand-moves.js';

// Along the weapon from the model's origin, in metres: where the left hand holds it, how far up from there the right
// hand may go, and how far both may slide up a long haft.
const GRIPS = {
  hammer: { left: -0.12, widest: 0.4, slide: 0.3 },
  sword2: { left: -0.13, widest: 0.17, slide: 0 },
};
const CLOSEST = 0.14; // two fists side by side
const CHANGE_SECONDS = 0.12; // from one way of holding to the next
const GRASP_SECONDS = 0.12;
const GROUND_GAP = 0.04; // metres between the ground and the tip of a weapon brought down on it
// The captured hands show which way the haft runs only when they are apart, and are a hold only when not too far.
const TELLING = [0.12, 0.28];
const TOO_FAR = [0.7, 0.95];
const ELBOWS = { left: new THREE.Vector3(0.7, -0.7, -0.1), right: new THREE.Vector3(-0.7, -0.7, -0.1) };
const smoothstep = THREE.MathUtils.smoothstep;
const UP = new THREE.Vector3(0, 1, 0);

// Reused every frame.
const chestPosition = new THREE.Vector3();
const chestRotation = new THREE.Quaternion();
const toChest = new THREE.Quaternion();
const rightFist = new THREE.Vector3();
const leftFist = new THREE.Vector3();
const haft = new THREE.Vector3();
const between = new THREE.Vector3();
const target = new THREE.Vector3();
const wrist = new THREE.Vector3();
const offset = new THREE.Vector3();
const elbowSide = new THREE.Vector3();
const handRotation = new THREE.Quaternion();
const turn = new THREE.Quaternion();
const weaponRotation = new THREE.Quaternion(); // in the world
const raised = new THREE.Vector3();
const clipWrist = new THREE.Vector3();
const clipHand = new THREE.Quaternion();
const heldHand = new THREE.Quaternion();
const matrix = new THREE.Matrix4();

const createHold = () => ({
  left: new THREE.Vector3(),
  rotation: new THREE.Quaternion(),
  apart: 0.3,
  twist: 0,
  slide: 0,
});

// `grips.right` and `grips.left`: the middle of each closed fist and the haft's direction through it, in the hand
// bone's own directions and metres. `spine`: the bones that share the twist, lowest first, ending with the chest.
export function createTwoHandHold({ bone, spine, grips }) {
  const chest = spine.at(-1);
  chest.updateWorldMatrix(true, false);
  const upright = chest.getWorldQuaternion(new THREE.Quaternion()).invert();
  const arms = { right: armOf(bone, 'Right', grips.right), left: armOf(bone, 'Left', grips.left) };

  // The animation mixer writes only the bones whose clip values changed since the last frame, so what is turned here
  // has to be put back before it runs, or it would add up.
  const armBones = [arms.right, arms.left].flatMap(arm => [arm.upper, arm.fore, arm.hand]);
  const turned = [...spine, ...armBones];
  const clipRotations = turned.map(part => part.quaternion.clone());
  const saveClip = () => turned.forEach((part, index) => clipRotations[index].copy(part.quaternion));
  const restoreClip = () => turned.forEach((part, index) => part.quaternion.copy(clipRotations[index]));

  const wanted = createHold();
  const shown = createHold(); // where the weapon was last drawn, in the chest's directions
  const before = createHold(); // where it was when the way of holding changed
  let source = null;
  let sinceChange = CHANGE_SECONDS;
  let grasp = 0; // the left hand: 0 as the clip has it, 1 on the haft

  function readChest() {
    chest.updateWorldMatrix(true, false);
    chestPosition.setFromMatrixPosition(chest.matrixWorld);
    chest.getWorldQuaternion(chestRotation).multiply(upright);
  }

  // `weapon`: its model `group`, its kind and its `reach` (metres from the model's origin to the tip). `hold`: 'clip',
  // 'right' (the right hand alone), or poses to go through; `progress`: how far through them, 0 to 1.
  function update(seconds, { group, kind, reach }, hold, progress, groundHeight) {
    const grip = GRIPS[kind];
    if (hold !== source) changeTo(hold);
    sinceChange += seconds;
    const change = smoothstep(sinceChange, 0, CHANGE_SECONDS);
    const isLed = typeof hold === 'string'; // the clip's right hand leads
    if (!isLed) readPath(hold, progress, wanted);
    twistSpine(spine, THREE.MathUtils.lerp(before.twist, isLed ? 0 : wanted.twist, change));
    readChest();
    if (isLed) readClip(hold, grip);
    wanted.apart = Math.min(wanted.apart, grip.widest);
    mixHolds(shown, before, wanted, change);

    const letsGo = hold === 'right';
    grasp = THREE.MathUtils.clamp(grasp + (letsGo ? -seconds : seconds) / GRASP_SECONDS, 0, 1);
    haft.copy(UP).applyQuaternion(shown.rotation).applyQuaternion(chestRotation);
    leftFist.copy(shown.left).applyQuaternion(chestRotation).add(chestPosition);
    weaponRotation.multiplyQuaternions(chestRotation, shown.rotation);
    const leftGrip = grip.left + Math.min(shown.slide, grip.slide);
    const isRaised = keepOffGround(reach - leftGrip, groundHeight);
    if (!isLed || change < 1 || isRaised) {
      rightFist.copy(leftFist).addScaledVector(haft, shown.apart);
      closeOn(arms.right, rightFist, ELBOWS.right, 1);
    }
    if (grasp > 0) closeOn(arms.left, leftFist, ELBOWS.left, grasp);
    placeWeapon(group, leftGrip);
  }

  // The next blow starts from wherever the weapon is.
  function changeTo(hold) {
    source = hold;
    copyHold(before, shown);
    sinceChange = 0;
  }

  // The haft runs from the captured left hand to the right one where they show it, else as the right fist holds it.
  function readClip(hold, grip) {
    fistPlace(arms.right, rightFist);
    fistPlace(arms.left, leftFist);
    haft.copy(arms.right.along).applyQuaternion(handRotation.copy(arms.right.hand.getWorldQuaternion(turn)));
    turn.copy(handRotation).multiply(arms.right.weaponRotation);
    between.subVectors(rightFist, leftFist);
    const apart = between.length();
    const isTelling = smoothstep(apart, ...TELLING) * (1 - smoothstep(apart, ...TOO_FAR));
    between.normalize();
    if (hold === 'clip' && between.dot(haft) > -0.2) {
      handRotation.setFromUnitVectors(haft, between);
      handRotation.slerp(turnless, 1 - isTelling);
      turn.premultiply(handRotation);
      haft.applyQuaternion(handRotation);
    }
    wanted.apart = THREE.MathUtils.clamp(apart, CLOSEST, grip.widest);
    wanted.twist = 0;
    wanted.slide = 0;
    wanted.left.copy(rightFist).addScaledVector(haft, -wanted.apart).sub(chestPosition);
    toChest.copy(chestRotation).invert();
    wanted.left.applyQuaternion(toChest);
    wanted.rotation.multiplyQuaternions(toChest, turn);
  }

  // Puts the middle of the fist on the haft at `fist`. `share`: how much of the way there from the clip's own pose.
  function closeOn(arm, fist, elbow, share) {
    elbowSide.copy(elbow).applyQuaternion(chestRotation);
    const { hand } = arm;
    hand.updateWorldMatrix(true, false);
    clipWrist.setFromMatrixPosition(hand.matrixWorld);
    clipHand.copy(hand.quaternion);
    // how the hand is best turned depends on the forearm, and that on where the hand is: twice round settles it
    for (let round = 0; round < 2; round++) {
      hand.quaternion.copy(clipHand).slerp(arm.relaxed, share);
      turnFist(arm, share);
      hand.getWorldQuaternion(heldHand);
      target.copy(fist).sub(offset.copy(arm.fist).applyQuaternion(heldHand));
      wrist.copy(clipWrist).lerp(target, share);
      solveArm(arm, wrist, elbowSide);
    }
    // moving the forearm turned the hand with it: back to the way it was placed
    hand.quaternion.copy(arm.fore.getWorldQuaternion(turn).invert()).multiply(heldHand);
    hand.updateWorldMatrix(false, true);
  }

  // Turns the hand so that the haft runs through the fist.
  function turnFist(arm, share) {
    arm.hand.getWorldQuaternion(handRotation);
    between.copy(arm.along).applyQuaternion(handRotation);
    turn.setFromUnitVectors(between, haft);
    if (share < 1) turn.slerp(turnless, 1 - share);
    turnInWorld(arm.hand, turn);
  }

  // The weapon is a child of the right hand, and hangs where the hold has it.
  function placeWeapon(weapon, leftGrip) {
    const holder = weapon.parent;
    holder.updateWorldMatrix(true, false);
    target.copy(leftFist).addScaledVector(haft, -leftGrip);
    weapon.position.copy(target).applyMatrix4(matrix.copy(holder.matrixWorld).invert());
    weapon.quaternion.copy(holder.getWorldQuaternion(handRotation).invert()).multiply(weaponRotation);
  }

  // The weapon has just come into his hands: no earlier hold to come from.
  function reset() {
    source = null;
    grasp = 0;
    readChest();
    copyHold(shown, POSES.guard);
  }

  reset();
  return { update, reset, saveClip, restoreClip };
}

const turnless = new THREE.Quaternion();

function armOf(bone, side, { position, rotation }) {
  const hand = bone(`${side}Hand`);
  return {
    upper: bone(`${side}Arm`),
    fore: bone(`${side}ForeArm`),
    hand,
    relaxed: hand.quaternion.clone(),
    fist: position.clone(),
    along: UP.clone().applyQuaternion(rotation),
    weaponRotation: rotation.clone(),
  };
}

function fistPlace(arm, out) {
  arm.hand.updateWorldMatrix(true, false);
  out.copy(arm.fist).applyQuaternion(arm.hand.getWorldQuaternion(turn));
  out.add(target.setFromMatrixPosition(arm.hand.matrixWorld));
}

function readPath(poses, progress, out) {
  const place = Math.min(progress, 1) * (poses.length - 1);
  const index = Math.min(Math.floor(place), poses.length - 1);
  mixHolds(out, poses[index], poses[Math.min(index + 1, poses.length - 1)], place - index);
}

// Tilts the weapon up round the left fist when its tip would go into the ground.
function keepOffGround(length, groundHeight) {
  const lowest = THREE.MathUtils.clamp((groundHeight + GROUND_GAP - leftFist.y) / length, -1, 1);
  if (haft.y >= lowest) return false;
  const level = Math.hypot(haft.x, haft.z) || 1;
  const stretch = Math.sqrt(1 - lowest ** 2) / level;
  raised.set(haft.x * stretch, lowest, haft.z * stretch);
  weaponRotation.premultiply(turn.setFromUnitVectors(haft, raised));
  haft.copy(raised);
  return true;
}

function mixHolds(out, first, second, share) {
  out.left.lerpVectors(first.left, second.left, share);
  out.rotation.slerpQuaternions(first.rotation, second.rotation, share);
  out.apart = THREE.MathUtils.lerp(first.apart, second.apart, share);
  out.twist = THREE.MathUtils.lerp(first.twist, second.twist, share);
  out.slide = THREE.MathUtils.lerp(first.slide, second.slide, share);
}

const copyHold = (out, from) => mixHolds(out, from, from, 0);

function twistSpine(spine, angle) {
  if (Math.abs(angle) < 1e-3) return;
  turn.setFromAxisAngle(UP, angle / spine.length);
  for (const part of spine) turnInWorld(part, turn);
}
