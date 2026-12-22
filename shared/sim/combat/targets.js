// Who a player can hit, near a spot. Part of the Sim (shared/sim.js copies these methods onto it, so `this` is the
// Sim). `canHurt` (players.js) decides who counts.
import { dist } from '../common.js';

const ARC_HALF_ANGLE = 1.2; // radians to either side of where the blow faces
const ARC_CLOSE = 1; // metres; anyone this near is hit whichever way it faces

export class TargetsPart {
  // Everyone within a radius. `facing`: only those in an arc that way from the player.
  hitTargets(player, x, z, radius, facing = null) {
    const targets = [];
    for (const creature of this.ents.values()) {
      if (!this.canHurt(player, creature)) continue;
      const distance = Math.hypot(creature.x - x, creature.z - z);
      if (distance > radius) continue;
      if (facing != null && distance > ARC_CLOSE && !isInArc(player, creature, facing)) continue;
      targets.push(creature);
    }
    return targets;
  }

  // Everyone within a radius of a creature or player, that one too.
  targetsAround(player, { x, z, zone }, radius) {
    return this.hitTargets(player, x, z, radius).filter(creature => creature.zone === zone);
  }

  // The same without them.
  othersAround(player, centre, radius) {
    return this.targetsAround(player, centre, radius).filter(creature => creature !== centre);
  }

  // The nearest one within reach of a creature that `isWanted`, if any.
  nearestAround(player, centre, reach, isWanted) {
    let nearest = null;
    let nearestDistance = reach;
    for (const creature of this.ents.values()) {
      if (creature === centre || creature.zone !== centre.zone || !this.canHurt(player, creature)) continue;
      const distance = dist(creature, centre);
      if (distance >= nearestDistance || !isWanted(creature)) continue;
      nearestDistance = distance;
      nearest = creature;
    }
    return nearest;
  }

  // The nearest to the player that is already fighting, for a skill used without a target.
  nearestFoe(player, reach) {
    return this.nearestAround(player, player, reach, creature => creature.kind === 'player' || creature.aggro);
  }
}

export function nearestTo(spot, creatures) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const creature of creatures) {
    const distance = dist(spot, creature);
    if (distance >= nearestDistance) continue;
    nearestDistance = distance;
    nearest = creature;
  }
  return nearest;
}

function isInArc(player, creature, facing) {
  const angle = Math.atan2(creature.x - player.x, creature.z - player.z);
  const turn = Math.abs(((angle - facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return turn <= ARC_HALF_ANGLE;
}
