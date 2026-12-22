// The heavy blows of bosses and guardians: a red shape on the ground first, then everyone still in it is hit.
import { walkable } from '../../path.js';
import { rnd } from '../maths.js';
import { turnTo } from './fighting.js';

// A blow can come down in two places. It never does twice running, and does more often below half life.
const SPLIT = { chance: 0.45, chanceWhenHurt: 0.72, radius: 0.72, apart: 1.15 };
const ICY = new Set(['bridge_warden', 'frost_colossus']);

// To the centimetre: the client draws exactly what will be hit.
export const roundSpot = (x, z) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100];

// Shows where the blow will land, `warning` seconds from now. `move`: a 'nova' is round the creature itself, anything
// else where the target stands.
export function windUp(sim, creature, target, { move, radius, warning }) {
  turnTo(creature, target);
  const origin = move === 'nova' ? creature : target;
  const at = [roundSpot(origin.x, origin.z)];
  const second = isSplit(creature) ? findSecondSpot(sim, creature, target, { move, radius }) : null;
  if (second) at.push(second);
  const [x, z] = at[0];
  const area = { x, z, at, r: second ? radius * SPLIT.radius : radius, t: warning };
  creature.bs.cast = { k: move, ...area };
  sim.events.push({ e: 'tele', id: creature.id, move, ...area });
}

function isSplit(creature) {
  const { bs: state } = creature;
  const chance = creature.hp < creature.maxHp / 2 ? SPLIT.chanceWhenHurt : SPLIT.chance;
  const split = state.pattern === 'single' && Math.random() < chance;
  state.pattern = split ? 'split' : 'single';
  return split;
}

// A nova's is towards the target, another blow's to one side of it. None without room for it.
function findSecondSpot(sim, creature, target, { move, radius }) {
  const isNova = move === 'nova';
  const origin = isNova ? creature : target;
  const side = Math.random() < 0.5 ? -1 : 1;
  const angle = creature.rot + (isNova ? 0 : (side * Math.PI) / 2);
  const distance = isNova
    ? Math.min(radius, Math.hypot(target.x - creature.x, target.z - creature.z))
    : radius * SPLIT.apart;
  if (distance <= 1) return null;
  const spot = roundSpot(origin.x + Math.sin(angle) * distance, origin.z + Math.cos(angle) * distance);
  return walkable(sim.grids[creature.zone], ...spot) ? spot : null;
}

// The blow it was winding up lands. `power`: times its own damage; `after`: see hitArea.
export function landBlow(sim, creature, power, after) {
  const { cast } = creature.bs;
  const alreadyHit = new Set();
  for (const [x, z] of cast.at) {
    hitArea(sim, creature, { x, z, r: cast.r }, { power, alreadyHit, after });
    sim.events.push({ e: 'boom', x, z, el: cast.k, r: cast.r, ice: ICY.has(creature.kind) });
  }
  creature.bs.cast = null;
}

// Hits every player and escort in a circle.
//   alreadyHit   those a blow has caught: each is hit once, however many circles it has
//   after        called with whoever was hurt and the damage, unless they rolled
export function hitArea(sim, creature, { x, z, r }, { power, alreadyHit, after }) {
  const [least, most] = creature.def.dmg;
  for (const target of sim.targets) {
    if (target.zone !== creature.zone || target.hp <= 0 || alreadyHit?.has(target.id)) continue;
    if (Math.hypot(target.x - x, target.z - z) > r) continue;
    alreadyHit?.add(target.id);
    const hasRolled = !!target.roll;
    const damage = rnd(least, most) * creature.dmgMul * power;
    sim.damage(target, damage, creature);
    if (!hasRolled && target.hp > 0) after?.(target, damage);
  }
}
