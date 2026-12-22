// The Candlewarden, a boss on the main map, at the ruined shrine: a sweep of the scythe all round it, candles lit under
// you and to either side that burst a moment later, and Hollow Wraiths called as its life runs out. Between them it
// fights with its scythe.
import { walkable } from '../../path.js';
import { dist, rnd, spotOf } from '../maths.js';
import { hitArea, roundSpot } from './blows.js';
import { callHelper, countCallsDue, findOpponent, findRoom, isRecovering, tickCast, turnTo } from './fighting.js';

// Times in seconds, distances in metres; `power`: times its own damage.
const SWEEP = { first: 4, every: [7, 9], radius: 4.5, warning: 1.2, power: 1.8 };
const CANDLES = { first: 2.5, every: [6, 8], reach: 14, radius: 2.2, warning: 1.3, power: 1.2, spread: 3.2 };
const BURN = { share: 0.6, duration: 3 }; // share: of the hit, again
const WRAITHS = { count: 3, duration: 1.2, apart: 1.1, distance: 3.5 };
const RECOVERY = 0.9;
// The angles, from the way it faces, at which the candles beside you stand.
const CANDLE_ANGLES = [Math.PI / 2, Math.PI / 3, (2 * Math.PI) / 3];

// Returns whether it acted this tick.
export function fightAsCandlewarden(sim, warden, dt) {
  const state = (warden.bs ||= { sweepCd: SWEEP.first, flameCd: CANDLES.first, called: 0, cast: null });
  const opponent = findOpponent(sim, warden);
  state.sweepCd -= dt;
  state.flameCd -= dt;
  if (!opponent) {
    state.cast = null;
    if (warden.hp >= warden.maxHp) state.called = 0;
    return false;
  }
  if (state.cast) {
    if (tickCast(warden, dt)) finishCast(sim, warden);
    return true;
  }
  if (state.called < countCallsDue(warden)) {
    callWraiths(sim, warden);
    return true;
  }
  if (isRecovering(sim, warden, RECOVERY)) return false;
  const distance = dist(warden, opponent);
  if (state.sweepCd <= 0 && distance < SWEEP.radius) {
    startSweep(sim, warden, opponent);
    return true;
  }
  if (state.flameCd <= 0 && distance < CANDLES.reach) {
    lightCandles(sim, warden, opponent);
    return true;
  }
  return false;
}

function finishCast(sim, warden) {
  const { k: move, at, r, power } = warden.bs.cast;
  const alreadyHit = new Set();
  const after = (player, damage) => {
    if (move === 'flames') sim.ignite(player, warden, damage * BURN.share, BURN.duration);
  };
  for (const [x, z] of at) {
    hitArea(sim, warden, { x, z, r }, { power, alreadyHit, after });
    sim.events.push({ e: 'boom', x, z, el: 'void', r });
  }
  warden.bs.cast = null;
}

// They rise behind it, and are gone again if nobody fights them.
function callWraiths(sim, warden) {
  const { bs: state, id, rot, level } = warden;
  state.called++;
  for (let index = 0; index < WRAITHS.count; index++) {
    const spot = findRoom(sim, warden, rot + Math.PI + (index - 1) * WRAITHS.apart, WRAITHS.distance);
    if (!spot) continue;
    const helper = { kind: 'wraith', level: Math.max(1, level - 2), pack: `candle~${id}` };
    callHelper(sim, warden, spot, helper).temp = true;
  }
  state.cast = { k: 'call', t: WRAITHS.duration, at: [], r: 0 };
  sim.events.push({ e: 'summon', id, w: 1 });
}

function startSweep(sim, warden, opponent) {
  const { every, radius, warning, power } = SWEEP;
  const { bs: state, id, x, z } = warden;
  state.sweepCd = rnd(...every);
  state.cast = { k: 'sweep', t: warning, at: [[x, z]], r: radius, power };
  turnTo(warden, opponent);
  sim.events.push({ e: 'tele', id, ...spotOf(warden), r: radius, t: warning, v: 1, move: 'sweep' });
}

function lightCandles(sim, warden, opponent) {
  const { every, radius, warning, power } = CANDLES;
  const { bs: state, id } = warden;
  state.flameCd = rnd(...every);
  const at = placeCandles(sim.grids[warden.zone], warden, opponent);
  state.cast = { k: 'flames', t: warning, at, r: radius, power };
  turnTo(warden, opponent);
  sim.events.push({ e: 'candles', id, at, r: radius, t: warning });
}

// One under the target and one to each side, at another angle than the last time.
function placeCandles(grid, warden, target) {
  const { bs: state } = warden;
  const spots = [roundSpot(target.x, target.z)];
  const direction = Math.atan2(target.x - warden.x, target.z - warden.z);
  const next = (state.flamePattern ?? -1) + 1 + Math.floor(Math.random() * 2);
  state.flamePattern = next % CANDLE_ANGLES.length;
  for (const side of [-1, 1]) {
    const angle = direction + side * CANDLE_ANGLES[state.flamePattern];
    const { spread } = CANDLES;
    const spot = roundSpot(target.x + Math.sin(angle) * spread, target.z + Math.cos(angle) * spread);
    if (walkable(grid, ...spot)) spots.push(spot);
  }
  return spots;
}
