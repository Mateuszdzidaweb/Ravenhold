// Moving a value smoothly towards another.

// `share`: 0 stays at `from`, 1 is at `to`.
export function lerp(from, to, share) {
  return from + (to - from) * share;
}

// Eased over time, the same at any frame rate. `speed`: higher gets there sooner; `dt` is in seconds.
export function damp(from, to, speed, dt) {
  return lerp(from, to, 1 - Math.exp(-speed * dt));
}

// Between two angles, in radians, the short way round.
export function lerpAngle(from, to, share) {
  const fullTurn = Math.PI * 2;
  let turn = ((to - from + Math.PI) % fullTurn) - Math.PI;
  if (turn < -Math.PI) turn += fullTurn;
  return from + turn * share;
}
