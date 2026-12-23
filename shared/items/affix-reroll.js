// Oswin's other craft: every affix gets a new value within its range, and stays what it is.
import { AFFIXES, roundAffix } from './affixes.js';
import { isStack } from './kinds.js';
import { affixQuality, affixRange, itemQuality } from './quality.js';
import { between } from './random.js';
import { RARITY } from './rarity.js';

export const canReroll = item =>
  !!item && !isStack(item) && Object.keys(item.mods || {}).some(key => affixQuality(item, key) != null);

// Dearer the better its rolls are already.
export function rerollCost(item) {
  const forRarity = 1 + (RARITY[item.rarity].value - 1) * 0.15;
  const forQuality = 1 + 3 * Math.pow((itemQuality(item) || 0) / 100, 3);
  return Math.round((20 + item.lvl * 6) * forRarity * forQuality);
}

export function rerollValues(item) {
  item.rng ||= {};
  for (const [key, before] of Object.entries(item.mods || {})) {
    item.rng[key] ||= affixRange(item, key);
    const range = item.rng[key];
    if (!range || range[1] <= range[0]) continue;
    const affix = AFFIXES[key];
    const value = roundAffix(affix, between(range[0], range[1]));
    if (item.stats && key in item.stats) {
      const stat = item.stats[key] - before + value;
      item.stats[key] = affix.dec ? Math.round(stat * 10) / 10 : stat;
    }
    item.mods[key] = value;
  }
  return item;
}
