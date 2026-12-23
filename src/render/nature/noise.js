// Chance that depends only on the place.

// 0 to 1, jumping from one place to the next.
export function hashOf(x, z) {
  const value = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

// 0 to 1, rolling gently: one hill or hollow about every metre.
export function smoothNoise(x, z) {
  const cellX = Math.floor(x);
  const cellZ = Math.floor(z);
  const alongX = smooth(x - cellX);
  const alongZ = smooth(z - cellZ);
  const near = mix(hashOf(cellX, cellZ), hashOf(cellX + 1, cellZ), alongX);
  const far = mix(hashOf(cellX, cellZ + 1), hashOf(cellX + 1, cellZ + 1), alongX);
  return mix(near, far, alongZ);
}

// How lush a meadow is at a place, 0 to 1: patches some 15 metres across, with smaller ones in them.
export function meadowAt(x, z) {
  return smoothNoise(x * 0.07, z * 0.07) * 0.65 + smoothNoise(x * 0.23 + 9, z * 0.23) * 0.35;
}

const smooth = share => share * share * (3 - 2 * share);
const mix = (from, to, share) => from * (1 - share) + to * share;
