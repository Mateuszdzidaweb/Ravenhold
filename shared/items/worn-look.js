// What others see of the gear someone wears: how fine it is, and its forge sparkles.
import { lookOf, setLookTier } from '../looks.js';
import { SLOTS } from './bases.js';
import { upOf } from './forge.js';

const LAST_PLAIN_FORGING = 6; // it sparkles from the next one up
const UNIQUE = 2;

// The number the character models draw a worn piece by: its tier and rarity, from the look it shows.
export function armourCode(item) {
  if (!item) return 0;
  const { base, appearance, lvl, rarity } = lookOf(item);
  const tier = setLookTier(base, appearance) ?? Math.min(4, Math.floor((lvl - 1) / 4));
  return tier * 4 + rarity + 1;
}

// From 0, none, to 3. Normal and Rare gear stops at 2, so that the full sparkle stays for the finest.
function glintLevel(item) {
  const level = Math.max(0, upOf(item) - LAST_PLAIN_FORGING);
  if (!level || (item.rarity | 0) >= UNIQUE) return level;
  return level === 3 ? 2 : 1;
}

// All slots in one number, two bits each.
export const forgeGlints = equip =>
  SLOTS.reduce((code, slot, index) => code | (glintLevel(equip[slot]) << (2 * index)), 0);

export const slotGlints = (code, slot) => (code >> (2 * SLOTS.indexOf(slot))) & 3;
