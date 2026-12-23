// What the vendors have for sale, and what they pay.
import { DEV_PRICE } from '../gems.js';
import { upOf } from './forge.js';
import { genItem } from './gear.js';
import { POTION_TIERS, potionTier } from './potions.js';
import { wholeBetween } from './random.js';

const STOCK_SIZE = 12;
const OWN_CLASS_CHANCE = 0.7;
const GEAR_PRICE = 2.5; // times its value
const LOWEST_PRICE = 5; // gold
const TEST_STOCK = new Set(['gem', 'socket', 'book']); // sold on dev servers only

export function buyPrice(item) {
  if (item.slot === 'potion') return POTION_TIERS[potionTier(item) - 1].price[item.base];
  if (TEST_STOCK.has(item.slot)) return DEV_PRICE;
  return Math.max(LOWEST_PRICE, Math.round(item.value * GEAR_PRICE));
}

// Stones and sockets can't be sold.
export function sellPrice(item) {
  if (item.slot === 'stone' || item.slot === 'socket') return 0;
  return Math.max(1, Math.floor((item.value || 1) * shareOfValue(item)));
}

function shareOfValue(item) {
  if (item.slot === 'potion') return 0.4 * (item.qty || 1);
  if (item.slot === 'book') return 0.25 * (item.qty || 1);
  return 0.25 * (1 + 0.15 * upOf(item));
}

// Gear round the player's level, most of it for their class.
export function vendorStock(level, cls) {
  return Array.from({ length: STOCK_SIZE }, () =>
    genItem(Math.max(1, level + wholeBetween(-1, 1)), {
      rarity: rollStockRarity(),
      cls: Math.random() < OWN_CLASS_CHANCE ? cls : undefined,
    }),
  );
}

function rollStockRarity() {
  if (Math.random() < 0.25) return 1;
  return Math.random() < 0.05 ? 2 : 0;
}
