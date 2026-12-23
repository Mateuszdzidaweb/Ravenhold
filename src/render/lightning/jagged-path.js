// The jagged way of a bolt: halfway between two points it is pushed aside, then halfway between each two again, a
// little over half as far each time.
import { randomBetween } from '../random.js';

const FINER = 0.56; // how far the next bends go, of the last ones

// Fills `points` with x, y, z for `count` points from `from` to `to`. `count`: a power of two, and one more.
// `roughness`: how far the first bend goes, as a share of the whole length.
export function traceJaggedPath(points, count, from, to, roughness) {
  writePoint(points, 0, from);
  writePoint(points, count - 1, to);
  let bend = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) * roughness;
  for (let step = count - 1; step > 1; step /= 2) {
    const half = step / 2;
    for (let index = half; index < count; index += step) {
      bendBetween(points, index, half, bend);
    }
    bend *= FINER;
  }
}

function writePoint(points, index, { x, y, z }) {
  points[index * 3] = x;
  points[index * 3 + 1] = y;
  points[index * 3 + 2] = z;
}

// Puts a point midway between those `half` before and after it, up to `bend` metres off, less up and down.
function bendBetween(points, index, half, bend) {
  const at = index * 3;
  const before = at - half * 3;
  const after = at + half * 3;
  points[at] = (points[before] + points[after]) / 2 + randomBetween(-bend, bend);
  points[at + 1] = (points[before + 1] + points[after + 1]) / 2 + randomBetween(-bend, bend) * 0.8;
  points[at + 2] = (points[before + 2] + points[after + 2]) / 2 + randomBetween(-bend, bend);
}
