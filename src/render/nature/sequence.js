// The plants' own sequence of random numbers. A plant's shape depends on how many were drawn before it, so one draw
// more or less changes every plant built afterwards.

const FIRST_STATE = 4242;

let state = FIRST_STATE;

export function random() {
  state = (state * 16807) % 2147483647;
  return (state - 1) / 2147483646;
}

export const randomBetween = (min, max) => min + random() * (max - min);

// The map editor builds the world again after every edit: each build starts from the same place.
export function restartPlantSequence() {
  state = FIRST_STATE;
}

// Builds something from a sequence of its own, then goes back to where this one was.
export function withOwnPlantSequence(seed, build) {
  const putBack = keepPlantSequence();
  state = seed;
  const result = build();
  putBack();
  return result;
}

// Remembers where the sequence is; calling what it returns goes back there.
export function keepPlantSequence() {
  const kept = state;
  return () => {
    state = kept;
  };
}
