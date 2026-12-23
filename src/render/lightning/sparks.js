// The sparks that lightning throws.
import { randomBetween, randomIn } from '../random.js';

// The colours of particles: [red, green, blue, opacity], as they start and as they end.
export const SPARK = [0.92, 0.95, 1, 1];
export const STRIKE_SPARK = [0.9, 0.94, 1, 1];
export const PALE_SPARK = [0.85, 0.9, 1, 1];
export const SPARK_END = [0.5, 0.6, 1, 0];

// All from one place, every way. Each of these is a number, or a pair to draw between:
// `sideways` (the most, either way) and `rise`: metres a second. `life`: seconds. `size`: metres.
// `drag`: how fast they slow down, if they do.
export function throwSparks(fx, { x, y, z }, count, look) {
  const { sideways, rise, life, size, drag, color = SPARK, end = SPARK_END } = look;
  for (let index = 0; index < count; index++) {
    fx.add.spawn(
      x,
      y,
      z,
      randomBetween(-sideways, sideways),
      randomIn(rise),
      randomBetween(-sideways, sideways),
      randomIn(life),
      randomIn(size),
      0.02,
      color,
      end,
      drag,
    );
  }
}
