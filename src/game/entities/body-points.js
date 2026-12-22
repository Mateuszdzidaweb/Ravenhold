// Points on a character's body, for effects and texts. Each call makes a new vector, as many effects keep theirs.
import * as THREE from 'three';

const LOWEST_HAND = 0.5; // metres: lower, and the model isn't posed yet
const USUAL_HAND_HEIGHT = 1.4;
const REACH = 0.5;

// Where shots leave from.
export function handPos({ c: character, x, z, rot }) {
  const position = character.muzzle.getWorldPosition(new THREE.Vector3());
  if (position.y < LOWEST_HAND || !Number.isFinite(position.y)) {
    position.set(x + Math.sin(rot) * REACH, USUAL_HAND_HEIGHT, z + Math.cos(rot) * REACH);
  }
  return position;
}

export function headPos({ x, z }, height = 1.9) {
  return new THREE.Vector3(x, height, z);
}
