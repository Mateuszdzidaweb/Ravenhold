// The statuses a body wears, drawn every frame for as long as they last.
import { THEME } from '../../theme.js';
import { randomBetween } from '../random.js';

const IS_DARK = THEME.id === 'dark';
const HALF_WIDTH = 0.55; // metres, of a body whose size isn't given
const HEIGHT = 1.8; // metres, of the same

// The flags the server sends (shared/sim/snapshots.js), in the order they are drawn.
const STATUSES = [
  { flag: 1, draw: IS_DARK ? burn : burnPlainly },
  { flag: 2, draw: dripPoison },
  { flag: 16, draw: IS_DARK ? turnRune : circleMark },
  { flag: 1024, draw: circleQuarry },
  { flag: 32, draw: IS_DARK ? crackleWithShock : null },
  { flag: 512, draw: IS_DARK ? cageInArcs : sparkWithCharge },
  { flag: 4, draw: shedFrost },
  { flag: 128, draw: circleStars },
  { flag: 256, draw: shedArmourChips },
];

// `flags`: the statuses it has, added together
// `body`: its [label height, half-width, height] in metres, if known (BODY in src/main.js)
export function drawStatuses(fx, place, flags, { dt, body, shockStacks = 1 }) {
  const frame = { dt, body, shockStacks };
  for (const { flag, draw } of STATUSES) {
    if (flags & flag) draw?.(fx, place, frame);
  }
}

// Whether something that comes `rate` times a second does so in this frame.
function happens(rate, dt) {
  return Math.random() < rate * dt;
}

function burn(fx, place, { dt, body }) {
  fx.fire.body(place, body?.[1] ?? HALF_WIDTH, body?.[2] ?? HEIGHT, dt);
}

function burnPlainly(fx, place, { dt }) {
  if (happens(26, dt)) addFlame(fx, place);
  if (happens(5, dt)) addSmoke(fx, place);
}

function dripPoison(fx, place, { dt }) {
  if (happens(9, dt)) addPoisonDrip(fx, place);
}

// Hunter's Mark: the rune over it, and arcs crawling over it.
function turnRune(fx, place, { dt, body }) {
  fx.light.markTick(place, body, dt);
}

function circleMark(fx, place, { dt }) {
  if (!happens(14, dt)) return;
  const angle = performance.now() / 300 + Math.random() * 0.4;
  addMarkMote(fx, place, angle);
}

// The party's quarry: four motes circling over its head.
function circleQuarry(fx, place, { dt, body }) {
  if (!happens(12, dt)) return;
  const quarter = Math.floor(Math.random() * 4);
  const angle = performance.now() / 260 + quarter * 1.571;
  addQuarryMote(fx, { x: place.x, y: (body?.[2] ?? HEIGHT) + 0.45, z: place.z, angle });
}

function crackleWithShock(fx, place, { dt, body, shockStacks }) {
  fx.light.shockTick(place, body, dt, shockStacks);
}

// A charged Shock: arcs all round it until its next hit.
function cageInArcs(fx, place, { dt, body }) {
  fx.light.chargedTick(place, body, dt);
}

function sparkWithCharge(fx, place, { dt }) {
  if (happens(16, dt)) addChargeSpark(fx, place);
}

function shedFrost(fx, place, { dt }) {
  if (happens(10, dt)) addFrostMote(fx, place);
}

// Stunned: stars round the head.
function circleStars(fx, place, { dt, body }) {
  if (!happens(18, dt)) return;
  const angle = performance.now() / 220 + Math.random() * 0.3;
  addStar(fx, { x: place.x, y: (body?.[2] ?? HEIGHT) + 0.15, z: place.z, angle });
}

// Armour cracked by a Sunder gem.
function shedArmourChips(fx, place, { dt }) {
  if (happens(3, dt)) addArmourChip(fx, place);
}

function addFlame(fx, { x, z }) {
  fx.add.spawn(
    x + randomBetween(-0.25, 0.25),
    randomBetween(0.4, 1.6),
    z + randomBetween(-0.25, 0.25),
    randomBetween(-0.2, 0.2),
    randomBetween(0.8, 1.8),
    randomBetween(-0.2, 0.2),
    randomBetween(0.35, 0.7),
    randomBetween(0.18, 0.3),
    0.04,
    [1, 0.6, 0.2, 0.85],
    [0.8, 0.12, 0.02, 0],
  );
}

