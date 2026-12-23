// Turning a figure towards where it wants to face, the shorter way round.
import { MathUtils } from 'three';

const FULL_TURN = Math.PI * 2;

// `share`: how much of the way, up to 1.
export function turnTowards(angle, target, share) {
  const change = MathUtils.euclideanModulo(target - angle + Math.PI, FULL_TURN) - Math.PI;
  return angle + change * Math.min(1, share);
}
