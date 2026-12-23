// Putting things in the bag. Part of the Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { BOOK_STACK } from '../../books.js';
import { SOCKET_STACK } from '../../gems.js';
import { beltCap, genPotion, potionTier, STONE_STACK } from '../../items.js';

const STACK_SIZES = { stone: STONE_STACK, socket: SOCKET_STACK, book: BOOK_STACK };

export class BagPart {
  // Returns true when all of it went in, false when none did, and 'part' when some did: `item` then holds what's left.
  addToInv(player, item) {
    let result;
    if (item.slot === 'potion') result = addPotions(player, item);
    else if (STACK_SIZES[item.slot]) result = addToStacks(player, item, STACK_SIZES[item.slot]);
    else result = addWhole(player, item);
    if (result) player.dirty = true;
    return result;
  }

  // A potion found or given comes in their size: the biggest bottle of that kind they have bought.
  retier(player, item) {
    if (item?.slot !== 'potion' || !player?.ptier) return item;
    const tier = player.ptier[item.base] || 1;
    if (potionTier(item) !== tier) {
      Object.assign(item, genPotion(item.base, item.qty, tier), { uid: item.uid });
    }
    return item;
  }
}

function addWhole(player, item) {
  const free = player.inv.indexOf(null);
  if (free < 0) return false;
  player.inv[free] = item;
  return true;
}

// Potions go on the belt: only so many of each kind, all sizes together (beltCap).
function addPotions(player, item) {
  const room = beltCap(player.equip, item.base) - countPotions(player, item.base);
  if (room <= 0) return false;
  const count = Math.min(item.qty, room);
  const isAll = count === item.qty;
  const isSame = other => other?.base === item.base && potionTier(other) === potionTier(item);
  const stack = player.inv.find(isSame);
  if (stack) {
    stack.qty += count;
  } else if (!addWhole(player, { ...item, qty: count, uid: isAll ? item.uid : `${item.uid}b` })) {
    return false;
  }
  if (isAll) return true;
  item.qty -= count;
  return 'part';
}

function countPotions(player, base) {
  return player.inv.reduce((count, item) => count + (item?.base === base ? item.qty : 0), 0);
}

// Onto the stacks of that kind they have, then into empty cells.
function addToStacks(player, item, stackSize) {
  const total = item.qty;
  for (const stack of player.inv) {
    if (item.qty <= 0) break;
    if (stack?.slot !== item.slot || stack.base !== item.base || stack.qty >= stackSize) continue;
    const count = Math.min(item.qty, stackSize - stack.qty);
    stack.qty += count;
    item.qty -= count;
  }
  while (item.qty > 0) {
    const free = player.inv.indexOf(null);
    if (free < 0) break;
    const count = Math.min(item.qty, stackSize);
    const uid = item.qty > count ? `${item.uid}s${free}` : item.uid;
    player.inv[free] = { ...item, qty: count, uid };
    item.qty -= count;
  }
  if (item.qty <= 0) return true;
  return item.qty < total ? 'part' : false;
}