function addSmoke(fx, { x, z }) {
  fx.norm.spawn(
    x,
    1.7,
    z,
    randomBetween(-0.1, 0.1),
    randomBetween(0.5, 0.9),
    randomBetween(-0.1, 0.1),
    randomBetween(1, 1.8),
    0.25,
    0.7,
    [0.2, 0.18, 0.16, 0.35],
    [0.3, 0.3, 0.3, 0],
    -0.05,
    0.5,
  );
}

function addPoisonDrip(fx, { x, z }) {
  fx.norm.spawn(
    x + randomBetween(-0.25, 0.25),
    randomBetween(0.6, 1.5),
    z + randomBetween(-0.25, 0.25),
    randomBetween(-0.1, 0.1),
    randomBetween(-0.4, 0),
    randomBetween(-0.1, 0.1),
    randomBetween(0.5, 0.9),
    randomBetween(0.07, 0.12),
    0.03,
    [0.6, 0.64, 0.22, 0.85],
    [0.42, 0.46, 0.14, 0],
    5,
  );
}

function addMarkMote(fx, { x, z }, angle) {
  fx.add.spawn(
    x + Math.cos(angle) * 0.45,
    2.25,
    z + Math.sin(angle) * 0.45,
    0,
    0.1,
    0,
    randomBetween(0.3, 0.5),
    0.12,
    0.04,
    [0.75, 0.82, 1, 1],
    [0.5, 0.6, 1, 0],
  );
}

function addQuarryMote(fx, { x, y, z, angle }) {
  fx.add.spawn(
    x + Math.cos(angle) * 0.5,
    y,
    z + Math.sin(angle) * 0.5,
    0,
    0,
    0,
    0.35,
    0.1,
    0.03,
    [1, 0.5, 0.18, 1],
    [0.9, 0.2, 0.08, 0],
  );
}

function addChargeSpark(fx, { x, z }) {
  fx.add.spawn(
    x + randomBetween(-0.3, 0.3),
    randomBetween(0.3, 1.7),
    z + randomBetween(-0.3, 0.3),
    randomBetween(-0.5, 0.5),
    randomBetween(0.2, 1),
    randomBetween(-0.5, 0.5),
    randomBetween(0.12, 0.25),
    0.08,
    0.02,
    [0.85, 0.92, 1, 1],
    [0.5, 0.6, 1, 0],
    4,
  );
}

function addFrostMote(fx, { x, z }) {
  fx.norm.spawn(
    x + randomBetween(-0.35, 0.35),
    randomBetween(0.2, 1.7),
    z + randomBetween(-0.35, 0.35),
    randomBetween(-0.1, 0.1),
    randomBetween(-0.15, 0.1),
    randomBetween(-0.1, 0.1),
    randomBetween(0.7, 1.2),
    randomBetween(0.05, 0.09),
    0.02,
    [0.84, 0.9, 0.93, 0.8],
    [0.8, 0.86, 0.9, 0],
  );
}

function addStar(fx, { x, y, z, angle }) {
  fx.add.spawn(
    x + Math.cos(angle) * 0.38,
    y,
    z + Math.sin(angle) * 0.38,
    0,
    0.15,
    0,
    randomBetween(0.25, 0.4),
    0.11,
    0.03,
    [1, 0.9, 0.5, 1],
    [1, 0.75, 0.3, 0],
  );
}

function addArmourChip(fx, { x, z }) {
  fx.norm.spawn(
    x + randomBetween(-0.25, 0.25),
    randomBetween(0.6, 1.4),
    z + randomBetween(-0.25, 0.25),
    randomBetween(-0.3, 0.3),
    randomBetween(0.1, 0.5),
    randomBetween(-0.3, 0.3),
    randomBetween(0.5, 0.8),
    randomBetween(0.04, 0.07),
    0.02,
    [0.6, 0.58, 0.55, 0.9],
    [0.4, 0.38, 0.36, 0],
    6,
  );
}
