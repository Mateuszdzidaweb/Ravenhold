// The glamourer in town: one item gives its look to another and is destroyed (the rules: shared/looks.js).
// Part of the Sim (shared/sim.js): these methods are copied onto Sim.prototype.
import { SLOTS, isGear, itemName } from '../items.js';
import { GLAMOURER_ID, lookProblem, lookTransferCost, takeLook } from '../looks.js';
import { VENDORS } from '../world.js';
import { INV_SIZE } from './character.js';

const GLAMOURER_REACH = 4.5; // metres, as for the other vendors

export class LooksPart {
  // `m.from`: the bag slot of the item whose look is kept (it is destroyed). `m.to`: the item that takes it, in the bag
  // ({c: 'inv', i}) or worn ({c: 'eq', i: slot}). `m.fromUid` and `m.toUid` make sure a changed bag can't cost the
  // wrong item.
  transferLook(player, m) {
    const deny = msg => this.events.push({ e: 'deny', id: player.id, msg });
    if (!isNearGlamourer(player)) return deny('Stand at the glamourer to change a look');
    if (!isBagSlot(m.from) || !isItemPlace(m.to)) return;
    const source = player.inv[m.from];
    const target = m.to.c === 'inv' ? player.inv[m.to.i] : player.equip[m.to.i];
    if (source?.uid !== m.fromUid || target?.uid !== m.toUid) {
      return deny('Your bag changed. Choose the items again');
    }
    const problem = lookProblem(source, target, isGear);
    if (problem) return deny(problem);
    const cost = lookTransferCost(target);
    if (player.gold < cost) return deny(`Changing this look costs ${cost} gold`);

    player.gold -= cost;
    target.look = takeLook(source);
    player.inv[m.from] = null;
    if (m.to.c === 'eq') this.recalc(player);
    player.dirty = true;
    this.events.push({
      e: 'lookdone',
      id: player.id,
      cost,
      lost: itemName(source),
      to: itemName(target),
      uid: target.uid,
    });
  }
}

function isNearGlamourer(player) {
  const glamourer = VENDORS.find(vendor => vendor.id === GLAMOURER_ID);
  if (!glamourer || player.zone !== 'town') return false;
  return Math.hypot(player.x - glamourer.x, player.z - glamourer.z) < GLAMOURER_REACH;
}

function isBagSlot(index) {
  return Number.isInteger(index) && index >= 0 && index < INV_SIZE;
}

function isItemPlace(place) {
  if (place?.c === 'inv') return isBagSlot(place.i);
  return place?.c === 'eq' && SLOTS.includes(place.i);
}
