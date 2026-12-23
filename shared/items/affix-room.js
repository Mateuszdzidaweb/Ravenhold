// Which affixes of an item can change, and how many more it could take. A Legendary's own bonuses and a Unique's name
// bonus never change.
import { LEGENDARY_RANDOM_AFFIXES } from './affix-rolls.js';
import { AFFIXES, affixesFor } from './affixes.js';
import { BASES } from './bases.js';
import { isStack } from './kinds.js';
import { LEGENDARIES } from './legendaries.js';
import { canHaveNameBonus, nameBonusOf } from './names.js';
import { RARITY } from './rarity.js';

export const fixedAffixes = item => LEGENDARIES[item.leg]?.fixed || {};

// Null when it has none.
export function lastingNameBonus(item) {
  const key = nameBonusOf(item);
  return canHaveNameBonus(item.base, key) ? key : null;
}

export function randomAffixes(item) {
  const keys = Object.keys(item?.mods || {}).filter(key => AFFIXES[key]);
  if (!keys.length) return keys;
  const fixed = fixedAffixes(item);
  const nameBonus = lastingNameBonus(item);
  return keys.filter(key => !fixed[key] && key !== nameBonus);
}

export function affixRoom(item) {
  const most = item.leg ? LEGENDARY_RANDOM_AFFIXES : RARITY[item.rarity | 0].affixes[1];
  return most - randomAffixes(item).length;
}

// The class whose affixes it rolls: its own, or else that of whoever holds it.
export function classOf(item, holder) {
  const own = BASES[item.base]?.cls;
  if (own) return own;
  return item.cls && item.cls !== 'any' ? item.cls : holder;
}

export function affixesToAdd(item, holder) {
  const fixed = fixedAffixes(item);
  return affixesFor(item.base, classOf(item, holder)).filter(key => !(key in (item.mods || {})) && !fixed[key]);
}

// How many more it could take: there may be fewer left for its base than it has room for.
export function openAffixSlots(item) {
  if (!item || isStack(item) || !BASES[item.base]) return 0;
  return Math.max(0, Math.min(affixRoom(item), affixesToAdd(item).length));
}
