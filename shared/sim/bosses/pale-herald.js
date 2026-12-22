// The Pale Herald, a guardian of the glacier: a slow frost nova round herself, and at half her life two Pale Cultists
// come to her call.
import { dist, rnd } from '../maths.js';
import { landBlow, windUp } from './blows.js';
import { callHelper, findOpponent, findRoom, isRecovering, tickCast } from './fighting.js';

// Times in seconds, distances in metres; `power`: times her own damage; `slow`: the share of speed lost, and for how
// long.
const NOVA = { first: 4, every: [9, 12], reach: 7, radius: 6, warning: 2, power: 1.3, slow: [0.6, 3] };
const CALL = { below: 0.5, duration: 1, aside: 1.4, distance: 3 };

export function fightAsHerald(sim, herald, dt) {
  const state = (herald.bs ||= { novaCd: NOVA.first, called: false, cast: null });
  const opponent = findOpponent(sim, herald);
  state.novaCd -= dt;
  if (!opponent) {
    state.cast = null;
    return false;
  }
  if (state.cast) {
    if (tickCast(herald, dt)) finishCast(sim, herald);
    return true;
  }
  if (!state.called && herald.hp < herald.maxHp * CALL.below) {
    callCultists(sim, herald);
    return true;
  }
  if (isRecovering(sim, herald) || state.novaCd > 0 || dist(herald, opponent) >= NOVA.reach) return false;
  state.novaCd = rnd(...NOVA.every);
  windUp(sim, herald, opponent, { move: 'nova', ...NOVA });
  return true;
}

function finishCast(sim, herald) {
  if (herald.bs.cast.k === 'nova') landBlow(sim, herald, NOVA.power, player => sim.chill(player, ...NOVA.slow));
  else herald.bs.cast = null;
}

// One on each side of her, or where she stands if there is no room.
function callCultists(sim, herald) {
  const { bs: state, rot } = herald;
  state.called = true;
  for (const side of [-1, 1]) {
    const spot = findRoom(sim, herald, rot + side * CALL.aside, CALL.distance) || herald;
    callHelper(sim, herald, spot, { kind: 'pale_cultist', level: Math.max(1, herald.level - 1) });
  }
  state.cast = { k: 'roar', t: CALL.duration };
  sim.events.push({ e: 'summon', id: herald.id });
}
