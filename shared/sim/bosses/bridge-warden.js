// The Bridge Warden, a guardian of the glacier: a heavy slam where you stand, which throws back and freezes whoever it
// catches.
import { dist, rnd } from '../maths.js';
import { landBlow, windUp } from './blows.js';
import { findOpponent, isRecovering, tickCast } from './fighting.js';

// Times in seconds, distances in metres; `power`: times its own damage.
const SLAM = { first: 3, every: [5.5, 7.5], reach: 6, radius: 3, warning: 1.2, power: 1.5, throws: 4.5, freezes: 1 };

export function fightAsWarden(sim, warden, dt) {
  const state = (warden.bs ||= { slamCd: SLAM.first, cast: null });
  const opponent = findOpponent(sim, warden);
  state.slamCd -= dt;
  if (!opponent) {
    state.cast = null;
    return false;
  }
  if (state.cast) {
    if (tickCast(warden, dt)) landSlam(sim, warden);
    return true;
  }
  if (isRecovering(sim, warden) || state.slamCd > 0 || dist(warden, opponent) >= SLAM.reach) return false;
  state.slamCd = rnd(...SLAM.every);
  windUp(sim, warden, opponent, { move: 'slam', ...SLAM });
  return true;
}

function landSlam(sim, warden) {
  landBlow(sim, warden, SLAM.power, player => {
    sim.knockBack(player, warden.x, warden.z, SLAM.throws);
    sim.freeze(player, SLAM.freezes, warden);
  });
}
