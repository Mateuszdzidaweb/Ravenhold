// Chance, for how things look.

export const randomBetween = (min, max) => min + Math.random() * (max - min);

// The same numbers from 0 to 1 every time for one seed, for what must be built the same way for everyone.
export function createSequence(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}
