// How high the ridges are at a place. The camera looks north-west from the south-east, so the north ridge can rise in
// cliffs, but the south and east ones rise gently at their foot, less steeply than the camera looks down, or they would
// hide the hero standing at the edge.
import { smoothNoise } from '../../nature/noise.js';

export const UNDER_GROUND = -0.12; // metres: where there is no ridge

// `height`: of the peaks, about; `width`: how far out it takes to get up there; in metres. `seed` keeps them different.
const NORTH = { height: 22, width: 4.5, seed: 1 };
const SOUTH = { height: 13, width: 8, seed: 2 };
const EAST = { height: 13, width: 8, seed: 3 };

// The highest of the three, so that they join at the corners.
export function ridgeHeight({ minZ, maxZ, maxX }, x, z) {
  return Math.max(
    getSideHeight(NORTH, { x, z, out: minZ - z, along: x }),
    getSideHeight(SOUTH, { x, z, out: z - maxZ, along: x }),
    getSideHeight(EAST, { x, z, out: x - maxX, along: z }),
  );
}

// `out`: metres past the edge of the map; `along`: the place along it.
function getSideHeight({ height, width, seed }, { x, z, out, along }) {
  const fromFoot = out - getFoot(along, seed);
  if (fromFoot <= 0) return UNDER_GROUND;
  const peak = height * (0.55 + 0.9 * smoothNoise(along / 26 + seed * 3, 5 + seed)); // peaks and saddles along the edge
  const slope = peak * (1 - Math.exp(-fromFoot / width));
  const crags = layRidges(x / 9 + seed, z / 9) * 0.35 + layRidges(x / 3.1, z / 3.1 + seed) * 0.12;
  return UNDER_GROUND + slope + crags * Math.min(1, fromFoot / 5) * peak;
}

// Metres past the edge where it starts to rise: never inside the bounds.
function getFoot(along, seed) {
  const wide = smoothNoise(along / 6 + seed, seed);
  const fine = smoothNoise(along / 2.3 + seed * 7, seed);
  return 0.6 + 2.2 * wide + 2.4 * fine ** 2;
}

// Noise folded into sharp crests, four sizes of it.
function layRidges(x, z) {
  let total = 0;
  let scale = 1;
  let weight = 0.5;
  for (let layer = 0; layer < 4; layer++) {
    total += weight * (1 - Math.abs(smoothNoise(x * scale, z * scale) * 2 - 1));
    scale *= 2.03;
    weight *= 0.5;
  }
  return total;
}
