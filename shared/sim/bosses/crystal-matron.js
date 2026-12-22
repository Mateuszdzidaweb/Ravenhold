// The Crystal Matron, a guardian of the glacier: shielded while any of her pillars stands (they have a life of their
// own), and every few seconds crystal bursts out round her.
import { growPillar } from '../dungeons/guardians.js';
import { dist, rnd } from '../maths.js';
import { landBlow, windUp } from './blows.js';
import { findOpponent, isRecovering, tickCast } from './fighting.js';

export const MATRON_SHIELD = 0.85; // the share of damage she is spared
const PILLAR_REGROW = 30; // seconds, while she fights
// Times in seconds, distances in metres; `power`: times her own damage.
const BURST = { first: 5, every: [7, 9], reach: 4, radius: 3.6, warning: 1.3, power: 1.4 };

export function fightAsMatron(sim, matron, dt) {
  const state = (matron.bs ||= { regrowT: PILLAR_REGROW, burstCd: BURST.first, cast: null });
  matron.shield = (matron.pillars || []).some(id => isStanding(sim, id));
  const opponent = findOpponent(sim, matron);
  if (!opponent) {
    state.cast = null;
    return false;
  }
  state.burstCd -= dt;
  state.regrowT -= dt;
  if (state.regrowT <= 0) {
    state.regrowT = PILLAR_REGROW;
    regrowPillar(sim, matron);
  }
  if (state.cast) {
    if (tickCast(matron, dt)) landBlow(sim, matron, BURST.power);
    return true;
  }
  if (isRecovering(sim, matron) || state.burstCd > 0 || dist(matron, opponent) >= BURST.reach) return false;
  state.burstCd = rnd(...BURST.every);
  windUp(sim, matron, opponent, { move: 'nova', ...BURST });
  return true;
}

const isStanding = (sim, id) => sim.ents.get(id)?.hp > 0;

function regrowPillar(sim, matron) {
  const index = matron.pillars.findIndex(id => !isStanding(sim, id));
  if (index < 0) return;
  const spot = matron.pillarSpots[index];
  matron.pillars[index] = growPillar(sim, matron, spot);
  matron.shield = true;
  sim.events.push({ e: 'regrow', id: matron.id, x: spot.x, z: spot.z });
}
