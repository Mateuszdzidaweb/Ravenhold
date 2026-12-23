// Turning side-on for a shot: his whole body while he stands, only his spine while he walks.
import * as THREE from 'three';

const TURN_RATE = 14; // how fast he turns, per second
const STANDS_BELOW = 0.4; // metres a second: slower, and the whole body turns
const WALKS_ABOVE = 1.2; // faster, and only the spine does
const UP = new THREE.Vector3(0, 1, 0);
const twist = new THREE.Quaternion();

export function createStance({ setTurn, spine }) {
  let turn = 0; // radians to his left
  let spineShare = 0;

  // `wanted`: null to stay as he is.
  function update(seconds, wanted, speed) {
    turn += ((wanted ?? turn) - turn) * Math.min(1, seconds * TURN_RATE);
    spineShare = THREE.MathUtils.clamp((speed - STANDS_BELOW) / (WALKS_ABOVE - STANDS_BELOW), 0, 1);
    setTurn(turn * (1 - spineShare));
  }

  // After the clips have set the spine.
  function twistSpine() {
    const angle = turn * spineShare;
    if (Math.abs(angle) < 1e-3) return;
    twist.setFromAxisAngle(UP, angle / spine.length);
    for (const bone of spine) bone.quaternion.multiply(twist);
  }

  return { update, twistSpine };
}
