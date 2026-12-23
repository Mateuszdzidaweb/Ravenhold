// How bright a flame is at a moment, about 1. `phase` keeps flames apart.
export function getFlicker(time, phase = 0) {
  const slow = 0.13 * Math.sin(time * 9 + phase) * Math.sin(time * 5.3 + phase * 0.3);
  const quick = 0.06 * Math.sin(time * 23 + phase * 2);
  return 1 - slow - quick;
}
