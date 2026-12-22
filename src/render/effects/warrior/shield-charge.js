// Shield Charge: a streak of steel light along the run, and dust kicked up behind him as he goes.
import { randomBetween } from '../../random.js';
import { addStreak } from '../streaks.js';

const STREAK_HEIGHT = 0.9; // metres
const DUST_SPOTS = 10; // along the run
const PUFFS = 5; // at each

// `duration`: seconds the run takes
export function trailCharge(fx, from, to, { color, duration }) {
  addStreak(fx, from.clone().setY(STREAK_HEIGHT), to.clone().setY(STREAK_HEIGHT), { color });
  for (let index = 0; index < DUST_SPOTS; index++) {
    const progress = (index + 0.5) / DUST_SPOTS;
    const spot = from.clone().lerp(to, progress);
    setTimeout(() => kickUpDust(fx, spot), progress * duration * 1000);
  }
}

function kickUpDust(fx, { x, z }) {
  for (let count = 0; count < PUFFS; count++) {
    fx.norm.spawn(
      x + randomBetween(-0.3, 0.3),
      0.15,
      z + randomBetween(-0.3, 0.3),
      randomBetween(-1, 1),
      randomBetween(0.8, 2),
      randomBetween(-1, 1),
      randomBetween(0.5, 0.9),
      randomBetween(0.3, 0.5),
      randomBetween(0.9, 1.4),
      [0.45, 0.4, 0.34, 0.55],
      [0.4, 0.36, 0.3, 0],
      2,
      2.5,
    );
  }
}
