// The world's own sequence of random numbers. Everything drawn from it depends on what was drawn before, so one draw
// more or less moves every tree and stone built afterwards. A part that may change takes a sequence of its own:
// createSequence in src/render/random.js, or withOwnSequence when the code it calls draws from this one.

const FIRST_STATE = 7;

let state = FIRST_STATE;

export function random() {
  state = (state * 16807) % 2147483647;
  return (state - 1) / 2147483646;
}

export const randomBetween = (min, max) => min + random() * (max - min);

// The map editor builds the world again after every edit: each build starts from the same place.
export function restartSequence() {
  state = FIRST_STATE;
}

export function withOwnSequence(seed, build) {
  const putBack = keepSequence();
  state = seed;
  const result = build();
  putBack();
  return result;
}

// Remembers where the sequence is; calling what it returns goes back there.
export function keepSequence() {
  const kept = state;
  return () => {
    state = kept;
  };
}
