// What players do with their things: `invOp` answers each request about the bag, the gear they wear, the stash, the
// shops and the forge. The parts are in shared/sim/items/. Part of the Sim (shared/sim.js copies these methods onto it,
// so `this` is the Sim).
import { baseZone } from '../dungeon.js';
import { STASH } from '../world.js';
import { deny } from './items/deny.js';
import { forgeItem, rerollItem } from './items/forge.js';
import { dropItem, equipFromBag, lockItem, moveItem, takeOff, useChosenStone } from './items/moving.js';
import { createPlaces } from './items/places.js';
import { salvageAllPlain, salvageChosen, salvageOne } from './items/salvage.js';
import { buyItem, sellItem } from './items/shop.js';
import { buyStashTab, depositItem, withdrawItem } from './items/stash-moves.js';

const OPERATIONS = {
  move: moveItem,
  equip: equipFromBag,
  unequip: takeOff,
  lock: lockItem,
  drop: dropItem,
  stone: useChosenStone,
  deposit: depositItem,
  withdraw: withdrawItem,
  stashTab: buyStashTab,
  buy: buyItem,
  sell: sellItem,
  forge: forgeItem,
  reroll: rerollItem,
  salvage: salvageOne,
  salvageAll: salvageAllPlain,
  salvageList: salvageChosen,
};

const STASH_OPERATIONS = new Set(['deposit', 'withdraw', 'stashTab']);

export class ItemsPart {
  // `request`: { op, and what it needs: `a` and `b` are places (items/places.js), `i` a cell of the bag or a shop }.
  invOp(player, request) {
    const { op, a, b, i } = request;
    if (!Object.hasOwn(OPERATIONS, op)) return;
    if (i !== undefined && !Number.isInteger(i)) return;
    if (STASH_OPERATIONS.has(op) || a?.c === 'st' || b?.c === 'st') {
      const reason = whyNoStash(this, player);
      if (reason) {
        deny(this, player, reason);
        return;
      }
    }
    OPERATIONS[op](this, player, request, createPlaces(player, this.stashOf(player)));
  }
}

// Anywhere in the house will do: it is theirs alone.
function whyNoStash(sim, player) {
  if (!sim.stashOf(player)) return 'You have no stash here';
  if (baseZone(player.zone) !== STASH.zone) return 'Your stash is in your house, by the market square';
  return null;
}
