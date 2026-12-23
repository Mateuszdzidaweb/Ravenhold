// Noise for the surfaces painted in code. All of it is the same every time, and repeats at the picture's edges.
import { createSequence } from '../random.js';

const SIZE = 256;
const shuffled = shuffle(createSequence(1337));

function shuffle(random) {
  const numbers = Uint8Array.from({ length: SIZE }, (_, index) => index);
  for (let index = SIZE - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [numbers[index], numbers[other]] = [numbers[other], numbers[index]];
  }
  return numbers;
}

// Whole numbers in, 0 to 255 out.
export const hash = number => shuffled[number & 255];
export const hash2 = (a, b) => shuffled[(shuffled[a & 255] + b) & 255];

export const clamp = value => Math.max(0, Math.min(1, value));

// 0 up to `from`, 1 from `to` on, and a soft curve between.
export function smooth(from, to, value) {
  const share = clamp((value - from) / (to - from));
  return share * share * (3 - 2 * share);
}

const ease = share => share * share * (3 - 2 * share);
export const wrap = (value, period) => ((value % period) + period) % period;

// 0 to 1, changing softly over a distance of 1.
export function softNoise(x, y, period = SIZE) {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const across = ease(x - left);
  const down = ease(y - top);
  const x0 = wrap(left, period);
  const x1 = wrap(left + 1, period);
  const y0 = wrap(top, period);
  const y1 = wrap(top + 1, period);
  const above = (hash2(x0, y0) / 255) * (1 - across) + (hash2(x1, y0) / 255) * across;
  const below = (hash2(x0, y1) / 255) * (1 - across) + (hash2(x1, y1) / 255) * across;
  return above * (1 - down) + below * down;
}

// Softer and finer noise together, 0 to 1: `octaves` layers, each twice as fine and half as strong as the one before.
export function layeredNoise(u, v, frequency, octaves = 4) {
  let total = 0;
  let weight = 0;
  let strength = 0.5;
  let fineness = frequency;
  for (let octave = 0; octave < octaves; octave++) {
    total += strength * softNoise(u * fineness, v * fineness, fineness);
    weight += strength;
    strength *= 0.5;
    fineness *= 2;
  }
  return total / weight;
}

// Cells round scattered points, for stones and pebbles: `count` rows of them, `stretch` times as many to a row.
// `nearest` and `edge` are in cells: how far the closest point is, and how far the edge to the next cell (0 on it).
export function cells(u, v, count, jitter, stretch = 1) {
  const x = u * count * stretch;
  const y = v * count;
  const across = Math.round(count * stretch);
  let nearest = 9;
  let second = 9;
  let id = 0;
  for (let row = Math.floor(y) - 1; row <= Math.floor(y) + 1; row++) {
    for (let column = Math.floor(x) - 1; column <= Math.floor(x) + 1; column++) {
      const chance = hash2(wrap(column, across), wrap(row, count));
      const chance2 = hash(chance + 71);
      const pointX = column + 0.5 + (chance / 255 - 0.5) * jitter;
      const pointY = row + 0.5 + (chance2 / 255 - 0.5) * jitter;
      const distance = Math.hypot(x - pointX, y - pointY);
      if (distance < nearest) {
        second = nearest;
        nearest = distance;
        id = chance * 7 + chance2;
      } else if (distance < second) {
        second = distance;
      }
    }
  }
  return { nearest, edge: second - nearest, id };
}
