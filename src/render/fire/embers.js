// What goes with flames: embers, smoke and the light on what is round them.
import { flashAt } from '../effects/flash.js';
import { randomBetween } from '../random.js';

const FIRELIGHT = 0xff7a2a;

// The colours of particles: [red, green, blue, opacity], as they start and as they end.
export const EMBER = [1, 0.45, 0.1, 1];
export const EMBER_END = [1, 0.1, 0.01, 0];
const SMOKE = [0.13, 0.11, 0.1, 0.5];
const SMOKE_END = [0.3, 0.28, 0.27, 0];

// `speed`: the most sideways, `rise`: the most upward, in metres a second.
export function throwEmbers(fx, { x, y, z }, count, { speed, rise }) {
  for (let index = 0; index < count; index++) {
    fx.add.spawn(
      x,
      y,
      z,
      randomBetween(-speed, speed),
      randomBetween(0.5, rise),
      randomBetween(-speed, speed),
      randomBetween(0.5, 1.2),
      randomBetween(0.05, 0.1),
      0.02,
      EMBER,
      EMBER_END,
      2.5,
      0.8,
    );
  }
}

export function raiseSmoke(fx, { x, y, z }, count, spread) {
  for (let index = 0; index < count; index++) {
    fx.norm.spawn(
      x + randomBetween(-spread, spread),
      y + randomBetween(0, 0.5),
      z + randomBetween(-spread, spread),
      randomBetween(-0.4, 0.4),
      randomBetween(0.6, 1.4),
      randomBetween(-0.4, 0.4),
      randomBetween(1.4, 2.4),
      randomBetween(0.5, 0.8),
      randomBetween(1.6, 2.4),
      SMOKE,
      SMOKE_END,
      -0.1,
      0.6,
    );
  }
}

export function lightUp(fx, place, strength) {
  flashAt(fx, place, FIRELIGHT, strength);
}
