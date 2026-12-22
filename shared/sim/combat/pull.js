// Dragging enemies together (the Vortex, Snare and Singularity gems). tickEnemy in shared/sim.js slides the pulled.
import { walkable } from '../../path.js';

// Bosses, things that stand still and players are never dragged.
export function canBePulled(creature) {
  return creature.kind !== 'player' && !creature.def?.boss && !creature.def?.still;
}

// Slides a creature to `spacing` metres from the centre over `duration` seconds, unless rock is in the way there. One
// already nearer is held where it is.
export function pullTowards(grid, creature, centre, spacing, duration) {
  const distance = Math.hypot(creature.x - centre.x, creature.z - centre.z);
  const share = distance > spacing ? spacing / distance : 1;
  const x = centre.x + (creature.x - centre.x) * share;
  const z = centre.z + (creature.z - centre.z) * share;
  if (!walkable(grid, x, z)) return;
  creature.pull = { x, z, t: duration };
  creature.path = [];
}
