// The dice items are rolled with. Inside `withSeed` they fall the same way every time: a quest's reward shown to the
// player before they claim it is the one the server then gives them.
let random = Math.random;

export const rollRandom = () => random();

export function withSeed(seed, roll) {
  const before = random;
  random = createSeeded(seed);
  try {
    return roll();
  } finally {
    random = before;
  }
}

// Mulberry32.
function createSeeded(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// FNV-1a.
export function seedOf(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index++) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  }
  return hash >>> 0;
}

export const between = (low, high) => low + random() * (high - low);

// `high` too can come up.
export const wholeBetween = (low, high) => Math.floor(between(low, high + 1));

export const pick = list => list[Math.floor(random() * list.length)];

export function pickWeighted(list, weightOf) {
  let left = random() * list.reduce((sum, entry) => sum + weightOf(entry), 0);
  for (const entry of list) {
    left -= weightOf(entry);
    if (left <= 0) return entry;
  }
  return list.at(-1);
}
