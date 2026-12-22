// Places that give off particles by themselves: fires, chimneys, falling snow, the dust and lights in the air.
// An emitter is { type, zone, pos, rate, ... }: rate is particles a second, and each type below says what else it
// reads.
import { randomBetween } from '../random.js';

const FULL_TURN = 6.28; // radians
const SPARK_CHANCE = 0.15; // for each lick of flame
const GOLD_WISP_CHANCE = 0.7;

const FIRE = { start: [1, 0.62, 0.22, 0.9], end: [0.9, 0.15, 0.02, 0] };
const GREEN_FIRE = { start: [0.35, 1, 0.5, 0.9], end: [0.05, 0.5, 0.25, 0] };
const EMBER = { start: [1, 0.7, 0.3, 1], end: [1, 0.2, 0, 0] };
const GOLD_WISP = { start: [1, 0.8, 0.45, 0.9], end: [1, 0.8, 0.45, 0] };
const BLUE_WISP = { start: [0.55, 0.85, 1, 0.9], end: [0.55, 0.85, 1, 0] };

const EMIT = {
  fire: emitFire,
  ember: emitEmber,
  wisps: emitWisp,
  motes: emitMote,
  snow: emitSnowflake,
  gust: emitGust,
  mist: emitMist,
  smoke: emitSmoke,
};

export class Emitters {
  // glowing: the pool for light (flames, embers); solid: the one for what light falls on (snow, smoke)
  constructor(glowing, solid) {
    this.glowing = glowing;
    this.solid = solid;
    this.list = [];
    this.owed = new Map(); // by emitter: the part of a particle left over from the last frame
  }

  // Only those in the zone you're in.
  update(dt, zone) {
    for (const emitter of this.list) {
      if (emitter.zone !== zone || !emitter.rate) continue;
      let owed = (this.owed.get(emitter) || 0) + dt * emitter.rate;
      while (owed >= 1) {
        owed -= 1;
        EMIT[emitter.type]?.(this, emitter);
      }
      this.owed.set(emitter, owed);
    }
  }
}

// Reads scale and color ('green').
function emitFire({ glowing }, { pos, scale = 1, color }) {
  const angle = Math.random() * FULL_TURN;
  const distance = Math.random() * 0.3 * scale;
  const { start, end } = color === 'green' ? GREEN_FIRE : FIRE;
  glowing.spawn(
    pos.x + Math.cos(angle) * distance,
    pos.y,
    pos.z + Math.sin(angle) * distance,
    randomBetween(-0.1, 0.1),
    randomBetween(1, 2) * scale,
    randomBetween(-0.1, 0.1),
    randomBetween(0.35, 0.8),
    randomBetween(0.45, 0.75) * scale,
    0.08,
    start,
    end,
  );
  if (Math.random() < SPARK_CHANCE) emitSpark(glowing, pos);
}

function emitSpark(glowing, { x, y, z }) {
  glowing.spawn(
    x,
    y + 0.2,
    z,
    randomBetween(-0.4, 0.4),
    randomBetween(1.5, 3),
    randomBetween(-0.4, 0.4),
    randomBetween(0.8, 1.6),
    0.07,
    0.02,
    [1, 0.8, 0.4, 1],
    [1, 0.3, 0, 0],
    -0.2,
  );
}

// Reads r (metres round it) and col ([red, green, blue], for a Legendary bow's).
function emitEmber({ glowing }, { pos, r = 0.4, col }) {
  const { start, end } = col ? emberColors(col) : EMBER;
  glowing.spawn(
    pos.x + randomBetween(-r, r),
    pos.y,
    pos.z + randomBetween(-r * 0.75, r * 0.75),
    randomBetween(-0.3, 0.3),
    randomBetween(0.8, 2),
    randomBetween(-0.3, 0.3),
    randomBetween(0.6, 1.4),
    0.08,
    0.02,
    start,
    end,
  );
}

function emberColors([red, green, blue]) {
  return { start: [red, green, blue, 1], end: [red * 0.8, green * 0.5, blue * 0.5, 0] };
}

// Drifting will-o'-wisps: soft glowing lights.
function emitWisp({ glowing }, { pos }) {
  const { start, end } = Math.random() < GOLD_WISP_CHANCE ? GOLD_WISP : BLUE_WISP;
  glowing.spawn(
    pos.x + randomBetween(-14, 14),
    randomBetween(0.4, 3.5),
    pos.z + randomBetween(-14, 14),
    randomBetween(-0.3, 0.3),
    randomBetween(-0.05, 0.25),
    randomBetween(-0.3, 0.3),
    randomBetween(3, 6),
    randomBetween(0.08, 0.16),
    0.02,
    start,
    end,
  );
}

// Sunlit dust. Reads r (metres round it).
function emitMote({ glowing }, { pos, r = 12 }) {
  glowing.spawn(
    pos.x + randomBetween(-r, r),
    randomBetween(0.3, 4),
    pos.z + randomBetween(-r, r),
    randomBetween(-0.15, 0.15),
    randomBetween(-0.05, 0.1),
    randomBetween(-0.15, 0.15),
    randomBetween(4, 8),
    0.05,
    0.05,
    [1, 0.92, 0.75, 0.55],
    [1, 0.9, 0.7, 0],
  );
}

// Reads r (metres round it).
function emitSnowflake({ solid }, { pos, r = 14 }) {
  solid.spawn(
    pos.x + randomBetween(-r, r),
    randomBetween(5, 9),
    pos.z + randomBetween(-r, r),
    randomBetween(-0.9, -0.3),
    randomBetween(-1.6, -1),
    randomBetween(-0.3, 0.3),
    randomBetween(4, 6.5),
    randomBetween(0.05, 0.11),
    0.05,
    [1, 1, 1, 0.95],
    [0.92, 0.96, 1, 0],
  );
}

// Snow the wind blows low along the ground. Reads r (metres round it).
function emitGust({ solid }, { pos, r = 14 }) {
  solid.spawn(
    pos.x + randomBetween(-r, r),
    randomBetween(0.05, 0.6),
    pos.z + randomBetween(-r, r),
    randomBetween(-6.5, -3.5),
    randomBetween(0, 0.35),
    randomBetween(-1.4, -0.4),
    randomBetween(0.7, 1.3),
    randomBetween(0.05, 0.09),
    randomBetween(0.2, 0.4),
    [0.94, 0.97, 1, 0.5],
    [0.9, 0.95, 1, 0],
  );
}

// Cold mist rolling off ice.
function emitMist({ solid }, { pos }) {
  solid.spawn(
    pos.x + randomBetween(-1.5, 1.5),
    pos.y,
    pos.z + randomBetween(-1.5, 1.5),
    randomBetween(-0.6, -0.1),
    randomBetween(0.05, 0.25),
    randomBetween(-0.3, 0.3),
    randomBetween(3, 5),
    randomBetween(1, 1.8),
    randomBetween(2, 3),
    [0.9, 0.96, 1, 0.22],
    [0.9, 0.96, 1, 0],
    0,
    0.4,
  );
}

function emitSmoke({ solid }, { pos }) {
  solid.spawn(
    pos.x + randomBetween(-0.1, 0.1),
    pos.y,
    pos.z + randomBetween(-0.1, 0.1),
    randomBetween(0.1, 0.4),
    randomBetween(0.5, 0.9),
    randomBetween(-0.2, 0.1),
    randomBetween(3, 5.5),
    randomBetween(0.4, 0.6),
    randomBetween(2.2, 3.2),
    [0.42, 0.4, 0.38, 0.32],
    [0.6, 0.6, 0.6, 0],
    -0.02,
    0.2,
  );
}
