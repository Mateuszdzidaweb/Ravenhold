// Turning a figure towards where it wants to face, the shorter way round.

// `share`: how much of the way, up to 1.
export function turnTowards(angle, target, share) {
  const change = Math.atan2(Math.sin(target - angle), Math.cos(target - angle));
  return angle + change * Math.min(1, share);
}
