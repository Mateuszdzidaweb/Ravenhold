// The shapes of the lakes, ponds, bogs and streams: the town map's props of type 'water'. The walk grid and the drawn
// water both use them. A stream has `pts`, the points it runs through, and a `width`; the others are ellipses, `w` by
// `d`, with a wavering shore.

// The shore's distance from the middle at an angle, as a share of the ellipse's.
export function waterRim({ x, z }, angle) {
  const wide = 0.08 * Math.sin(3 * angle + x);
  const middling = 0.05 * Math.sin(5 * angle + z * 1.3);
  const fine = 0.025 * Math.sin(9 * angle + x * 0.7);
  return 1 + wide + middling + fine;
}

// Whether a place is in the water, or within `margin` metres of it; less than 0 for that far in from the shore.
export function inWater(water, x, z, margin = 0) {
  if (water.pts) return getDistanceToStream(water, x, z) < margin;
  const across = (x - water.x) / (water.w / 2);
  const down = (z - water.z) / (water.d / 2);
  const shore = waterRim(water, Math.atan2(down, across)) * (1 + (margin / Math.min(water.w, water.d)) * 2);
  return Math.hypot(across, down) < shore;
}

const COURSE_STEP = 0.5; // metres
const courses = new WeakMap(); // by stream

// A stream's course, a point about every half metre: [x, z, metres from its start, half its width there].
export function streamPath(stream) {
  if (!courses.has(stream)) courses.set(stream, createCourse(stream));
  return courses.get(stream);
}

function createCourse({ pts: points, width }) {
  const course = [];
  let length = 0;
  let last = points[0];
  for (let index = 0; index < points.length - 1; index++) {
    const from = points[index];
    const to = points[index + 1];
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(points.length - 1, index + 2)];
    const steps = Math.max(2, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / COURSE_STEP));
    for (let step = 0; step < steps; step++) {
      const x = bend(before[0], from[0], to[0], after[0], step / steps);
      const z = bend(before[1], from[1], to[1], after[1], step / steps);
      length += Math.hypot(x - last[0], z - last[1]);
      last = [x, z];
      const waver = 0.16 * Math.sin(length * 0.42 + points[0][0]) + 0.09 * Math.sin(length * 1.27);
      course.push([x, z, length, (width / 2) * (1 + waver)]);
    }
  }
  const [endX, endZ] = points.at(-1);
  length += Math.hypot(endX - last[0], endZ - last[1]);
  course.push([endX, endZ, length, width / 2]);
  return course;
}

// A smooth curve from `from` to `to` that also heeds the points on either side (Catmull-Rom). `share`: 0 to 1.
function bend(before, from, to, after, share) {
  const slope = (to - before) * share;
  const curve = (2 * before - 5 * from + 4 * to - after) * share ** 2;
  const twist = (3 * from - before - 3 * to + after) * share ** 3;
  return 0.5 * (2 * from + slope + curve + twist);
}

// Metres to its nearest bank; less than 0 in the water. Asked for many thousands of places, so it reads the points by
// index, which is several times faster than taking them apart by name.
function getDistanceToStream(stream, x, z) {
  const course = streamPath(stream);
  let nearest = Infinity;
  for (let index = 1; index < course.length; index++) {
    const from = course[index - 1];
    const to = course[index];
    const alongX = to[0] - from[0];
    const alongZ = to[1] - from[1];
    const squared = alongX * alongX + alongZ * alongZ || 1e-6;
    const share = Math.max(0, Math.min(1, ((x - from[0]) * alongX + (z - from[1]) * alongZ) / squared));
    const toMiddle = Math.hypot(x - from[0] - alongX * share, z - from[1] - alongZ * share);
    const toBank = toMiddle - (from[3] + (to[3] - from[3]) * share);
    if (toBank < nearest) nearest = toBank;
  }
  return nearest;
}
