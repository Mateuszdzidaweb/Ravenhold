// The cold on the archer's bow: mist drawn into the arrow, the string frosting over, and the puff as it goes.
import { randomBetween } from '../random.js';
import { GLINT_END, MIST_END } from './cold-light.js';

const DRAWN_IN = 26;
const DRAWN_IN_START = [0.7, 0.86, 1, 0.2];
const DRAWN_IN_END = [0.9, 0.97, 1, 1];
const HEAD_FROM_HAND = 0.62; // metres
const STRING_RIME = [0.85, 0.95, 1, 0.95];
const HEAD_COLD = [0.85, 0.95, 1, 1];
const HEAD_COLD_END = [0.6, 0.82, 1, 0];
const PUFF_GLINT = [0.88, 0.96, 1, 1];
const PUFF_MIST = [0.85, 0.92, 0.96, 0.4];

// Mist from all round, reaching `place` within `seconds`.
export function drawInCold(fx, { x, y, z }, seconds) {
  for (let count = 0; count < DRAWN_IN; count++) {
    const angle = Math.random() * Math.PI * 2;
    const rise = randomBetween(-0.6, 0.9);
    const distance = randomBetween(0.4, 0.7);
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
      0.14,
      DRAWN_IN_START,
      DRAWN_IN_END,
    );
  }
}

// Rime glinting along the string, thicker as he draws, and the cold gathering at the arrow's head.
// `string`: { top, pull, bottom }, the two nocks and the point he pulls (stringPts in meshy-hero.js). `drawn`: 0 to 1.
// `aim`: flat, of length 1.
export function frostBowstring(fx, { top, pull, bottom }, drawn, aim) {
  const glints = 2 + Math.round(drawn * 3);
  for (let count = 0; count < glints; count++) {
    const along = Math.random();
    const nock = Math.random() < 0.5 ? top : bottom;
    fx.add.spawn(
      nock.x + (pull.x - nock.x) * along,
      nock.y + (pull.y - nock.y) * along,
      nock.z + (pull.z - nock.z) * along,
      randomBetween(-0.05, 0.05),
      randomBetween(-0.05, 0.08),
      randomBetween(-0.05, 0.05),
      randomBetween(0.12, 0.22),
      randomBetween(0.035, 0.06),
      0.02,
      STRING_RIME,
      GLINT_END,
    );
  }
  if (Math.random() < 0.8) chillArrowHead(fx, pull, drawn, aim);
}

function chillArrowHead(fx, pull, drawn, aim) {
  fx.add.spawn(
    pull.x + aim.x * HEAD_FROM_HAND,
    pull.y,
    pull.z + aim.z * HEAD_FROM_HAND,
    randomBetween(-0.1, 0.1),
    randomBetween(-0.05, 0.1),
    randomBetween(-0.1, 0.1),
    randomBetween(0.08, 0.14),
    0.07 + 0.05 * drawn,
    0.02,
    HEAD_COLD,
    HEAD_COLD_END,
  );
}

// Glints and mist thrown forward as the arrow leaves. `aim`: flat, of length 1.
export function puffFromBow(fx, place, aim, glints) {
  for (let count = 0; count < glints; count++) {
    throwGlint(fx, place, aim);
  }
  const puffs = Math.ceil(glints / 3);
  for (let count = 0; count < puffs; count++) {
    throwMist(fx, place, aim);
  }
}

function throwGlint(fx, { x, y, z }, aim) {
  const speed = randomBetween(2, 5.5);
  fx.add.spawn(
    x,
    y,
    z,
    aim.x * speed + randomBetween(-1, 1),
    randomBetween(-0.3, 0.9),
    aim.z * speed + randomBetween(-1, 1),
    randomBetween(0.15, 0.3),
    randomBetween(0.04, 0.08),
    0.02,
    PUFF_GLINT,
    GLINT_END,
    4,
  );
}

function throwMist(fx, { x, y, z }, aim) {
  fx.norm.spawn(
    x,
    y,
    z,
    aim.x * randomBetween(1, 2.5) + randomBetween(-0.4, 0.4),
    randomBetween(0, 0.4),
    aim.z * randomBetween(1, 2.5) + randomBetween(-0.4, 0.4),
    randomBetween(0.4, 0.7),
    randomBetween(0.18, 0.28),
    randomBetween(0.5, 0.8),
    PUFF_MIST,
    MIST_END,
    0,
    1.5,
  );
}
