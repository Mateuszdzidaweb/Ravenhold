// How damp the rock is: wet round the lake and beside the torches. Worked out once for each rock when the cave is
// built, so that the shader has nothing to search for.
import * as THREE from 'three';

const { smoothstep } = THREE.MathUtils;

const BY_TORCH = 0.85;

// Returns a function that gives a rock's wetness, 0 to 1. `torches`: [{ x, z }].
export function createWetnessFinder({ rooms }, torches) {
  const lake = rooms.find(({ id }) => id === 'lake');
  return rock => {
    let wetness = lake ? 1 - smoothstep(getDistance(rock, lake), lake.r * 0.8, lake.r + 3.5) : 0;
    for (const torch of torches) {
      wetness = Math.max(wetness, BY_TORCH * (1 - smoothstep(getDistance(rock, torch), 1.5, 4.5)));
    }
    return wetness;
  };
}

function getDistance(one, other) {
  return Math.hypot(one.x - other.x, one.z - other.z);
}
