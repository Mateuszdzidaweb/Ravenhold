// How a bow or a crossbow sits in his closed left hand. The clips were captured with an open hand, so the hollow of the
// fist, and the weapon in it, tips about as the arm moves. Each frame the wrist is turned so that a bow stands upright,
// its string away from the way he faces, and a crossbow lies level and points ahead. The whole hand turns, so the grip
// stays in the fist.
import * as THREE from 'three';
import { fistMiddle, nudgeInHand } from '../meshy/closed-hands.js';

const FURTHEST_TURN = 1.1; // radians the wrist may turn
const CROSSBOW_NUDGE = [0, 0.03, 0.04]; // metres (nudgeInHand): its stock rests on the index finger
const UP = new THREE.Vector3(0, 1, 0);
const DOWN_FINGERS = new THREE.Vector3(0, 1, 0);
const NO_TURN = new THREE.Quaternion();

// Reused every frame.
const ahead = new THREE.Vector3();
const side = new THREE.Vector3();
const stave = new THREE.Vector3();
const stringSide = new THREE.Vector3();
const armRotation = new THREE.Quaternion();
const handRotation = new THREE.Quaternion();
const turn = new THREE.Quaternion();
const scratch = new THREE.Quaternion();
const wanted = new THREE.Matrix4();
const own = new THREE.Matrix4();

// `frame`: the hand's own (closed-hands.js); `radius`: how far it is closed.
export function createBowHand({ root, hand, frame, radius }) {
  const { thumbward, palm } = frame;

  // Where the weapon sits in the fist: a bow's stave along the row of fingers, its string towards the palm; a crossbow
  // hangs by its grip.
  function placeOf(kind) {
    const position = fistMiddle(frame, radius);
    const rotation = new THREE.Quaternion();
    if (kind === 'crossbow') {
      nudgeInHand(position, frame, CROSSBOW_NUDGE);
      const back = thumbward.clone().negate();
      own.makeBasis(side.crossVectors(DOWN_FINGERS, back), DOWN_FINGERS, back);
    } else {
      own.makeBasis(palm, thumbward, side.crossVectors(palm, thumbward));
    }
    return { position, rotation: rotation.setFromRotationMatrix(own) };
  }

  // `place`: the weapon's own (placeOf); a bow's is rolled in the fist.
  function steady(kind, place) {
    hand.parent.updateWorldMatrix(true, false);
    hand.parent.getWorldQuaternion(armRotation);
    handRotation.multiplyQuaternions(armRotation, hand.quaternion);
    ahead.set(0, 0, 1).applyQuaternion(root.quaternion);
    if (kind === 'crossbow') pointAhead();
    else turn.setFromUnitVectors(stave.copy(thumbward).applyQuaternion(handRotation), UP);
    const angle = 2 * Math.acos(Math.min(1, Math.abs(turn.w)));
    if (angle > FURTHEST_TURN) turn.slerp(NO_TURN, 1 - FURTHEST_TURN / angle);
    hand.quaternion.premultiply(scratch.copy(armRotation).invert().multiply(turn).multiply(armRotation));
    if (kind !== 'crossbow') rollBow(place);
  }

  // The hand's fingers ahead and its thumb up.
  function pointAhead() {
    own.makeBasis(thumbward, DOWN_FINGERS, side.crossVectors(thumbward, DOWN_FINGERS));
    wanted.makeBasis(UP, ahead, side.crossVectors(UP, ahead));
    turn.setFromRotationMatrix(wanted.multiply(own.invert())).multiply(scratch.copy(handRotation).invert());
  }

  // Turns the bow in the fist so that its string faces away from where he looks.
  function rollBow(place) {
    handRotation.multiplyQuaternions(armRotation, hand.quaternion);
    stave.copy(thumbward).applyQuaternion(handRotation);
    stringSide.copy(ahead).negate();
    stringSide.addScaledVector(stave, -stringSide.dot(stave));
    if (stringSide.lengthSq() < 1e-4) return;
    stringSide.normalize().applyQuaternion(scratch.copy(handRotation).invert());
    wanted.makeBasis(stringSide, thumbward, side.crossVectors(stringSide, thumbward));
    place.rotation.setFromRotationMatrix(wanted);
  }

  return { placeOf, steady };
}
