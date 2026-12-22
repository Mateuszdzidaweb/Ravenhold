// Puts a hand where it is wanted by turning the upper arm and the forearm (two-bone inverse kinematics), over whatever
// the clip did with them. Used for reaching to his back (back-carry.js) and for holding a haft (two-hand-hold.js).
import * as THREE from 'three';

const MARGIN = 0.01; // metres kept from an arm stretched dead straight or folded flat

// Reused every frame.
const shoulder = new THREE.Vector3();
const elbow = new THREE.Vector3();
const hand = new THREE.Vector3();
const along = new THREE.Vector3();
const wrist = new THREE.Vector3();
const sideways = new THREE.Vector3();
const newElbow = new THREE.Vector3();
const from = new THREE.Vector3();
const to = new THREE.Vector3();
const joint = new THREE.Vector3();
const turn = new THREE.Quaternion();
const parentRotation = new THREE.Quaternion();
const boneRotation = new THREE.Quaternion();

// `arm`: its bones `upper`, `fore` and `hand`. `target`: where the wrist goes, in the world; an arm too short points at
// it. `elbowSide`: the direction the elbow bends towards.
export function solveArm(arm, target, elbowSide) {
  arm.hand.updateWorldMatrix(true, false);
  shoulder.setFromMatrixPosition(arm.upper.matrixWorld);
  elbow.setFromMatrixPosition(arm.fore.matrixWorld);
  hand.setFromMatrixPosition(arm.hand.matrixWorld);
  const upperLength = shoulder.distanceTo(elbow);
  const foreLength = elbow.distanceTo(hand);

  along.subVectors(target, shoulder);
  const shortest = Math.abs(upperLength - foreLength) + MARGIN;
  const distance = THREE.MathUtils.clamp(along.length(), shortest, upperLength + foreLength - MARGIN);
  along.normalize();
  wrist.copy(shoulder).addScaledVector(along, distance);
  sideways.copy(elbowSide).addScaledVector(along, -elbowSide.dot(along)).normalize();

  const alongUpper = (upperLength ** 2 - foreLength ** 2 + distance ** 2) / (2 * distance);
  const elbowHeight = Math.sqrt(Math.max(0, upperLength ** 2 - alongUpper ** 2));
  newElbow.copy(shoulder).addScaledVector(along, alongUpper).addScaledVector(sideways, elbowHeight);

  pointBone(arm.upper, arm.fore, newElbow);
  pointBone(arm.fore, arm.hand, wrist);
}

function pointBone(bone, nextBone, aim) {
  bone.updateWorldMatrix(true, false);
  nextBone.updateWorldMatrix(false, false);
  from.setFromMatrixPosition(bone.matrixWorld);
  to.subVectors(aim, from).normalize();
  from.subVectors(joint.setFromMatrixPosition(nextBone.matrixWorld), from).normalize();
  turnInWorld(bone, turn.setFromUnitVectors(from, to));
}

// Turns a bone by a rotation given in the world's directions.
export function turnInWorld(bone, rotation) {
  bone.parent.getWorldQuaternion(parentRotation);
  boneRotation.multiplyQuaternions(parentRotation, bone.quaternion);
  bone.quaternion.copy(parentRotation.invert()).multiply(rotation).multiply(boneRotation);
  bone.updateWorldMatrix(false, true);
}
