// Taking and giving back passives (shared/passive-tree.js). Part of the Sim (shared/sim.js copies these methods onto
// it, so `this` is the Sim).
import { canAllocate, canRefund, isPassive, refundCost, routeTo } from '../../passive-tree.js';
import { ATTR, PASSIVES } from '../../skills.js';
import { isSafeSpot } from '../zones.js';

export const ATTRIBUTES = Object.keys(ATTR);

export class PassivesPart {
  // A node next to those they have or, with `route`, every node on the shortest way to a far one. An attribute node
  // gives the attribute they picked (`attr`), or else its region's.
  allocPassive(player, { id, route: isRoute, attr }) {
    const nodes = findNodes(player, id, isRoute);
    if (!nodes?.length) return;
    if (nodes.length > player.passivePts) {
      const msg = `That takes ${nodes.length} passive points; you have ${player.passivePts}`;
      this.events.push({ e: 'deny', id: player.id, msg });
      return;
    }
    for (const node of nodes) {
      player.passives.add(node);
    }
    if (PASSIVES[id].kind === 'attr' && ATTRIBUTES.includes(attr)) {
      player.attrPick ||= {};
      player.attrPick[id] = attr;
    }
    player.passivePts -= nodes.length;
    player.treeReset = false;
    this.recalc(player);
    this.qEvent(player, 'passive');
    this.events.push({ e: 'passive', id: player.id, n: nodes.length });
  }

  // One node back, in town, for gold, and only when all the others still join the middle without it.
  refundPassive(player, { id }) {
    if (!player.passives.has(id) || id === 'root') return;
    const cost = refundCost(player);
    const reason = whyNoRefund(player, id, cost);
    if (reason) {
      this.events.push({ e: 'deny', id: player.id, msg: reason });
      return;
    }
    player.gold -= cost;
    player.passives.delete(id);
    if (player.attrPick) delete player.attrPick[id];
    player.passivePts++;
    this.recalc(player);
    this.events.push({ e: 'unpassive', id: player.id, cost });
  }
}

function findNodes({ passives }, id, isRoute) {
  if (!isPassive(id)) return null;
  if (canAllocate(passives, id)) return [id];
  return isRoute ? routeTo(passives, id) : null;
}

function whyNoRefund(player, id, cost) {
  if (!isSafeSpot(player.zone, player.x)) return 'Passives can only be refunded in town';
  if (!canRefund(player.passives, id)) return 'Other passives you have hang on this one: refund those first';
  if (player.gold < cost) return `Refunding costs ${cost} gold`;
  return null;
}
