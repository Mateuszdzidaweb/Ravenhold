// What the fights with a script of their own share. What such a creature remembers of its fight is in `bs`, and what it
// is busy with in `bs.cast`.
import { walkable } from '../../path.js';
import { directionOf, spotAlong } from '../combat/lines.js';

// Seconds after a swing before it does anything special.
const RECOVERY = 0.8;
const RECOVERY_AFTER_TWO = 1.3;

export function findOpponent(sim, creature) {
  const target = sim.ents.get(creature.aggro);
  return target && target.hp > 0 && target.zone === creature.zone ? target : null;
}

// It stands still until what it is casting is done. Returns whether that is now.
export function tickCast(creature, dt) {
  const { cast } = creature.bs;
  cast.t -= dt;
  creature.path = [];
  creature.state = 'fight';
  return cast.t <= 0;
}

export function isRecovering(sim, creature, recovery = RECOVERY) {
  const swungAt = creature.swungAt ?? -Infinity;
  return sim.time - swungAt < (creature.lastDouble ? RECOVERY_AFTER_TWO : recovery);
}

export function turnTo(creature, target) {
  creature.rot = Math.atan2(target.x - creature.x, target.z - creature.z);
}

// How many times it should have called for help by now: at two thirds and at one third of its life.
export function countCallsDue({ hp, maxHp }) {
  if (hp < maxHp * 0.34) return 2;
  return hp < maxHp * 0.67 ? 1 : 0;
}

// A spot beside it, or null if there is no ground to stand on there.
export function findRoom(sim, creature, angle, distance) {
  const spot = spotAlong(creature, directionOf(angle), distance);
  return walkable(sim.grids[creature.zone], spot.x, spot.z) ? spot : null;
}

// Another creature comes and joins the fight. Helpers don't count towards clearing a dungeon.
export function callHelper(sim, creature, { x, z }, { kind, level, pack = `call~${creature.dg}` }) {
  const helper = sim.spawnEnemy({ kind, x, z, lvl: [level, level], pack }, creature.zone, creature.dg);
  helper.minion = true;
  helper.aggro = creature.aggro;
  sim.events.push({ e: 'aggro', id: helper.id });
  return helper;
}
