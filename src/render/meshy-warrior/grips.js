// How things sit in his closed hands, in each hand bone's own directions and metres.
import * as THREE from 'three';
import { fistMiddle, nudgeInHand } from '../meshy/closed-hands.js';

// by eye: out of the palm, down the fingers, towards the thumb
const WEAPON_NUDGE = [0, 0.01, 0.02];
const SHIELD_NUDGE = [-0.07, -0.06, 0.02];
const UP_THE_ARM = new THREE.Vector3(0, -1, 0);

// Along the row of fingers, so that the blade stands out past the thumb, its edges towards the palm and the back of the
// hand.
export function weaponGrip(frame, radius) {
  return {
    position: nudgeInHand(fistMiddle(frame, radius), frame, WEAPON_NUDGE),
    rotation: rotationFrom(frame.palm, frame.thumbward),
  };
}

// The middle of the fist itself, for a haft that both hands hold.
export const haftGrip = (frame, radius) => ({
  position: fistMiddle(frame, radius),
  rotation: rotationFrom(frame.palm, frame.thumbward),
});

// Its face out of the back of the hand, its top up the forearm.
export function shieldGrip(frame) {
  const face = frame.palm.clone().negate();
  return {
    position: nudgeInHand(fistMiddle(frame, 0), frame, SHIELD_NUDGE),
    rotation: rotationFrom(new THREE.Vector3().crossVectors(UP_THE_ARM, face), UP_THE_ARM),
  };
}

function rotationFrom(right, up) {
  const basis = new THREE.Matrix4().makeBasis(right, up, new THREE.Vector3().crossVectors(right, up));
  return new THREE.Quaternion().setFromRotationMatrix(basis);
}
