// His eyes on the fight. The motion capture turns the head up to 90 degrees aside and 70 down in the swings and
// flinches, and with a blow every second that read as a head thrown about. So in a fight his neck and head are turned
// most of the way back towards where he faces, over the clips.
import * as THREE from 'three';

const NECK_SHARE = 0.4;
const HEAD_SHARE = 0.65;
const ATTENTION = 0.75; // how much of the way back
const CATCH_UP = 6; // per second
const AHEAD = new THREE.Vector3(0, -0.14, 1).normalize(); // a little down, at the enemy
const LEAST_ATTENTION = 0.02;
const NEAR_ENOUGH = 0.02; // radians
// Further off than this the turn fades out: it never wrings his neck.
const FADES_FROM = 2; // radians
const FADES_OVER = 0.6;

// Reused every frame.
const wanted = new THREE.Vector3();
const now = new THREE.Vector3();
const rotation = new THREE.Quaternion();
const parentRotation = new THREE.Quaternion();
const fullTurn = new THREE.Quaternion();
const turn = new THREE.Quaternion();

// Made while the bones are still in the pose he is modelled in: he faces +Z there.
export function createGaze({ root, bones }) {
  const { neck, Head: head } = bones;
  const face = new THREE.Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()).invert());
  let attention = 0;

  function update(seconds, isWatching) {
    attention += ((isWatching ? ATTENTION : 0) - attention) * Math.min(1, seconds * CATCH_UP);
    if (attention <= LEAST_ATTENTION) return;
    wanted.copy(AHEAD).applyQuaternion(root.getWorldQuaternion(rotation));
    turnTowards(neck, attention * NECK_SHARE);
    turnTowards(head, attention * HEAD_SHARE);
  }

  function turnTowards(bone, share) {
    bone.getWorldQuaternion(rotation);
    now.copy(face).applyQuaternion(rotation);
    const angle = now.angleTo(wanted);
    if (angle < NEAR_ENOUGH) return;
    const fade = THREE.MathUtils.clamp((FADES_FROM + FADES_OVER - angle) / FADES_OVER, 0, 1);
    fullTurn.setFromUnitVectors(now, wanted);
    turn.identity().slerp(fullTurn, share * fade);
    bone.parent.getWorldQuaternion(parentRotation).invert();
    bone.quaternion.copy(parentRotation.multiply(turn.multiply(rotation)));
  }

  return { update };
}
