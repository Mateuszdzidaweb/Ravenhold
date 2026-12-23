// Which passives can be taken and given back. `owned` is a Set of the ids a character has, always with 'root'.
import { PASSIVES, isPassive } from './nodes.js';

const REFUND_GOLD = 5; // a level

export const refundCost = ({ level }) => REFUND_GOLD * level;

export const canAllocate = (owned, id) =>
  !owned.has(id) && isPassive(id) && PASSIVES[id].links.some(link => owned.has(link));

// The nodes to take to get to `id` the shortest way, in order: none if they have it, null if there is no way.
export function routeTo(owned, id) {
  if (owned.has(id)) return [];
  const cameFrom = spread(owned, () => true);
  if (!cameFrom.has(id)) return null;
  const route = [];
  for (let node = id; !owned.has(node); node = cameFrom.get(node)) {
    route.unshift(node);
  }
  return route;
}

// Only if all the others still join the medallion without it.
export function canRefund(owned, id) {
  if (id === 'root' || !owned.has(id)) return false;
  const joined = spread(['root'], node => node !== id && owned.has(node));
  return joined.size === owned.size - 1;
}

// Goes out from `starts` over every link to a node that `mayEnter`, nearest first. Returns each node reached with the
// one it was reached from.
function spread(starts, mayEnter) {
  const cameFrom = new Map();
  for (const start of starts) cameFrom.set(start, null);
  // a Map's loop also visits what is added on the way
  for (const node of cameFrom.keys()) {
    for (const link of PASSIVES[node].links) {
      if (!cameFrom.has(link) && mayEnter(link)) cameFrom.set(link, node);
    }
  }
  return cameFrom;
}
