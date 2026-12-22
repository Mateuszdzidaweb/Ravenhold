// The Hollow King, boss of the Hollow Deep: a slam where you stand, a charge across the chamber, and wolves called in
// as his life runs out. While he is at one of them he does nothing else.
import { dungeonOf } from '../../dungeon.js';
import { walkable } from '../../path.js';
import { spotAlong } from '../combat/lines.js';
import { dist, rnd } from '../maths.js';
import { hitArea, landBlow, roundSpot, windUp } from './blows.js';
import { callHelper, countCallsDue, findOpponent, findRoom, isRecovering, tickCast, turnTo } from './fighting.js';

// Times in seconds, distances in metres, speeds in metres a second; `power`: times his own damage.
const SLAM = { first: 3.5, every: [6.5, 8.5], reach: 5.5, radius: 3.4, warning: 1.1, power: 1.7, stuns: 0.8 };
const CHARGE = {
  first: 6,
  every: [8, 11],
  reach: [4.5, 17],
  shortest: 2,
  longest: 8.8,
  beyond: 2.5,
  warning: 0.7,
  duration: 0.8,
  speed: 11,
  radius: 1.9,
  power: 1.3,
  throws: 3,
};
const ARRIVED = 0.25;
const GROUND_STEP = 0.25;
const PACK = { count: 3, duration: 1.4, apart: 0.9, distance: 4 };

// Returns whether he acted this tick.
export function fightAsHollowKing(sim, king, dt) {
  const state = (king.bs ||= { slamCd: SLAM.first, chargeCd: CHARGE.first, called: 0, cast: null });
  const opponent = findOpponent(sim, king);
  state.slamCd -= dt;
  state.chargeCd -= dt;
  if (!opponent) {
    state.cast = null;
    return false;
  }
  if (state.cast) {
    if (state.cast.go) runCharge(sim, king, dt);
    else if (tickCast(king, dt)) finishWarning(sim, king);
    return true;
  }
  if (state.called < countCallsDue(king)) {
    callPack(sim, king);
    return true;
  }
  if (isRecovering(sim, king)) return false;
  return chooseMove(sim, king, opponent);
}

function chooseMove(sim, king, opponent) {
  const { bs: state } = king;
  const distance = dist(king, opponent);
  const [nearest, farthest] = CHARGE.reach;
  const canCharge = state.chargeCd <= 0 && distance > nearest && distance < farthest;
  if (state.slamCd <= 0 && distance < SLAM.reach && (!canCharge || Math.random() < 0.5)) {
    state.slamCd = rnd(...SLAM.every);
    windUp(sim, king, opponent, { move: 'slam', ...SLAM });
    return true;
  }
  return canCharge && startCharge(sim, king, opponent, distance);
}

function finishWarning(sim, king) {
  const { cast } = king.bs;
  if (cast.k === 'slam') {
    landBlow(sim, king, SLAM.power, player => sim.stun(player, SLAM.stuns, king));
  } else if (cast.k === 'charge') {
    cast.go = true;
    cast.t = CHARGE.duration;
  } else {
    king.bs.cast = null;
  }
}

// Not without the ground for it.
function startCharge(sim, king, opponent, distance) {
  const { bs: state, id } = king;
  turnTo(king, opponent);
  const [x, z] = findChargeEnd(sim.grids[king.zone], king, distance);
  state.chargeCd = rnd(...CHARGE.every);
  if (Math.hypot(x - king.x, z - king.z) < CHARGE.shortest) return false;
  state.cast = { k: 'charge', t: CHARGE.warning, tx: x, tz: z, go: false, hit: new Set() };
  sim.events.push({ e: 'charge', id, x, z, t: CHARGE.warning });
  return true;
}

// A little beyond the target, as far as the ground goes.
function findChargeEnd(grid, king, distance) {
  const limit = Math.min(CHARGE.longest, distance + CHARGE.beyond);
  let end = roundSpot(king.x, king.z);
  for (let step = GROUND_STEP; step < limit + GROUND_STEP; step += GROUND_STEP) {
    const reach = Math.min(step, limit);
    const next = roundSpot(king.x + Math.sin(king.rot) * reach, king.z + Math.cos(king.rot) * reach);
    if (!walkable(grid, ...next)) break;
    end = next;
  }
  return end;
}

// Whoever he runs into is hit once and thrown aside.
function runCharge(sim, king, dt) {
  const { cast } = king.bs;
  cast.t -= dt;
  king.path = [];
  king.state = 'run';
  const distance = Math.hypot(cast.tx - king.x, cast.tz - king.z);
  if (distance > ARRIVED) {
    const direction = { x: (cast.tx - king.x) / distance, z: (cast.tz - king.z) / distance };
    const hasStepped = stepAlong(sim, king, direction, Math.min(distance, CHARGE.speed * dt));
    if (!hasStepped) cast.t = 0;
  }
  const after = player => {
    sim.knockBack(player, king.x - Math.sin(king.rot), king.z - Math.cos(king.rot), CHARGE.throws);
  };
  const area = { x: king.x, z: king.z, r: CHARGE.radius };
  hitArea(sim, king, area, { power: CHARGE.power, alreadyHit: cast.hit, after });
  if (cast.t <= 0 || distance <= ARRIVED) king.bs.cast = null;
}

// Returns whether there was ground to step on.
function stepAlong(sim, king, direction, distance) {
  const { x, z } = spotAlong(king, direction, distance);
  if (!walkable(sim.grids[king.zone], x, z)) return false;
  king.x = x;
  king.z = z;
  return true;
}

function callPack(sim, king) {
  const { bs: state, id, rot, level, zone } = king;
  const kind = dungeonOf(zone)?.minion || 'cave_wolf';
  state.called++;
  for (let index = 0; index < PACK.count; index++) {
    const spot = findRoom(sim, king, rot + Math.PI + (index - 1) * PACK.apart, PACK.distance);
    if (spot) callHelper(sim, king, spot, { kind, level: Math.max(1, level - 2) });
  }
  state.cast = { k: 'roar', t: PACK.duration };
  sim.events.push({ e: 'summon', id });
}
