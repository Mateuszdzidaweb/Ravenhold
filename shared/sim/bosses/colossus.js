// The Glacial Colossus, the glacier's boss. He slams the ground where you stand and icicles fall round you; the rest
// comes with his three phases, by the life he has left (PHASES):
//   2   ice armour, until he comes within reach of a burning brazier; it forms again later
//   3   whiteouts (you see only round yourself) with Shard Golems out of them, and faster swings
// In a fight that lasts too long he rages.
import { dungeonOf } from '../../dungeon.js';
import { dist, rnd, spotOf } from '../maths.js';
import { hitArea, landBlow, roundSpot, windUp } from './blows.js';
import { callHelper, findOpponent, findRoom, isRecovering, tickCast } from './fighting.js';

const PHASES = { second: 0.6, third: 0.3 }; // shares of his life
// Times in seconds, distances in metres; `power`: times his own damage.
const SLAM = { first: 4, every: [6.5, 8.5], reach: 5.5, radius: 3.4, warning: 1.1, power: 1.7, freezes: 1 };
const ICICLES = { first: 3, every: [6, 8], everyLater: [9, 12], count: [3, 5], radius: 1.7, warning: 1.2, power: 1.1 };
const ICICLES_APART = 2.12; // times their radius
export const ICE_ARMOUR = { absorbs: 0.7, meltsWithin: 2.6, backAfter: 20 }; // absorbs: a share of the damage
const WHITEOUT = { every: 25, duration: 8, golems: 3, mostGolems: 6, distance: 5 };
export const RAGE_AFTER = 420;
const RAGE_POWER = 2.5; // times his own damage
const FAST_SWINGS = 0.7; // times the wait between two

// Returns whether he acted this tick.
export function fightAsColossus(sim, colossus, dt) {
  const state = (colossus.bs ||= startFight());
  // Those already falling land whatever else happens.
  landIcicles(sim, colossus, dt);
  const opponent = findOpponent(sim, colossus);
  if (!opponent) {
    calmDown(colossus);
    return false;
  }
  state.fightT += dt;
  state.slamCd -= dt;
  state.iceCd -= dt;
  if (!state.raged && state.fightT >= RAGE_AFTER) rage(sim, colossus);
  const phase = getPhase(colossus);
  if (phase > state.phase) enterPhase(sim, colossus, phase);
  if (phase === 2) tickArmour(sim, colossus, dt);
  if (phase === 3) tickWhiteout(sim, colossus, dt);
  if (state.cast) {
    if (tickCast(colossus, dt)) {
      landBlow(sim, colossus, SLAM.power, player => sim.freeze(player, SLAM.freezes, colossus));
    }
    return true;
  }
  if (state.iceCd <= 0) dropIcicles(sim, colossus, opponent, phase); // he doesn't stop for it
  if (isRecovering(sim, colossus) || state.slamCd > 0 || dist(colossus, opponent) >= SLAM.reach) return false;
  state.slamCd = rnd(...SLAM.every);
  windUp(sim, colossus, opponent, { move: 'slam', ...SLAM });
  return true;
}

const startFight = () => ({
  slamCd: SLAM.first,
  iceCd: ICICLES.first,
  ice: [],
  armourT: 0,
  whiteCd: 0,
  phase: 1,
  fightT: 0,
  cast: null,
  raged: false,
});

// Everyone fell or left: the time until he rages starts again.
function calmDown(colossus) {
  const { bs: state } = colossus;
  state.cast = null;
  state.fightT = 0;
  if (!state.raged) return;
  state.raged = false;
  colossus.dmgMul /= RAGE_POWER;
}

function rage(sim, colossus) {
  colossus.bs.raged = true;
  colossus.dmgMul *= RAGE_POWER;
  sim.events.push({ e: 'enrage', id: colossus.id });
}

function getPhase({ hp, maxHp }) {
  if (hp > maxHp * PHASES.second) return 1;
  return hp > maxHp * PHASES.third ? 2 : 3;
}

