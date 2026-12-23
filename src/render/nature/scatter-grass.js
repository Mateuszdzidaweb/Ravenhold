// Where the clumps of grass stand.
import { meadowAt } from './noise.js';
import { random, randomBetween } from './sequence.js';

const TRIES = 6; // for each clump asked for

// `growthAt(x, z)`: how thick grass grows there, 0 for none. `thin` and `lush`: how likely a clump is to stand where
// the meadow is at its poorest, and how much likelier at its best.
// `create(x, z, meadow)`: makes one, given how lush the meadow is there, 0 to 1. Returns what it made.
export function scatterClumps({ count, area, growthAt, thin, lush }, create) {
  const clumps = [];
  for (let tries = 0; tries < count * TRIES && clumps.length < count; tries++) {
    const x = randomBetween(area.minX, area.maxX);
    const z = randomBetween(area.minZ, area.maxZ);
    const growth = growthAt(x, z);
    if (growth <= 0) continue;
    const meadow = meadowAt(x, z);
    if (random() <= growth * (thin + meadow * lush)) clumps.push(create(x, z, meadow));
  }
  return clumps;
}
