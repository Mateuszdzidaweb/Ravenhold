// Being thrown back by a blow. Part of the Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { walkable } from '../path.js';
import { directionTo, spotAlong } from './combat/lines.js';
import { dist, spotOf } from './maths.js';

// Metres.
const STEP = 0.25;
const ON_THE_SPOT = 0.01;

export class KnockBackPart {
  // Away from (fromX, fromZ), as far as there is ground: never over an edge.
  knockBack(player, fromX, fromZ, distance) {
    if (player.S?.leg?.wardenstride || player.S?.ccImmune) return;
    const from = { x: fromX, z: fromZ };
    const isOnTheSpot = dist(player, from) < ON_THE_SPOT;
    const direction = isOnTheSpot ? getBackwards(player) : directionTo(from, player);
    let end = { x: player.x, z: player.z };
    for (let thrown = STEP; thrown <= distance; thrown += STEP) {
      const next = spotAlong(player, direction, thrown);
      if (!walkable(this.grids[player.zone], next.x, next.z)) break;
      end = next;
    }
    Object.assign(player, { ...end, path: [] });
    this.events.push({ e: 'knock', id: player.id, ...spotOf(end) });
  }
}

const getBackwards = ({ rot }) => ({ x: -Math.sin(rot), z: -Math.cos(rot) });
