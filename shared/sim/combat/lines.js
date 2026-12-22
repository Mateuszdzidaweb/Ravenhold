// Aiming and straight lines on the ground, for arrows and everything else that runs along one.

export function angleTo(from, to) {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

export function directionOf(angle) {
  return { x: Math.sin(angle), z: Math.cos(angle) };
}

export function directionTo(from, to) {
  const distance = Math.hypot(to.x - from.x, to.z - from.z) || 1;
  return { x: (to.x - from.x) / distance, z: (to.z - from.z) / distance };
}

export function spotAlong(origin, direction, distance) {
  return { x: origin.x + direction.x * distance, z: origin.z + direction.z * distance };
}

// How far along the line something is, and how far off to its side.
export function placeOnLine(origin, direction, { x, z }) {
  const dx = x - origin.x;
  const dz = z - origin.z;
  return {
    along: dx * direction.x + dz * direction.z,
    aside: Math.abs(dx * direction.z - dz * direction.x),
  };
}