function enterPhase(sim, colossus, phase) {
  colossus.bs.phase = phase;
  sim.events.push({ e: 'phase', id: colossus.id, n: phase });
  if (phase === 2) {
    putArmourOn(sim, colossus);
  } else if (phase === 3) {
    colossus.armour = false;
    colossus.atkMul = FAST_SWINGS;
    colossus.bs.whiteCd = 0;
  }
}

function putArmourOn(sim, colossus) {
  colossus.armour = true;
  sim.events.push({ e: 'armour', id: colossus.id, on: 1 });
}

function tickArmour(sim, colossus, dt) {
  const { bs: state } = colossus;
  if (colossus.armour) {
    const braziers = dungeonOf(colossus.zone)?.hallBraziers || [];
    if (!braziers.some(brazier => dist(brazier, colossus) <= ICE_ARMOUR.meltsWithin)) return;
    colossus.armour = false;
    state.armourT = ICE_ARMOUR.backAfter;
    sim.events.push({ e: 'armour', id: colossus.id, on: 0, ...spotOf(colossus) });
    return;
  }
  state.armourT -= dt;
  if (state.armourT <= 0) putArmourOn(sim, colossus);
}

function tickWhiteout(sim, colossus, dt) {
  const { bs: state, dg: copyId } = colossus;
  state.whiteCd -= dt;
  if (state.whiteCd > 0) return;
  state.whiteCd = WHITEOUT.every;
  sim.events.push({ e: 'whiteout', id: copyId && sim.dungeons.get(copyId)?.owner, t: WHITEOUT.duration });
  const room = WHITEOUT.mostGolems - countGolems(sim, copyId);
  for (let count = 0; count < Math.min(WHITEOUT.golems, room); count++) {
    const spot = findRoom(sim, colossus, Math.random() * Math.PI * 2, WHITEOUT.distance);
    if (spot) callHelper(sim, colossus, spot, { kind: 'shard_golem', level: Math.max(1, colossus.level - 2) });
  }
}

function countGolems(sim, copyId) {
  let count = 0;
  for (const { minion, dg, hp, kind } of sim.ents.values()) {
    if (minion && dg === copyId && hp > 0 && kind === 'shard_golem') count++;
  }
  return count;
}

function dropIcicles(sim, colossus, opponent, phase) {
  const { radius, warning, every, everyLater } = ICICLES;
  const { bs: state } = colossus;
  state.iceCd = rnd(...(phase === 1 ? every : everyLater));
  const spots = aimIcicles(colossus, opponent, radius);
  for (const [x, z] of spots) {
    state.ice.push({ x, z, t: warning });
  }
  sim.events.push({ e: 'icicles', id: colossus.id, pts: spots, r: radius, t: warning });
}

// One where the target stands, and the others in a ring round it or in a line through it, never two lines running.
export function aimIcicles(colossus, target, radius) {
  const [fewest, most] = ICICLES.count;
  const count = fewest + Math.floor(Math.random() * (most - fewest + 1));
  const spots = [roundSpot(target.x, target.z)];
  const start = Math.atan2(target.x - colossus.x, target.z - colossus.z) + Math.random() * Math.PI;
  const isLine = !colossus.bs.line && Math.random() < 0.4;
  colossus.bs.line = isLine;
  for (let index = 1; index < count; index++) {
    const angle = start + (isLine ? index * Math.PI : (index * Math.PI * 2) / (count - 1));
    const distance = radius * ICICLES_APART * (isLine ? Math.ceil(index / 2) : 1);
    spots.push(roundSpot(target.x + Math.sin(angle) * distance, target.z + Math.cos(angle) * distance));
  }
  return spots;
}

function landIcicles(sim, colossus, dt) {
  const { ice: icicles } = colossus.bs;
  for (let index = icicles.length - 1; index >= 0; index--) {
    const icicle = icicles[index];
    icicle.t -= dt;
    if (icicle.t > 0) continue;
    icicles.splice(index, 1);
    hitArea(sim, colossus, { x: icicle.x, z: icicle.z, r: ICICLES.radius }, { power: ICICLES.power });
  }
}
