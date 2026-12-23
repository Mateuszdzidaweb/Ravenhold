// Small helpers for placing many copies of a shape by chance.
import { FULL_TURN } from '../angles.js';
import { randomBetween } from '../random.js';

// Turned any way round, and leaning at most `most` radians to any side.
export const leanAtRandom = most => ({
  rx: randomBetween(-most, most),
  ry: randomBetween(0, FULL_TURN),
  rz: randomBetween(-most, most),
});
