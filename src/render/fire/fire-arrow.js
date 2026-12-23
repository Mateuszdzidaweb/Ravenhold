// A fire arrow: embers drawn into its head as the archer pulls, its flame in flight, and its landing.
import { randomBetween } from '../random.js';
import { EMBER, EMBER_END, lightUp, throwEmbers } from './embers.js';

const DRAWN_IN_START = [1, 0.2, 0.02, 0.3];
const DRAWN_IN_END = [1, 0.5, 0.15, 1];

// Embers from all round, reaching `place` within `seconds`, where a small flame catches.
export function drawInEmbers(fire, place, seconds, count) {
  for (let index = 0; index < count; index++) {
    drawInEmber(fire.fx, place, seconds);
  }
  const { x, y, z } = place;
  fire.flame(x, y - 0.08, z, 0.22, 0.4, seconds + 0.15, 0, 0.2, 0, 0.6);
  lightUp(fire.fx, place, 8);
}

function drawInEmber(fx, { x, y, z }, seconds) {
  const angle = Math.random() * Math.PI * 2;
  const rise = randomBetween(-0.6, 0.9);
  const distance = randomBetween(0.4, 0.75);
  const life = randomBetween(seconds * 0.6, seconds);
  const awayX = Math.cos(angle) * Math.cos(rise) * distance;
  const awayY = Math.sin(rise) * distance;
  const awayZ = Math.sin(angle) * Math.cos(rise) * distance;
  fx.add.spawn(
    x + awayX,
    y + awayY,
    z + awayZ,
    -awayX / life,
    -awayY / life,
    -awayZ / life,
    life,
    randomBetween(0.05, 0.09),
    0.12,
    DRAWN_IN_START,
    DRAWN_IN_END,
  );
}

// Called each frame of its flight.
export function burnInFlight(fire, { x, y, z }, isHeavy) {
  const width = isHeavy ? 0.3 : 0.2;
  fire.flame(x, y - 0.06, z, width, width * 1.5, randomBetween(0.12, 0.22), 0, 0.3, 0, 0.6);
  if (Math.random() >= (isHeavy ? 0.9 : 0.6)) return;
  fire.fx.add.spawn(
    x,
    y,
    z,
    randomBetween(-0.3, 0.3),
    randomBetween(0.3, 1),
    randomBetween(-0.3, 0.3),
    randomBetween(0.3, 0.6),
    randomBetween(0.05, 0.08),
    0.02,
    EMBER,
    EMBER_END,
    1,
  );
}

export function landFireArrow(fire, place, isHeavy) {
  const flames = isHeavy ? 7 : 4;
  for (let count = 0; count < flames; count++) {
    fire.flame(
      place.x + randomBetween(-0.25, 0.25),
      Math.max(0.02, place.y - 0.5),
      place.z + randomBetween(-0.25, 0.25),
      randomBetween(0.3, 0.5),
      randomBetween(0.5, 0.9),
      randomBetween(0.3, 0.55),
      randomBetween(-0.4, 0.4),
      randomBetween(0.4, 1),
      randomBetween(-0.4, 0.4),
      0.3,
    );
  }
  throwEmbers(fire.fx, place, isHeavy ? 16 : 9, { speed: 2.5, rise: 3 });
  lightUp(fire.fx, place, isHeavy ? 16 : 10);
}
