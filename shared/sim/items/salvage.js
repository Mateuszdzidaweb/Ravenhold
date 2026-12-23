// Oswin breaks gear down into Iron Scrap and Golden Stones (salvageYield in shared/items.js).
import { isLocked, lockedMessage } from '../../item-lock.js';
import { canSalvage, salvageYield } from '../../items.js';
import { deny } from './deny.js';
import { findNearVendor } from './shop.js';

const RARE = 1; // `rarity`: 0 is Normal

export function salvageOne(sim, player, { i }) {
  const reason = isLocked(player.inv[i]) ? lockedMessage('salvage') : 'That cannot be salvaged';
  salvage(sim, player, [i], reason);
}

// Every Normal and Rare item in the bag.
export function salvageAllPlain(sim, player) {
  const cells = [...player.inv.keys()].filter(i => player.inv[i]?.rarity <= RARE);
  salvage(sim, player, cells, 'No Normal or Rare items in your bag');
}

export function salvageChosen(sim, player, { list }) {
  salvage(sim, player, findChosen(player, list), 'Choose items to salvage');
}

// The Salvage tab's choice: [[cell of the bag, the item's uid], ...]. An item counts only if it is still in that cell,
// and only once.
function findChosen({ inv }, list) {
  if (!Array.isArray(list)) return [];
  const chosen = new Set();
  for (const entry of list.slice(0, inv.length)) {
    if (!Array.isArray(entry)) continue;
    const [i, uid] = entry;
    if (Number.isInteger(i) && typeof uid === 'string' && inv[i]?.uid === uid) chosen.add(i);
  }
  return [...chosen];
}

// `reason`: what to say when nothing in those cells can be salvaged.
function salvage(sim, player, cells, reason) {
  if (!findNearVendor(player, 'smith')) {
    deny(sim, player, 'Stand at Oswin the Smith to salvage');
    return;
  }
  const got = { scrap: 0, gstone: 0, n: 0 };
  for (const i of cells) {
    const item = player.inv[i];
    if (!canSalvage(item)) continue;
    const { scrap, gstone, chance } = salvageYield(item);
    got.scrap += scrap;
    got.gstone += gstone + (Math.random() < chance ? 1 : 0);
    got.n++;
    player.inv[i] = null;
  }
  if (!got.n) {
    deny(sim, player, reason);
    return;
  }
  player.mats.scrap += got.scrap;
  player.mats.gstone += got.gstone;
  player.dirty = true;
  sim.events.push({ e: 'salvage', id: player.id, ...got });
  for (let count = 0; count < got.n; count++) {
    sim.qEvent(player, 'salvage');
  }
}
