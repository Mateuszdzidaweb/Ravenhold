// The forge: how far an item can go, its odds and what each try costs. A try that fails takes the item a step back.
import { isJewel, isStack } from './kinds.js';
import { RARITY } from './rarity.js';

// `chance`: % for each step. `dmg`, `armor`, `aff`: what a step adds to a weapon's damage, to armour, and to a
// jewel's bonuses and its base Life and Mana.
export const FORGE = {
  max: 9,
  chance: [95, 90, 82, 74, 65, 55, 45, 35, 25],
  dmg: 0.07,
  armor: 0.09,
  aff: 0.05,
  gold: 1.5,
};

// Kept as counts (`p.mats`), not in the bag. They come from salvage, bosses, guardians, Rift Stones and chests.
export const MATS = {
  scrap: { name: 'Iron Scrap', col: '#c8beb0', desc: 'Metal salvaged from gear. Oswin needs it for every forging.' },
  gstone: {
    name: 'Golden Stone',
    col: '#f2c84a',
    desc: 'A rare stone found in Unique and Legendary gear. Needed to forge them.',
  },
};

const UNIQUE = 2;
const LEGENDARY = 3;

export const upOf = item => Math.max(0, Math.min(FORGE.max, item?.up | 0));

export const itemName = item => (upOf(item) ? `+${upOf(item)} ` : '') + item.name;

export const canForge = item => !!item && !isStack(item) && upOf(item) < FORGE.max;

// In %.
export const forgeChance = item => FORGE.chance[upOf(item)] ?? 0;

export function forgeCost(item) {
  const forRarity = 1 + (RARITY[item.rarity].value - 1) * 0.12;
  return Math.round((12 + item.lvl * 5) * forRarity * Math.pow(1.55, upOf(item)) * FORGE.gold);
}

export function forgeMats(item) {
  const up = upOf(item);
  const forLegendary = item.rarity >= LEGENDARY ? 1 : 0;
  return {
    scrap: Math.round((3 + 3 * up) * (1 + (item.lvl || 1) / 30)),
    gstone: item.rarity >= UNIQUE ? 1 + Math.floor(up / 3) + forLegendary : 0,
  };
}

export const jewelGrowth = (item, up) => (isJewel(item) ? 1 + FORGE.aff * up : 1);
