// What an item's numbers come to once the forge and the game's boosts are counted. Worked out where they are read, not
// stored, so that a change here holds for the items players already have.
import { AFFIXES } from './affixes.js';
import { BASES } from './bases.js';
import { FORGE, jewelGrowth, upOf } from './forge.js';
import { ARMOUR_GROWTH, scale } from './growth.js';
import { RARITY } from './rarity.js';

// Base armour, and the jewellery's own Life and Mana. Affixes, block, attack speed and range have no boost.
export const BASE_BOOST = 1.15;
export const WEAPON_DMG = 1.1 * 1.05; // times the damage a weapon rolled

// The base Life and Mana of a necklace or a ring, or null for anything else.
export function implicitOf(item, up = upOf(item)) {
  const base = BASES[item?.base]?.imp;
  if (!base) return null;
  const forLevel = scale(Math.max(1, item.lvl || 1), ARMOUR_GROWTH);
  const size = forLevel * (RARITY[item.rarity | 0]?.baseMul || 1) * (1 + FORGE.aff * up) * BASE_BOOST;
  return { life: Math.round(base.life * size), mana: Math.round(base.mana * size) };
}

// `up`: how far it is forged. Returns a weapon's damage, the armour, the base Life and Mana (`imp`) and the bonuses
// (`mods`).
export function forged(item, up = upOf(item)) {
  const stats = item.stats || {};
  const result = { mods: {} };
  if (stats.dmgMin != null) {
    const size = (1 + FORGE.dmg * up) * WEAPON_DMG;
    result.dmgMin = Math.round(stats.dmgMin * size);
    result.dmgMax = Math.round(stats.dmgMax * size);
  }
  if (BASES[item.base]?.armor) {
    const own = stats.armor - (item.mods?.armor || 0);
    result.armor = Math.round(own * (1 + FORGE.armor * up) * BASE_BOOST);
  }
  const imp = implicitOf(item, up);
  if (imp) result.imp = imp;
  const growth = jewelGrowth(item, up);
  for (const [key, value] of Object.entries(item.mods || {})) {
    result.mods[key] = growth === 1 ? value : roundGrown(key, value * growth);
  }
  return result;
}

const roundGrown = (key, value) => (AFFIXES[key]?.dec ? Math.round(value * 10) / 10 : Math.round(value));
