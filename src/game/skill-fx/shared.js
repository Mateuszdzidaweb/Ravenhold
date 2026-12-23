// What the drawing of every skill uses.
import * as THREE from 'three';
import { game, isHere, kickAtLeast, shakeAtLeast } from '../events/shared.js';

// The particle kit (src/render/particle-kit.js) of Dark fantasy; null in the other themes.
export const particleKit = () => game.fx.earth.vfx;

// Draws a part of a skill later, unless its caster has left for another place by then.
export function drawLater(caster, milliseconds, draw) {
  setTimeout(() => {
    if (isHere(caster)) draw();
  }, milliseconds);
}

// from one point to another, level with the ground and one metre long
export const directionTo = (from, to) => new THREE.Vector3(to.x - from.x, 0, to.z - from.z).normalize();

export const sideOf = direction => new THREE.Vector3(-direction.z, 0, direction.x);

// ---- the player's own camera, for their own skills only

export function shakeOwn({ isMine }, strength) {
  if (isMine) game.shake = strength;
}

export function shakeOwnAtLeast({ isMine }, strength) {
  if (isMine) shakeAtLeast(strength);
}

export function kickOwn({ isMine }, strength) {
  if (isMine) kickAtLeast(strength);
}
