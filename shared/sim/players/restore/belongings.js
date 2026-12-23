// A saved character's bag, gear, potions and salvage.
import { beltCap, POTION_TIERS, potionTier, restoreItem, sellPrice, SLOTS } from '../../../items.js';
import { INV_SIZE } from '../../character.js';
import { createStarterBody } from '../new-character.js';
import { isObject, toNumber } from './read.js';

const POTIONS = ['hp_potion', 'mp_potion'];

const readItem = item => (isObject(item) ? restoreItem(item) : null);

export function restoreBelongings(player, save) {
  if (Array.isArray(save.inv)) {
    player.inv = Array.from({ length: INV_SIZE }, (_, index) => readItem(save.inv[index]));
  }
  if (isObject(save.equip)) {
    for (const slot of SLOTS) {
      player.equip[slot] = readItem(save.equip[slot]);
    }
  }
  takeOffOtherClassesGear(player);
  for (const base of POTIONS) {
    sellPotionsOverLimit(player, base);
  }
  if (isObject(save.mats)) {
    player.mats = { scrap: toNumber(save.mats.scrap, 0), gstone: toNumber(save.mats.gstone, 0) };
  }
  restorePotionSizes(player, save.ptier);
}

// Every new character was once given the warrior's body armour: that piece, untouched, becomes the class's own.
// Anything else goes to the bag, if there's room.
function takeOffOtherClassesGear(player) {
  for (const slot of SLOTS) {
    const item = player.equip[slot];
    if (!item?.cls || item.cls === 'any' || item.cls === player.cls) continue;
    if (slot === 'body' && isUntouchedWarriorBody(item)) {
      player.equip.body = createStarterBody(player.cls);
      continue;
    }
    const free = player.inv.indexOf(null);
    if (free < 0) continue;
    player.inv[free] = item;
    player.equip[slot] = null;
  }
}

function isUntouchedWarriorBody({ base, rarity, lvl }) {
  return base === 'body' && !(rarity | 0) && (lvl | 0) <= 1;
}

// A save from before the potion belt may carry more than fits on it: the rest is sold for them.
function sellPotionsOverLimit(player, base) {
  let room = beltCap(player.equip, base);
  for (const [index, item] of player.inv.entries()) {
    if (item?.base !== base) continue;
    item.tier = potionTier(item);
    const kept = Math.max(0, Math.min(item.qty, room));
    if (kept < item.qty) player.gold += sellPrice({ ...item, qty: item.qty - kept });
    room -= kept;
    if (kept) item.qty = kept;
    else player.inv[index] = null;
  }
}

// The biggest bottle bought of each kind, and at least the size they carry.
function restorePotionSizes(player, saved) {
  if (isObject(saved)) {
    for (const base of POTIONS) {
      player.ptier[base] = toNumber(saved[base], 1, 1, POTION_TIERS.length);
    }
  }
  for (const item of player.inv) {
    if (item?.slot !== 'potion') continue;
    player.ptier[item.base] = Math.max(player.ptier[item.base] || 1, potionTier(item));
  }
}
