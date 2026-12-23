// The bowstring while he draws: where it is now, for the elements that run along it.
import * as THREE from 'three';

const top = new THREE.Vector3();
const pull = new THREE.Vector3();
const bottom = new THREE.Vector3();

// Returns a step for a running effect: every other frame it calls `draw` with the string's points and how far the
// effect is (0 to 1). A figure without a string of its own draws nothing.
export function alongBowstring(caster, draw) {
  let frame = 0;
  return progress => {
    const isSkipped = frame % 2 === 1;
    frame++;
    if (isSkipped || !caster.c.stringPts?.(top, pull, bottom)) return;
    draw({ top, pull, bottom }, progress);
  };
}
