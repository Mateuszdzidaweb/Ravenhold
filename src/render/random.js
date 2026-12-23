// Chance, for how things look and sound.

export const randomBetween = (min, max) => min + Math.random() * (max - min);

export const pickRandom = list => list[Math.floor(Math.random() * list.length)];

// `range`: a pair to draw between, or a number to keep as it is.
export function randomIn(range) {
  return Array.isArray(range) ? randomBetween(range[0], range[1]) : range;
}

// The same numbers from 0 to 1 every time for one seed, for what must be built the same way for everyone.
export function createSequence(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

// Both ways of drawing from one sequence, for a part that keeps its own.
export function createRandom(seed) {
  const random = createSequence(seed);
  return { random, randomBetween: (min, max) => min + random() * (max - min) };
}
