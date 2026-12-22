// A creature stepping round whoever it fights, so that it doesn't stand still between two blows.
import { lineOfSight } from '../path.js';
import { dist } from './maths.js';

const DEFAULT_REACH = 1.6; // metres
const WIDEST_TURN = 0.32; // radians in one step

// `travel`: metres round them, to one side or (below 0) the other. Returns whether it had room to.
export function circleTarget(sim, creature, target, travel) {
  const distance = dist(creature, target);
  if (distance < 0.3 || travel === 0) return false;
  const grid = sim.grids[creature.zone];
  const turn = Math.max(-WIDEST_TURN, Math.min(WIDEST_TURN, travel / distance));
  const angle = Math.atan2(creature.x - target.x, creature.z - target.z) + turn;
  const reach = (creature.def.reach || DEFAULT_REACH) - 0.001;
  const radius = creature.def.ranged ? distance : Math.min(distance, reach);
  const x = target.x + Math.sin(angle) * radius;
  const z = target.z + Math.cos(angle) * radius;
  if (!lineOfSight(grid, creature.x, creature.z, x, z) || !lineOfSight(grid, x, z, target.x, target.z)) {
    return false;
  }
  creature.x = x;
  creature.z = z;
  creature.rot = Math.atan2(target.x - x, target.z - z);
  return true;
}
