// Buying from the vendors and selling to them.
import { bookStock } from '../../books.js';
import { devStock } from '../../gems.js';
import { isLocked, lockedMessage } from '../../item-lock.js';
import { beltCap, buyPrice, genPotion, POTION_TIERS, sellPrice } from '../../items.js';
import { VENDORS } from '../../world.js';
import { deny } from './deny.js';

const REACH = 4.5; // metres
const POTIONS = ['hp_potion', 'mp_potion']; // the order Mira lists them in, for each size
const POTION_COUNT = POTION_TIERS.length * POTIONS.length;

export function findNearVendor(player, id) {
  const vendor = VENDORS.find(other => other.id === id);
  if (!vendor || player.zone !== 'town') return null;
  return Math.hypot(player.x - vendor.x, player.z - vendor.z) < REACH ? vendor : null;
}

// `uid` is sent when the player was asked first: the bag may have changed since.
export function sellItem(sim, player, { v: vendorId, i, uid }) {
  const item = player.inv[i];
  if (!item || !findNearVendor(player, vendorId)) return;
  const reason = whyNotSold(item, uid);
  if (reason) {
    deny(sim, player, reason);
    return;
  }
  const price = sellPrice(item);
  player.inv[i] = null;
  player.gold += price;
  player.dirty = true;
  sim.events.push({ e: 'gold', id: player.id, amt: price, why: 'sold' });
  sim.qEvent(player, 'sell');
}

function whyNotSold(item, uid) {
  if (uid !== undefined && item.uid !== uid) return 'Your bag changed. Choose the item again';
  if (isLocked(item)) return lockedMessage('sell');
  if (item.slot === 'stone') return 'Stones cannot be sold';
  if (item.slot === 'socket') return 'Gem sockets cannot be sold';
  return null;
}

// `uid` names the item the shop showed.
export function buyItem(sim, player, { v: vendorId, i, uid }) {
  const vendor = findNearVendor(player, vendorId);
  const goods = vendor && findGoods(sim, player, vendor, i);
  if (!goods?.item) return;
  const { item, potionTier, isFromStock } = goods;
  if (isFromStock && uid != null && item.uid !== uid) {
    deny(sim, player, 'That item has just gone from the stock');
    return;
  }
  const size = POTION_TIERS[potionTier - 1];
  if (size && player.level < size.lvl) {
    deny(sim, player, `${size.size} bottles from level ${size.lvl}`);
    return;
  }
  const price = buyPrice(item);
  if (player.gold < price) {
    deny(sim, player, 'Not enough gold');
    return;
  }
  if (sim.addToInv(player, item) !== true) {
    deny(sim, player, item.slot === 'potion' ? describeFullBelt(player, item.base) : 'Inventory full');
    return;
  }
  // potions they find come in this size from now on
  if (size) player.ptier[item.base] = Math.max(player.ptier[item.base] || 1, potionTier);
  player.gold -= price;
  if (isFromStock) player.vendor.splice(i, 1);
  player.dirty = true;
  sim.qEvent(player, 'buy');
}

// What a vendor has at a place in their list. The scribe's books, and the gems and sockets after Mira's potions, are
// for testing: on a dev server only.
function findGoods(sim, player, { kind }, index) {
  if (kind === 'books') return sim.dev ? { item: bookStock()[index] } : null;
  if (kind !== 'potions') return { item: player.vendor[index], isFromStock: true };
  if (index >= POTION_COUNT) return sim.dev ? { item: devStock()[index - POTION_COUNT] } : null;
  if (!(index >= 0)) return null;
  const potionTier = Math.floor(index / POTIONS.length) + 1;
  return { item: genPotion(POTIONS[index % POTIONS.length], 1, potionTier), potionTier };
}

function describeFullBelt(player, base) {
  return `Your belt holds ${beltCap(player.equip, base)} ${base === 'hp_potion' ? 'healing' : 'mana'} potions`;
}
