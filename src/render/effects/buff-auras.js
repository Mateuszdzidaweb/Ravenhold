// While a buff lasts: a slow swirl of its element around whoever has it.
import { THEME } from '../../theme.js';
import { randomBetween } from '../random.js';

const IS_DARK = THEME.id === 'dark';
const FULL_TURN = 6.28; // radians
const MOTES_PER_SECOND = 22;
const SWIRL_TIME = 260; // milliseconds for one radian

const MOTES = {
  fire: addEmber,
  lightning: addSpark,
  poison: addDrip,
  frost: addFrostMote,
  fury: addFuryEmber,
  quake: addGrit,
  bulwark: addSteelGlint,
};

// Called every frame. `place` must be the same object each time: the fire sigil is kept by it.
export function swirlBuffAura(fx, place, element, dt) {
  if (IS_DARK && element === 'fire') fx.fire.sigil(place, place, dt);
  if (IS_DARK && element === 'lightning') fx.light.aura(place, dt);
  if (Math.random() > dt * MOTES_PER_SECOND) return;
  const angle = performance.now() / SWIRL_TIME + randomBetween(0, FULL_TURN);
  const distance = randomBetween(0.45, 0.65);
  const x = place.x + Math.cos(angle) * distance;
  const z = place.z + Math.sin(angle) * distance;
  const y = randomBetween(0.2, 1.7);
  MOTES[element]?.(fx, { x, y, z, angle });
}

function addEmber(fx, { x, y, z, angle }) {
  fx.add.spawn(
    x,
    y,
    z,
    -Math.sin(angle) * 0.6,
    randomBetween(0.6, 1.4),
    Math.cos(angle) * 0.6,
    randomBetween(0.4, 0.7),
    randomBetween(0.1, 0.16),
    0.02,
    [1, 0.62, 0.22, 0.9],
    [0.9, 0.2, 0.02, 0],
  );
}

function addSpark(fx, { x, y, z, angle }) {
  fx.add.spawn(
    x,
    y,
    z,
    -Math.sin(angle) * 2,
    randomBetween(-0.5, 0.5),
    Math.cos(angle) * 2,
    randomBetween(0.12, 0.25),
    0.08,
    0.02,
    [0.9, 0.94, 1, 1],
    [0.5, 0.6, 1, 0],
  );
}

function addDrip(fx, { x, y, z }) {
  fx.norm.spawn(
    x,
    y,
    z,
    0,
    randomBetween(-0.4, -0.1),
    0,
    randomBetween(0.5, 0.8),
    randomBetween(0.07, 0.1),
    0.03,
    [0.6, 0.64, 0.22, 0.85],
    [0.4, 0.44, 0.12, 0],
    3,
  );
}

function addFrostMote(fx, { x, y, z, angle }) {
  fx.norm.spawn(
    x,
    y,
    z,
    -Math.sin(angle) * 0.4,
    randomBetween(-0.1, 0.2),
    Math.cos(angle) * 0.4,
    randomBetween(0.6, 1),
    randomBetween(0.06, 0.1),
    0.02,
    [0.88, 0.93, 0.96, 0.85],
    [0.8, 0.86, 0.9, 0],
  );
}

// the warrior's Fury buffs: embers climbing round him
function addFuryEmber(fx, { x, y, z, angle }) {
  fx.add.spawn(
    x,
    y,
    z,
    -Math.sin(angle) * 0.8,
    randomBetween(0.8, 1.6),
    Math.cos(angle) * 0.8,
    randomBetween(0.4, 0.7),
    randomBetween(0.08, 0.13),
    0.02,
    [1, 0.5, 0.2, 0.9],
    [0.9, 0.25, 0.05, 0],
  );
}

// Bedrock Roar: stone-gold grit lifting off the ground
function addGrit(fx, { x, z, angle }) {
  fx.norm.spawn(
    x,
    randomBetween(0.05, 0.4),
    z,
    -Math.sin(angle) * 0.3,
    randomBetween(0.5, 1.1),
    Math.cos(angle) * 0.3,
    randomBetween(0.7, 1.1),
    randomBetween(0.05, 0.09),
    0.02,
    [0.78, 0.6, 0.3, 0.9],
    [0.45, 0.36, 0.24, 0],
    -0.4,
  );
}

// the warrior's Bulwark buffs: pale steel glints drifting up
function addSteelGlint(fx, { x, y, z, angle }) {
  fx.add.spawn(
    x,
    y,
    z,
    -Math.sin(angle) * 0.4,
    randomBetween(0.1, 0.4),
    Math.cos(angle) * 0.4,
    randomBetween(0.5, 0.9),
    randomBetween(0.06, 0.1),
    0.02,
    [0.7, 0.82, 0.95, 0.8],
    [0.5, 0.65, 0.85, 0],
  );
}
